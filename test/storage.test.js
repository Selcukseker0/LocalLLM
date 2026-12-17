import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStorage } from '../src/storage.js';

 test('category history tracks recent use order and durable run/pending state', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-store-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const store = createStorage({ historyFile: path.join(dir, 'history.json'), pendingFile: path.join(dir, 'pending.json') });
  await store.reserveTopic('Buz neden kaygan?', 'bilim', { runId: 'r1' });
  await store.reserveTopic('Kedi müdür olursa', 'eğlence', { runId: 'r2' });
  await store.reserveTopic('Yeni bilim konusu', 'bilim', { runId: 'r3' });
  assert.deepEqual(await store.getRecentCategories(2), ['eğlence', 'bilim']);
  await store.updateRun({ runId: 'r3', status: 'rendering', stage: 'rendering' });
  await store.addRecord({ runId: 'r3', topic: 'Yeni bilim konusu', status: 'ready' });
  await store.setPendingJob({ runId: 'r3', videoPath: '/tmp/video.mp4' });
  assert.equal((await store.getPendingJob()).runId, 'r3');
  assert.equal((await store.getRuns()).find((run) => run.runId === 'r3').stage, 'rendering');
  await store.addRecord({ runId: 'failed-run', topic: 'Başarısız konu', status: 'failed' });
  assert.ok(!(await store.getUsedTopics()).includes('Başarısız konu'), 'failed topics remain eligible for future selection');
  await store.addRecord({ runId: 'r3', topic: 'Yeni bilim konusu', status: 'published' });
  assert.ok((await store.getUsedTopics()).includes('Yeni bilim konusu'), 'published topics are marked consumed');
  await store.clearPendingJob();
  assert.equal(await store.getPendingJob(), null);
});
