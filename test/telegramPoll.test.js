import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TelegramBotApi } from '../src/agents/TelegramAgent.js';

test('poll discards stale queued commands before accepting new Telegram updates', async () => {
  let requests = 0;
  let api;
  const fetchImpl = async (url) => {
    requests += 1;
    const offset = new URL(url).searchParams.get('offset');
    if (requests === 1) {
      assert.equal(offset, '-1', 'startup should query the latest pending update only');
      return { ok: true, json: async () => ({ ok: true, result: [{ update_id: 42, message: { text: '/yayinla' } }] }) };
    }
    assert.equal(offset, '43', 'the stale update is acknowledged before normal polling');
    api.stop();
    return { ok: true, json: async () => ({ ok: true, result: [] }) };
  };
  api = new TelegramBotApi('test-token', fetchImpl);
  const handled = [];
  await api.poll(async (update) => handled.push(update));
  assert.equal(requests, 2);
  assert.deepEqual(handled, [], 'a command sent while offline must not affect a new pending job');
});
