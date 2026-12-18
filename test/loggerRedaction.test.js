import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactSensitive } from '../src/logger.js';

test('log redaction removes bearer, provider, Telegram, and URL query credentials', () => {
  const secrets = [
    'sk-proj-12345678901234567890',
    'gsk_12345678901234567890',
    'AIza123456789012345678901234567890',
    'bot12345:abcdefghijklmnopqrstuvwxyzABCDE',
    'query-secret-value',
    'json-secret-value'
  ];
  const message = `Authorization: Bearer ${secrets[0]} api_key=${secrets[1]} key=${secrets[2]} ${secrets[3]} https://example.test/?access_token=${secrets[4]} {"refresh_token":"${secrets[5]}"}`;
  const safe = redactSensitive(message);
  for (const secret of secrets) assert.ok(!safe.includes(secret), `secret leaked: ${secret}`);
  assert.match(safe, /REDACTED/);
});
