const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');

function loadAuth(secret) {
  const env = { ...process.env, NODE_ENV: 'production' };
  delete env.JWT_SECRET;
  if (secret !== undefined) env.JWT_SECRET = secret;
  return spawnSync(process.execPath, ['-e', "require('./src/middleware/auth')"], {
    env,
    encoding: 'utf8',
  });
}

test('rejects missing, short and example secrets before starting', () => {
  for (const secret of [undefined, 'short', 'replace_with_a_strong_random_secret_at_least_64_chars']) {
    const result = loadAuth(secret);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /JWT_SECRET debe ser/);
  }
});

test('loads auth with a configured secret', () => {
  const result = loadAuth(randomBytes(32).toString('hex'));
  assert.equal(result.status, 0, result.stderr);
});
