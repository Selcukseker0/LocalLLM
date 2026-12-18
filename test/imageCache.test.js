import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ImageAgent, isValidImageBuffer, resolveImageDeadlineMs } from '../src/agents/ImageAgent.js';

function fakePng(fill) {
  const buffer = Buffer.alloc(4096, fill);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(64, 16);
  buffer.writeUInt32BE(64, 20);
  buffer.write('IEND', buffer.length - 8, 'ascii');
  return buffer;
}

test('scene image is reused only when its complete prompt digest matches', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-images-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const agent = new ImageAgent();
  agent.provider = 'custom';
  agent.isEnabled = () => true;
  let generated = 0;
  agent.requestImage = async () => { generated += 1; return fakePng(generated); };
  const job = { narration: 'Kedi kutuya girer.', description: 'Kedi geniş planda kutuya giriyor', objects: ['kedi', 'kutu'] };
  await agent.generateForScenes([job], dir);
  await agent.generateForScenes([job], dir);
  assert.equal(generated, 1, 'unchanged prompt should reuse the verified image');
  await agent.generateForScenes([{ ...job, description: 'Kedi küçük kutuya sıkışıyor, yakın plan' }], dir);
  assert.equal(generated, 2, 'changed prompt should invalidate the old scene file');
  const manifest = JSON.parse(await fs.readFile(path.join(dir, 'images', 'image_manifest.json'), 'utf8'));
  assert.ok(manifest.scenes['1'].promptHash);
  assert.ok(manifest.scenes['1'].contentHash);
});

test('image production deadline grows with scenes, retries, and provider pacing', () => {
  const short = resolveImageDeadlineMs({ provider: 'openai', sceneCount: 1, requestDelayMs: 0, maxAttempts: 2, env: {} });
  const longer = resolveImageDeadlineMs({ provider: 'pollinations', sceneCount: 8, requestDelayMs: 8000, maxAttempts: 3, env: {} });
  assert.ok(short >= 60000);
  assert.ok(longer > short);
  assert.ok(longer <= 900000);
});

test('image cache rejects corrupt and unrecognized artifacts', () => {
  assert.equal(isValidImageBuffer(Buffer.alloc(4096, 1)), false);
  const corrupt = fakePng(7);
  corrupt.writeUInt32BE(0, 16);
  assert.equal(isValidImageBuffer(corrupt), false);
  assert.equal(isValidImageBuffer(fakePng(8)), true);
});

test('explicit image timeout remains an override', () => {
  assert.equal(resolveImageDeadlineMs({
    provider: 'gemini', sceneCount: 20, requestDelayMs: 10000, maxAttempts: 3,
    env: { IMAGE_TOTAL_TIMEOUT_MS: '123456' }
  }), 123456);
});
