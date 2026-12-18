import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ManagerAgent, nextPublishTime } from '../src/agents/ManagerAgent.js';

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

test('overlapping preview sends are coalesced per pending run', async () => {
  const manager = new ManagerAgent();
  manager.restorePendingJob = async () => manager.pendingJob;
  manager.pendingJob = { runId: 'preview-lock', videoPath: '/tmp/mock.mp4', scriptObj: {}, publishAt: new Date().toISOString(), previewSent: false };
  let sends = 0;
  manager.telegram.sendPreview = async () => {
    sends += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    return false;
  };
  await Promise.all([manager.sendToTelegramForApproval(), manager.sendToTelegramForApproval()]);
  assert.equal(sends, 1);
});

test('overlapping scheduled production triggers share one in-flight run', async () => {
  const manager = new ManagerAgent();
  manager.restorePendingJob = async () => null;
  manager.telegram.notify = async () => {};
  let calls = 0;
  manager.runShort = async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return { quality: { passed: false, errors: ['mock failure'] }, workDir: '/tmp/mock-run' };
  };
  const [first, second] = await Promise.all([manager.prepareDailyVideo(), manager.prepareDailyVideo()]);
  assert.equal(calls, 1);
  assert.equal(first, null);
  assert.equal(second, null);
});
