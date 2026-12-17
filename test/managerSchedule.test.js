import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextPublishTime } from '../src/agents/ManagerAgent.js';

test('next publish slot leaves at least five minutes for preview', () => {
  const now = new Date(2026, 11, 17, 19, 40, 0, 0);
  const next = nextPublishTime(now, { hour: 20, minute: 0 });
  assert.equal(next.getDate(), 17);
  assert.equal(next.getHours(), 20);
  assert.equal(next.getMinutes(), 0);
});

test('late production moves to next day rather than silently missing preview', () => {
  const now = new Date(2026, 11, 17, 19, 56, 0, 0);
  const next = nextPublishTime(now, { hour: 20, minute: 0 });
  assert.equal(next.getDate(), 18);
  assert.equal(next.getHours(), 20);
});
