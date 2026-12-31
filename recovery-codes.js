'use strict';

const crypto = require('node:crypto');
const express = require('express');
const { hashPassword, verifyPassword } = require('./password-security');

const RECOVERY_CODE_COUNT = 8;
const GENERIC_RECOVERY_ERROR = 'Email or recovery code is incorrect.';
const INVALID_PASSWORD_ERROR = 'Enter a password of at least 10 characters.';

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function generateRecoveryCodes(count = RECOVERY_CODE_COUNT) {
  return Array.from({ length: count }, () => {
    const raw = crypto.randomBytes(10).toString('hex').toUpperCase();
    return raw.match(/.{1,4}/g).join('-');
  });
}

function normalizeRecoveryCode(code) {
  if (typeof code !== 'string') return '';
  return code.trim().replace(/[\s-]/g, '').toUpperCase();
}

function hashRecoveryCode(code) {
  return crypto.createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex');
}

async function insertRecoveryCodes(client, userId, codes) {
  for (const code of codes) {
    await client.query(
      'INSERT INTO user_recovery_codes (user_id, code_hash) VALUES ($1, $2)',
      [userId, hashRecoveryCode(code)]
    );
  }
}

async function hasUnusedRecoveryCodes(pool, userId) {
  const { rows } = await pool.query(
    'SELECT EXISTS (SELECT 1 FROM user_recovery_codes WHERE user_id = $1 AND used_at IS NULL) AS configured',
    [userId]
  );
  return Boolean(rows[0]?.configured);
}

async function consumeRateLimit(pool, bucket, value, limit, windowMs) {
  const keyHash = crypto.createHash('sha256').update(bucket + '\0' + value).digest('hex');
  const { rows } = await pool.query(
    "INSERT INTO auth_rate_limit_buckets (bucket, key_hash, request_count, expires_at) VALUES ($1, $2, 1, NOW() + ($3::double precision * INTERVAL '1 millisecond')) ON CONFLICT (bucket, key_hash) DO UPDATE SET request_count = CASE WHEN auth_rate_limit_buckets.expires_at <= NOW() THEN 1 ELSE auth_rate_limit_buckets.request_count + 1 END, expires_at = CASE WHEN auth_rate_limit_buckets.expires_at <= NOW() THEN NOW() + ($3::double precision * INTERVAL '1 millisecond') ELSE auth_rate_limit_buckets.expires_at END, updated_at = NOW() RETURNING request_count, expires_at",
    [bucket, keyHash, windowMs]
  );
  const row = rows[0];
  return {
    allowed: Number(row.request_count) <= limit,
    retryAfter: Math.max(1, Math.ceil((new Date(row.expires_at).getTime() - Date.now()) / 1000))
  };
}

function databaseRateLimit(pool, getKeys) {
  return asyncRoute(async (req, res, next) => {
    let retryAfter = 1;
    let allowed = true;
    for (const item of getKeys(req)) {
      const result = await consumeRateLimit(pool, item.bucket, item.value, item.limit, item.windowMs);
      if (!result.allowed) {
        allowed = false;
        retryAfter = Math.max(retryAfter, result.retryAfter);
      }
    }
    if (allowed) return next();
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({ error: 'Too many attempts. Try again later.' });
  });
}

function createRecoveryCodesRouter({ pool, auth }) {
  const router = express.Router();
  const recoverLimiter = databaseRateLimit(pool, req => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
    const keys = [{ bucket: 'recovery-code-ip', value: req.ip || 'unknown', limit: 8, windowMs: 15 * 60 * 1000 }];
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      keys.push({ bucket: 'recovery-code-email', value: email, limit: 5, windowMs: 60 * 60 * 1000 });
    }
    return keys;
  });
  const regenerateLimiter = databaseRateLimit(pool, req => [
    { bucket: 'recovery-code-regenerate-ip', value: req.ip || 'unknown', limit: 8, windowMs: 15 * 60 * 1000 },
    { bucket: 'recovery-code-regenerate-user', value: req.user.id, limit: 5, windowMs: 60 * 60 * 1000 }
  ]);

  router.post('/recover', recoverLimiter, asyncRoute(async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
    if (password.length < 10 || password.length > 200) return res.status(400).json({ error: INVALID_PASSWORD_ERROR });
    if (password !== confirmPassword) return res.status(400).json({ error: 'The passwords do not match.' });
    const normalizedCode = normalizeRecoveryCode(code);
    if (!/^[A-F0-9]{20}$/.test(normalizedCode) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: GENERIC_RECOVERY_ERROR });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const userResult = await client.query(
        "SELECT id FROM users WHERE lower(email) = $1 AND role IN ('student', 'provider', 'business') FOR UPDATE",
        [email]
      );
      const user = userResult.rows[0];
      if (!user) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: GENERIC_RECOVERY_ERROR });
      }
      const codeResult = await client.query(
        'SELECT id FROM user_recovery_codes WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL FOR UPDATE',
        [user.id, hashRecoveryCode(normalizedCode)]
      );
      const recoveryCode = codeResult.rows[0];
      if (!recoveryCode) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: GENERIC_RECOVERY_ERROR });
      }

      const passwordHash = await hashPassword(password);
      await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, user.id]);
      await client.query('UPDATE user_recovery_codes SET used_at = NOW() WHERE id = $1 AND used_at IS NULL', [recoveryCode.id]);
      await client.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
      await client.query('COMMIT');
      return res.status(200).json({ ok: true, message: 'Password updated. Sign in with your new password.' });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  router.post('/recovery-codes/regenerate', auth, regenerateLimiter, asyncRoute(async (req, res) => {
    if (req.user.role === 'admin') return res.status(403).json({ error: 'Administrator accounts do not use recovery codes.' });
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    if (!currentPassword || currentPassword.length > 200) return res.status(400).json({ error: 'Enter your current password.' });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        'SELECT id, password_hash, role FROM users WHERE id = $1 FOR UPDATE',
        [req.user.id]
      );
      const user = rows[0];
      if (!user || user.role === 'admin') {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'Administrator accounts do not use recovery codes.' });
      }
      if (!await verifyPassword(user.password_hash, currentPassword)) {
        await client.query('ROLLBACK');
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }

      const codes = generateRecoveryCodes();
      await client.query('UPDATE user_recovery_codes SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [user.id]);
      await insertRecoveryCodes(client, user.id, codes);
      await client.query('COMMIT');
      return res.status(200).json({ ok: true, codes, recoveryCodesConfigured: true });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  return router;
}

module.exports = {
  RECOVERY_CODE_COUNT,
  GENERIC_RECOVERY_ERROR,
  createRecoveryCodesRouter,
  generateRecoveryCodes,
  hashRecoveryCode,
  hasUnusedRecoveryCodes,
  insertRecoveryCodes,
  normalizeRecoveryCode
};
