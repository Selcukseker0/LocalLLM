import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { generateShort } from '../src/pipeline/shortPipeline.js';
import { createStorage } from '../src/storage.js';

function pipelineMocks() {
  const calls = { voice: 0, render: 0 };
  const voiceAgent = {
    async synthesize(_text, workDir) {
      calls.voice += 1;
      const audioPath = path.join(workDir, 'voice.mp3');
      const srtPath = path.join(workDir, 'subs.srt');
      await fs.writeFile(audioPath, `test audio ${calls.voice}`);
      await fs.writeFile(srtPath, `1\n00:00:00,000 --> 00:00:02,000\nTest narration ${calls.voice}.\n`);
      return { audioPath, srtPath, wordsPath: null, words: [], hasWordTimings: false, fallback: true };
    }
  };
  const videoAgent = {
    image: { statusLine: () => 'mock' },
    async renderShorts({ workDir }) {
      calls.render += 1;
      const videoPath = path.join(workDir, 'video.mp4');
      await fs.mkdir(path.join(workDir, 'images'), { recursive: true });
      await fs.writeFile(path.join(workDir, 'images', 'scene_01.png'), `mock scene image ${calls.render}`);
      await fs.writeFile(videoPath, `test video ${calls.render}`);
      return { videoPath, previewPath: path.join(workDir, 'preview.jpg'), coverPath: null, duration: 4, frameCount: 120, scenes: [] };
    }
  };
  return { calls, voiceAgent, videoAgent };
}

function makeStore(root) {
  return createStorage({ historyFile: path.join(root, 'history.json'), pendingFile: path.join(root, 'pending.json') });
}

test('fiction pipeline writes isolated artifacts and records research as skipped', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-run-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const dir = path.join(root, 'run-a');
  const store = makeStore(root);
  const oldQuality = process.env.QUALITY_CHECK;
  process.env.QUALITY_CHECK = '0';
  t.after(() => { if (oldQuality === undefined) delete process.env.QUALITY_CHECK; else process.env.QUALITY_CHECK = oldQuality; });
  const { voiceAgent, videoAgent } = pipelineMocks();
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

test('resume revalidates script, voice, images and render fingerprints before reuse', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-resume-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const oldQuality = process.env.QUALITY_CHECK;
  process.env.QUALITY_CHECK = '0';
  t.after(() => { if (oldQuality === undefined) delete process.env.QUALITY_CHECK; else process.env.QUALITY_CHECK = oldQuality; });
  const dir = path.join(root, 'run');
  const store = makeStore(root);
  const mocks = pipelineMocks();
  await generateShort({
    topic: 'Apartman kurgu skeçi', category: 'eğlence', contentMode: 'comedy_sketch', text: 'Yönetici toplantıyı başlatır ve kedi tutanakları yazar.',
    workDir: dir, runId: 'resume-run', voiceAgent: mocks.voiceAgent, videoAgent: mocks.videoAgent, storageAgent: store
  });
  const scriptPath = path.join(dir, 'script.json');
  const script = JSON.parse(await fs.readFile(scriptPath, 'utf8'));
  script.narration = 'Yönetici toplantıyı erteler ve kedi yeni tutanaklar yazar.';
  await fs.writeFile(scriptPath, JSON.stringify(script, null, 2));

  await generateShort({
    resumeWorkDir: dir, voiceAgent: mocks.voiceAgent, videoAgent: mocks.videoAgent, storageAgent: store
  });
  assert.equal(mocks.calls.voice, 2, 'changed narration must invalidate old audio/subtitles');
  assert.equal(mocks.calls.render, 2, 'changed script must invalidate old rendered video');
});

test('resume invalidates a rendered video when a scene image changed', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'localllm-image-resume-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const oldQuality = process.env.QUALITY_CHECK;
  process.env.QUALITY_CHECK = '0';
  t.after(() => { if (oldQuality === undefined) delete process.env.QUALITY_CHECK; else process.env.QUALITY_CHECK = oldQuality; });
  const dir = path.join(root, 'run');
  const store = makeStore(root);
  const mocks = pipelineMocks();
  const request = {
    topic: 'Apartman kurgu skeçi', category: 'eğlence', contentMode: 'comedy_sketch', text: 'Yönetici toplantıyı başlatır ve kedi tutanakları yazar.',
    workDir: dir, runId: 'image-resume-run', voiceAgent: mocks.voiceAgent, videoAgent: mocks.videoAgent, storageAgent: store
  };
  await generateShort(request);
  await fs.writeFile(path.join(dir, 'images', 'scene_01.png'), 'user changed image bytes');
  await generateShort({ resumeWorkDir: dir, voiceAgent: mocks.voiceAgent, videoAgent: mocks.videoAgent, storageAgent: store });
  assert.equal(mocks.calls.voice, 1, 'unchanged script keeps the validated voice');
  assert.equal(mocks.calls.render, 2, 'changed scene image invalidates the old video');
});
