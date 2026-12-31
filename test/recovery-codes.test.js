'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const test = require('node:test');
const {
  createRecoveryCodesRouter,
  generateRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  GENERIC_RECOVERY_ERROR
} = require('../recovery-codes');
const { hashPassword, verifyPassword } = require('../password-security');

function fakePool(role = 'student') {
  const user = { id: 'user-1', email: 'student@example.test', role, password_hash: '' };
  const codes = [];
  const sessions = [{ user_id: user.id, token_hash: 'session-1' }, { user_id: user.id, token_hash: 'session-2' }];
  const rateBuckets = new Map();

  async function query(sql, values = []) {
    if (sql.startsWith('INSERT INTO auth_rate_limit_buckets')) {
      const [bucket, keyHash, windowMs] = values;
      const key = bucket + ':' + keyHash;
      const now = Date.now();
      let item = rateBuckets.get(key);
      if (!item || item.expiresAt <= now) item = { count: 1, expiresAt: now + windowMs };
      else item.count++;
      rateBuckets.set(key, item);
      return { rows: [{ request_count: item.count, expires_at: new Date(item.expiresAt) }] };
    }
    if (sql.includes('SELECT EXISTS (SELECT 1 FROM user_recovery_codes')) {
      return { rows: [{ configured: codes.some(code => code.user_id === values[0] && !code.used_at) }] };
    }
    throw new Error('Unexpected pool query: ' + sql);
  }

  const client = {
    async query(sql, values = []) {
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [], rowCount: 0 };
      if (sql.includes('SELECT id FROM users WHERE lower(email)')) {
        return { rows: user.email === values[0] && user.role !== 'admin' ? [{ id: user.id }] : [] };
      }
      if (sql.startsWith('SELECT id, password_hash, role FROM users')) {
        return { rows: user.id === values[0] ? [{ id: user.id, password_hash: user.password_hash, role: user.role }] : [] };
      }
      if (sql.startsWith('SELECT id FROM user_recovery_codes')) {
        const code = codes.find(item => item.user_id === values[0] && item.code_hash === values[1] && !item.used_at);
        return { rows: code ? [{ id: code.id }] : [] };
      }
      if (sql.startsWith('INSERT INTO user_recovery_codes')) {
        codes.push({ id: codes.length + 1, user_id: values[0], code_hash: values[1], used_at: null });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('UPDATE user_recovery_codes') && sql.includes('WHERE user_id')) {
        codes.forEach(code => { if (code.user_id === values[0] && !code.used_at) code.used_at = Date.now(); });
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('UPDATE user_recovery_codes') && sql.includes('WHERE id')) {
        const code = codes.find(item => item.id === values[0] && !item.used_at);
        if (code) code.used_at = Date.now();
        return { rows: [], rowCount: code ? 1 : 0 };
      }
      if (sql.startsWith('UPDATE users SET password_hash')) {
        user.password_hash = values[0];
        return { rows: [], rowCount: 1 };
      }
      if (sql.startsWith('DELETE FROM sessions')) {
        for (let i = sessions.length - 1; i >= 0; i--) if (sessions[i].user_id === values[0]) sessions.splice(i, 1);
        return { rows: [], rowCount: 2 };
      }
      throw new Error('Unexpected client query: ' + sql);
    },
    release() {}
  };

  return { user, codes, sessions, pool: { query, async connect() { return client; } } };
}

async function startApp(t, db, role = 'student') {
  const app = express();
  app.use(express.json());
  const auth = (req, res, next) => { req.user = { id: db.user.id, role }; next(); };
  app.use('/api/auth', createRecoveryCodesRouter({ pool: db.pool, auth }));
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  return 'http://127.0.0.1:' + server.address().port;
}

