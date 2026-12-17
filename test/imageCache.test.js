import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ImageAgent } from '../src/agents/ImageAgent.js';

 test('scene image is reused only when its complete prompt digest matches', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-images-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const agent = new ImageAgent();
  agent.provider = 'custom';
  agent.isEnabled = () => true;
  let generated = 0;
  agent.requestImage = async () => { generated += 1; return Buffer.alloc(4096, generated); };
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
