BEGIN;

-- Discard one-time links from the email recovery flow, if that migration ran.
DROP TABLE IF EXISTS password_reset_tokens;

CREATE TABLE IF NOT EXISTS user_recovery_codes (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash CHAR(64) NOT NULL UNIQUE,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS user_recovery_codes_user_unused
  ON user_recovery_codes (user_id, created_at)
  WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS auth_rate_limit_buckets (
  bucket TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  request_count INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (bucket, key_hash)
);

CREATE INDEX IF NOT EXISTS auth_rate_limit_buckets_expiry
  ON auth_rate_limit_buckets (expires_at);

COMMIT;