async function post(base, route, body) {
  return fetch(base + route, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('creates eight unique high-entropy codes and stores normalized SHA-256 hashes', () => {
  const codes = generateRecoveryCodes();
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  for (const code of codes) assert.match(code, /^[A-F0-9]{4}(?:-[A-F0-9]{4}){4}$/);
  assert.equal(normalizeRecoveryCode(codes[0]), codes[0].replaceAll('-', ''));
  assert.equal(hashRecoveryCode(codes[0]), hashRecoveryCode(codes[0].replaceAll('-', '').toLowerCase()));
});

test('unknown email and wrong code return the same error', async t => {
  const db = fakePool();
  const base = await startApp(t, db);
  const body = { email: db.user.email, code: 'FFFF-FFFF-FFFF-FFFF-FFFF', password: 'NewBookEasePassword2027', confirmPassword: 'NewBookEasePassword2027' };
  const wrongCode = await post(base, '/api/auth/recover', body);
  const missingEmail = await post(base, '/api/auth/recover', { ...body, email: 'missing@example.test' });
  assert.equal(wrongCode.status, 400);
  assert.equal(missingEmail.status, 400);
  assert.equal((await wrongCode.json()).error, GENERIC_RECOVERY_ERROR);
  assert.equal((await missingEmail.json()).error, GENERIC_RECOVERY_ERROR);
});

test('a recovery code is single-use, updates the bcrypt password, and signs out sessions', async t => {
  const db = fakePool();
  db.user.password_hash = await hashPassword('OldBookEasePassword2026');
  const code = generateRecoveryCodes(1)[0];
  db.codes.push({ id: 1, user_id: db.user.id, code_hash: hashRecoveryCode(code), used_at: null });
  const base = await startApp(t, db);

  const response = await post(base, '/api/auth/recover', {
    email: db.user.email,
    code,
    password: 'NewBookEasePassword2027',
    confirmPassword: 'NewBookEasePassword2027'
  });
  assert.equal(response.status, 200);
  assert.equal(await verifyPassword(db.user.password_hash, 'NewBookEasePassword2027'), true);
  assert.equal(await verifyPassword(db.user.password_hash, 'OldBookEasePassword2026'), false);
  assert.equal(db.codes[0].used_at !== null, true);
  assert.equal(db.sessions.length, 0);

  const reused = await post(base, '/api/auth/recover', {
    email: db.user.email,
    code,
    password: 'AnotherBookEasePassword2028',
    confirmPassword: 'AnotherBookEasePassword2028'
  });
  assert.equal(reused.status, 400);
  assert.equal((await reused.json()).error, GENERIC_RECOVERY_ERROR);
});

test('a signed-in user must enter the current password and regeneration cancels old codes', async t => {
  const db = fakePool();
  db.user.password_hash = await hashPassword('CurrentBookEasePassword2026');
  const previous = generateRecoveryCodes(1)[0];
  db.codes.push({ id: 1, user_id: db.user.id, code_hash: hashRecoveryCode(previous), used_at: null });
  const base = await startApp(t, db);

  const badPassword = await post(base, '/api/auth/recovery-codes/regenerate', { currentPassword: 'incorrect-password' });
  assert.equal(badPassword.status, 401);
  assert.equal(db.codes[0].used_at, null);

  const response = await post(base, '/api/auth/recovery-codes/regenerate', { currentPassword: 'CurrentBookEasePassword2026' });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.codes.length, 8);
  assert.equal(db.codes[0].used_at !== null, true);
  assert.equal(db.codes.slice(1).every(code => code.user_id === db.user.id && code.code_hash.length === 64), true);
  assert.equal(db.codes.some(code => code.code_hash === hashRecoveryCode(previous) && code.used_at === null), false);
  assert.equal(db.codes.some(code => result.codes.includes(code.code_hash)), false);
  assert.equal(result.recoveryCodesConfigured, true);
});

test('admin accounts cannot use account recovery or regenerate codes', async t => {
  const db = fakePool('admin');
  const base = await startApp(t, db, 'admin');
  const recover = await post(base, '/api/auth/recover', {
    email: db.user.email,
    code: 'ABCD-1234-ABCD-1234-ABCD',
    password: 'NewBookEasePassword2027',
    confirmPassword: 'NewBookEasePassword2027'
  });
  const regenerate = await post(base, '/api/auth/recovery-codes/regenerate', { currentPassword: 'CurrentBookEasePassword2026' });
  assert.equal(recover.status, 400);
  assert.equal((await recover.json()).error, GENERIC_RECOVERY_ERROR);
  assert.equal(regenerate.status, 403);
});

test('recovery attempts are rate-limited', async t => {
  const db = fakePool();
  const base = await startApp(t, db);
  const body = { email: db.user.email, code: 'ABCD-1234-ABCD-1234-ABCD', password: 'NewBookEasePassword2027', confirmPassword: 'NewBookEasePassword2027' };
  let last;
  for (let i = 0; i < 6; i++) last = await post(base, '/api/auth/recover', body);
  assert.equal(last.status, 429);
  assert.match(last.headers.get('retry-after'), /^\d+$/);
});

test('legacy scrypt passwords still verify for existing accounts', async () => {
  const password = 'ExistingBookEasePassword2026';
  const salt = crypto.randomBytes(16);
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key));
  });
  const legacyHash = salt.toString('hex') + ':' + derived.toString('hex');
  assert.equal(await verifyPassword(legacyHash, password), true);
  assert.equal(await verifyPassword(legacyHash, 'not-the-password'), false);
});
