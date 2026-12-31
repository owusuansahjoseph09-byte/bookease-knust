'use strict';

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);
const BCRYPT_COST = 12;

async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

function isBcryptHash(passwordHash) {
  return typeof passwordHash === 'string' && /^\$2[aby]\$\d\d\$/.test(passwordHash);
}

async function verifyPassword(passwordHash, password) {
  if (typeof passwordHash !== 'string' || typeof password !== 'string') return false;
  if (isBcryptHash(passwordHash)) {
    try {
      return await bcrypt.compare(password, passwordHash);
    } catch {
      return false;
    }
  }

  const parts = passwordHash.split(':');
  if (parts.length !== 2 || !/^[a-f0-9]{32}$/i.test(parts[0]) || !/^[a-f0-9]{128}$/i.test(parts[1])) return false;
  try {
    const expected = Buffer.from(parts[1], 'hex');
    const derived = await scrypt(password, Buffer.from(parts[0], 'hex'), expected.length);
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

module.exports = { hashPassword, isBcryptHash, verifyPassword };
