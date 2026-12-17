import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { generateShort } from '../src/pipeline/shortPipeline.js';
import { createStorage } from '../src/storage.js';

test('fiction pipeline writes isolated artifacts and records research as skipped', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-run-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const dir = path.join(root, 'run-a');
  const store = createStorage({ historyFile: path.join(root, 'history.json'), pendingFile: path.join(root, 'pending.json') });
  const oldQuality = process.env.QUALITY_CHECK;
  process.env.QUALITY_CHECK = '0';
  t.after(() => { if (oldQuality === undefined) delete process.env.QUALITY_CHECK; else process.env.QUALITY_CHECK = oldQuality; });
  const voiceAgent = {
    async synthesize(_text, workDir) {
      const audioPath = path.join(workDir, 'voice.mp3');
      const srtPath = path.join(workDir, 'subs.srt');
      await fs.writeFile(audioPath, 'test audio');
      await fs.writeFile(srtPath, '1\n00:00:00,000 --> 00:00:02,000\nTest narration.\n');
      return { audioPath, srtPath, wordsPath: null, words: [], hasWordTimings: false, fallback: true };
    }
  };
  const videoAgent = {
    image: { statusLine: () => 'mock' },
    async renderShorts({ workDir }) {
      const videoPath = path.join(workDir, 'video.mp4');
      await fs.writeFile(videoPath, 'test video');
      return { videoPath, previewPath: path.join(workDir, 'preview.jpg'), coverPath: null, duration: 4, frameCount: 120, scenes: [] };
    }
  };
  const run = await generateShort({
    topic: 'Kedi banka müdürü olursa', category: 'eğlence', contentMode: 'comedy_sketch', text: 'Kedi dosyaları inceler ve fare muhasebeciyle toplantı yapar.',
    workDir: dir, runId: 'test-run-a', voiceAgent, videoAgent, storageAgent: store
  });
  assert.equal(run.topicObj.researchRequired, false);
  assert.equal(run.quality.passed, false, 'quality bypass must never mark a run publishable');
  const research = JSON.parse(await fs.readFile(path.join(dir, 'research.json'), 'utf8'));
  assert.deepEqual(research.sources, []);
  const info = JSON.parse(await fs.readFile(path.join(dir, 'run_info.json'), 'utf8'));
  assert.equal(info.stages.research.status, 'skipped');
  assert.equal(info.runId, 'test-run-a');
  assert.ok(await fs.stat(path.join(dir, 'script.json')));
});
