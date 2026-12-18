/** Shared single-run production pipeline used by CLI and ManagerAgent. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { log } from '../logger.js';
import { TrendAgent } from '../agents/TrendAgent.js';
import { ResearchAgent } from '../agents/ResearchAgent.js';
import { ReviewerAgent } from '../agents/ReviewerAgent.js';
import { ScriptAgent, countWords, splitSentences, estimateSeconds } from '../agents/ScriptAgent.js';
import { VoiceAgent } from '../agents/VoiceAgent.js';
import { WhiteboardVideoAgent } from '../agents/WhiteboardVideoAgent.js';
import { QualityAgent } from '../agents/QualityAgent.js';
import { getAudioDuration } from '../utils/ffmpeg.js';
import { normalizeContentPlan } from '../utils/contentMode.js';
import { storage } from '../storage.js';

export function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

export function slugify(text) {
  return String(text || 'video').toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'video';
}

async function audioSeconds(audioPath) {
  try { return await getAudioDuration(audioPath); } catch { return null; }
}

async function digestFile(filePath) {
  const bytes = await fs.readFile(filePath);
  return createHash('sha256').update(bytes).digest('hex');
}

async function digestDirectory(directory) {
  const entries = [];
  const visit = async (dir, relative = '') => {
    const names = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of names.sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = path.join(relative, entry.name).replaceAll(path.sep, '/');
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await visit(full, rel);
      else if (entry.isFile()) entries.push([rel, await digestFile(full)]);
    }
  };
  await visit(directory);
  return createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

async function digestRenderInputs(workDir, script, audioPath) {
  return createHash('sha256').update(JSON.stringify({
    script,
    audio: await digestFile(audioPath),
    images: await digestDirectory(path.join(workDir, 'images'))
  })).digest('hex');
}

export function hasSufficientResearch(result) {
  return Array.isArray(result?.sources) && result.sources.length > 0 &&
    Array.isArray(result?.facts) && result.facts.length >= 3;
}

/** Automatically cycle through fresh topics until retrieval yields enough verified material. */
export async function findResearchableTopic({ trend, researchAgent, maxAttempts = config.autoTopicResearchAttempts } = {}) {
  const attemptLimit = Number.isInteger(maxAttempts) ? Math.min(10, Math.max(1, maxAttempts)) : config.autoTopicResearchAttempts;
  const exclusions = [];
  const attempts = [];
  let totalSeconds = 0;
  let lastCandidate = null;
  let lastResearch = null;

  for (let index = 0; index < attemptLimit; index += 1) {
    const picked = await trend.pickDailyTopic({ excludeTopics: exclusions });
    if (!picked?.topic) break;
    const candidate = normalizeContentPlan(picked);
    lastCandidate = candidate;
    if (!candidate.researchRequired) {
      return { topicObj: candidate, research: null, researchReady: true, attempts, seconds: totalSeconds };
    }

    const startedAt = Date.now();
    let research;
    let retrievalFailed = false;
    try {
      research = await researchAgent.research(candidate.topic, {
        category: candidate.category, contentMode: candidate.contentMode
      });
    } catch {
      retrievalFailed = true;
      research = { summary: '', title: '', source: '', facts: [], factRecords: [], sources: [], retrievalFailed: true };
    }
    totalSeconds += (Date.now() - startedAt) / 1000;
    lastResearch = research;
    const researchReady = hasSufficientResearch(research);
    const attempt = {
      topic: candidate.topic,
      status: researchReady ? 'accepted' : retrievalFailed ? 'rejected_research_error' : 'rejected_no_verified_research',
      sources: research?.sources?.length || 0,
      facts: research?.facts?.length || 0
    };
    attempts.push(attempt);
    if (researchReady) {
      return { topicObj: candidate, research, researchReady: true, attempts, seconds: totalSeconds };
    }
    exclusions.push(candidate.topic);
    const finalAttempt = attempts.length >= attemptLimit;
    log('ShortPipeline', `Otomatik konu kaynak denetimini geçemedi (${attempts.length}/${attemptLimit}): "${candidate.topic}" — ${attempt.sources} kaynak, ${attempt.facts} doğrulanmış olgu. ${finalAttempt ? 'Deneme sınırına ulaşıldı.' : 'Yeni konu aranıyor.'}`, 'WARN');
  }

  return {
    topicObj: lastCandidate,
    research: lastResearch,
    researchReady: false,
    attempts,
    seconds: totalSeconds
  };
}

export async function generateShort({
  topic = null, category = null, contentMode = null, tone = null, researchRequired = null,
  text = null, scenes = null, review = false, workDir = null, runId = null, resumeWorkDir = null,
  writeMetadata = true, voiceAgent = null, videoAgent = null, storageAgent = storage, onStep = () => {}, scriptOnly = false
} = {}) {
  const trend = new TrendAgent();
  const scriptAgent = new ScriptAgent();
  const reviewer = new ReviewerAgent();
  const researchAgent = new ResearchAgent();
  const voice = voiceAgent || new VoiceAgent();
  const video = videoAgent || new WhiteboardVideoAgent();
  runId ||= randomUUID();
  const timings = {};
  let research = { summary: '', title: '', source: '', facts: [], factRecords: [], sources: [] };
  let prefetchedResearch = null;
  let researchPreflightReady = true;
  let topicAttempts = [];
  let scriptObj = null;
  let voiceResult = null;
  let resumed = null;
  let resumedVideo = null;
  let seconds = null;
  let currentStage = 'selected';
  let dir = workDir;
  let topicObj = null;
  const runInfo = { runId, status: currentStage, createdAt: new Date().toISOString(), artifacts: {}, stages: {}, topicAttempts: [] };

  const persist = async (patch = {}) => {
    Object.assign(runInfo, patch, { runId, workDir: dir, topic: topicObj?.topic, category: topicObj?.category, contentMode: topicObj?.contentMode, tone: topicObj?.tone, updatedAt: new Date().toISOString() });
    if (dir) {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'run_info.json'), JSON.stringify(runInfo, null, 2), 'utf8');
    }
    await storageAgent.updateRun({ runId, workDir: dir, topic: topicObj?.topic, category: topicObj?.category, status: runInfo.status, stage: currentStage, contentMode: topicObj?.contentMode, tone: topicObj?.tone, error: runInfo.error || null });
  };
  const saveJson = async (name, data) => {
    const file = path.join(dir, name);
    await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
    runInfo.artifacts[name] = file;
    return file;
  };

  try {
    if (resumeWorkDir) {
      dir = path.resolve(resumeWorkDir);
      const saved = JSON.parse(await fs.readFile(path.join(dir, 'run_info.json'), 'utf8'));
      if (!saved.runId || !saved.topicObj?.topic) throw new Error('Bu klasörde yeniden başlatılabilir run_info.json/topicObj bulunamadı.');
      runId = saved.runId;
      topicObj = normalizeContentPlan(saved.topicObj);
      topicObj.runId = runId;
      Object.assign(runInfo, saved, { runId, status: 'resuming', error: null });
      resumed = saved;
      research = await fs.readFile(path.join(dir, 'research.json'), 'utf8').then(JSON.parse).catch(() => research);
      scriptObj = await fs.readFile(path.join(dir, 'script.json'), 'utf8').then(JSON.parse).catch(() => null);
      const audioPath = saved.artifacts?.voice || path.join(dir, 'voice.mp3');
      const srtPath = saved.artifacts?.subtitles || path.join(dir, 'subs.srt');
      const wordsPath = saved.artifacts?.wordTimings || path.join(dir, 'words.json');
      const audioExists = await fs.stat(audioPath).then(() => true).catch(() => false);
      const srtExists = await fs.stat(srtPath).then(() => true).catch(() => false);
      if (audioExists && srtExists && scriptObj?.narration) {
        const timingData = await fs.readFile(wordsPath, 'utf8').then(JSON.parse).catch(() => ({}));
        const savedVoice = saved.stages?.voice || {};
        const sourceDigest = createHash('sha256').update(String(scriptObj.narration)).digest('hex');
        const audioDigest = await digestFile(audioPath);
        const subtitleDigest = await digestFile(srtPath);
        const timingDigest = await fs.stat(wordsPath).then(() => digestFile(wordsPath)).catch(() => null);
        const voiceMatches = savedVoice.sourceDigest === sourceDigest && savedVoice.audioDigest === audioDigest &&
          savedVoice.subtitleDigest === subtitleDigest && (savedVoice.timingDigest || null) === timingDigest;
        if (voiceMatches) {
          voiceResult = { audioPath, srtPath, wordsPath: timingData.words?.length ? wordsPath : null, words: timingData.words || [], cues: timingData.cues || [], hasWordTimings: Boolean(timingData.words?.length), timingMode: timingData.words?.length ? 'word' : 'subtitle', fallback: !timingData.words?.length };
        } else log('ShortPipeline', 'Resume: betik/ses/altyazı/zamanlama özeti değişmiş veya eksik; seslendirme güvenli biçimde yeniden üretilecek.', 'WARN');
      }
      const oldVideoPath = saved.artifacts?.video || path.join(dir, 'video.mp4');
      if (saved.stages?.render?.status === 'completed' && scriptObj && voiceResult &&
        saved.stages.render.inputDigest === await digestRenderInputs(dir, scriptObj, voiceResult.audioPath) &&
        saved.stages.render.videoDigest === await fs.stat(oldVideoPath).then(() => digestFile(oldVideoPath)).catch(() => null)) {
        resumedVideo = { videoPath: oldVideoPath, previewPath: saved.artifacts?.preview || path.join(dir, 'preview.jpg'), coverPath: saved.artifacts?.cover || null, frameCount: saved.frameCount || 0, duration: saved.duration || await getAudioDuration(oldVideoPath), scenes: (saved.scene_plan || []).map((scene) => scene.id).filter(Boolean) };
      } else if (saved.stages?.render?.status === 'completed') {
        log('ShortPipeline', 'Resume: betik, ses, görseller veya render özeti değişmiş; eski video kullanılmayacak.', 'WARN');
      }
      await persist({ status: 'resuming', topicObj, resumedFrom: saved.status });
    } else {
      if (topic) {
        topicObj = normalizeContentPlan({ topic, category: category || 'gündem', contentMode: contentMode || 'factual_explainer', tone, researchRequired });
      } else {
        const selection = await findResearchableTopic({ trend, researchAgent });
        topicObj = selection.topicObj;
        prefetchedResearch = selection.research;
        researchPreflightReady = selection.researchReady;
        topicAttempts = selection.attempts;
        timings.research = selection.seconds;
        if (!topicObj) throw new Error('Otomatik konu seçimi kullanılabilir bir konu bulamadı. RSS, trend ve kaynak bağlantılarını kontrol edip tekrar deneyin.');
      }
      const safeTopic = slugify(topicObj.topic);
      dir ||= path.join(config.paths.outputDir, new Date().toISOString().slice(0, 10), `${stamp()}_${runId.slice(0, 8)}_${safeTopic}`);
      await fs.mkdir(dir, { recursive: true });
      topicObj.runId = runId;
      runInfo.status = 'selected';
      runInfo.topicAttempts = topicAttempts;
      await persist({ topicObj, status: 'selected' });
      await storageAgent.reserveTopic(topicObj.topic, topicObj.category, { runId, status: 'selected' });
      onStep({ step: 'topic', data: { topicObj, workDir: dir, runId, researchReady: researchPreflightReady, attempts: topicAttempts } });
    }

    const savedResearchExists = Boolean(resumed && await fs.stat(path.join(dir, 'research.json')).then(() => true).catch(() => false));
    if (savedResearchExists) {
      runInfo.stages.research = { ...(runInfo.stages.research || {}), status: 'reused' };
    } else if (topicObj.researchRequired) {
      currentStage = 'researching';
      await persist({ status: currentStage });
      if (prefetchedResearch) {
        research = prefetchedResearch;
      } else {
        const start = Date.now();
        research = await researchAgent.research(topicObj.topic, { category: topicObj.category, contentMode: topicObj.contentMode });
        timings.research = (Date.now() - start) / 1000;
      }
      const researchReady = hasSufficientResearch(research);
      await saveJson('research.json', research);
      runInfo.stages.research = {
        status: researchReady ? 'completed' : 'failed', seconds: timings.research || 0,
        sourceCount: research.sources?.length || 0, factCount: research.facts?.length || 0
      };
      await persist({ status: currentStage });
    } else {
      runInfo.stages.research = { status: 'skipped', reason: 'researchRequired=false' };
      await saveJson('research.json', research);
    }
    const researchReady = hasSufficientResearch(research);
    onStep({ step: 'research', data: { research, seconds: timings.research || 0, skipped: !topicObj.researchRequired, researchable: researchReady, attempts: runInfo.topicAttempts || [] } });
    if (topicObj.researchRequired && !text && !researchReady) {
      const attempted = runInfo.topicAttempts?.length || 1;
      throw new Error(`Doğrulanmış araştırma bulunamadı; ${attempted} otomatik konu denendi. Güvenilir kaynak bulunmadan gerçek içerik senaryosu üretilmedi.`);
    }

    if (scriptObj) {
      runInfo.stages.script = { ...(runInfo.stages.script || {}), status: 'reused' };
    } else if (text) {
      scriptObj = { title: topicObj.topic, description: text.slice(0, 160), tags: [], narration: text.replace(/\s+/g, ' ').trim(), scenes: [], sceneHints: null, sceneObjects: null, labels: [], visualQueries: [], contentMode: topicObj.contentMode, tone: topicObj.tone };
      onStep({ step: 'manual-text', data: { narration: scriptObj.narration, words: countWords(scriptObj.narration), sentences: splitSentences(scriptObj.narration).length } });
    } else {
      currentStage = 'scripting';
      await persist({ status: currentStage });
      const start = Date.now();
      scriptObj = await scriptAgent.generateScript(topicObj, '', research);
      timings.script = (Date.now() - start) / 1000;
      scriptObj.contentMode = topicObj.contentMode;
      scriptObj.tone = topicObj.tone;
      onStep({ step: 'script', data: { script: scriptObj, seconds: timings.script, words: countWords(scriptObj.narration) } });
    }
    await saveJson('script.json', scriptObj);
    await fs.writeFile(path.join(dir, 'narration.txt'), scriptObj.narration, 'utf8');
    runInfo.stages.script = { status: 'completed', seconds: timings.script || 0, words: countWords(scriptObj.narration) };
    currentStage = 'script_ready';
    await persist({ status: 'script_ready' });
    if (review && !text) {
      const start = Date.now();
      let verdict = await reviewer.reviewScript(scriptObj);
      if (!verdict.approved) {
        scriptObj = await scriptAgent.generateScript(topicObj, verdict.feedback, research);
        verdict = await reviewer.reviewScript(scriptObj);
      }
      timings.review = (Date.now() - start) / 1000;
      await saveJson('script.json', scriptObj);
      await persist({ status: 'script_ready' });
      onStep({ step: 'review', data: { verdict, seconds: timings.review } });
    }
    if (scriptOnly) {
      runInfo.status = 'script_ready';
      await persist({ status: runInfo.status });
      return { runId, workDir: dir, topicObj, research, script: scriptObj, scriptPath: path.join(dir, 'script.json'), scriptOnly: true, timings };
    }

    currentStage = voiceResult ? 'rendering' : 'voice';
    await persist({ status: currentStage });
    if (!voiceResult) {
      const voiceStart = Date.now();
      voiceResult = await voice.synthesize(scriptObj.narration, dir);
      timings.voice = (Date.now() - voiceStart) / 1000;
    } else {
      runInfo.stages.voice = { ...(runInfo.stages.voice || {}), status: 'reused' };
    }
    seconds = await audioSeconds(voiceResult.audioPath);
    runInfo.artifacts.voice = voiceResult.audioPath;
    runInfo.artifacts.subtitles = voiceResult.srtPath;
    if (voiceResult.wordsPath) runInfo.artifacts.wordTimings = voiceResult.wordsPath;
    runInfo.stages.voice = {
      status: 'completed', seconds: timings.voice, wordTiming: Boolean(voiceResult.words?.length), fallback: voiceResult.fallback || null,
      sourceDigest: createHash('sha256').update(String(scriptObj.narration || '')).digest('hex'),
      audioDigest: await digestFile(voiceResult.audioPath),
      subtitleDigest: await digestFile(voiceResult.srtPath),
      timingDigest: voiceResult.wordsPath ? await digestFile(voiceResult.wordsPath) : null
    };
    await persist({ status: currentStage });
    onStep({ step: 'voice', data: { voiceResult, audioSeconds: seconds, seconds: timings.voice } });

    currentStage = 'rendering';
    await persist({ status: currentStage });
    const videoStart = Date.now();
    let result = resumedVideo;
    if (!result) result = await video.renderShorts({
      audioPath: voiceResult.audioPath, srtPath: voiceResult.srtPath, narration: scriptObj.narration,
      sceneHints: scriptObj.sceneHints, sceneLabels: scriptObj.labels, sceneObjects: scriptObj.sceneObjects || null,
      words: voiceResult.words || null, topic: topicObj.topic,
      scenes: Array.isArray(scenes) && scenes.length ? scenes : null, workDir: dir, fileName: 'video.mp4'
    });
    if (!resumedVideo) timings.video = (Date.now() - videoStart) / 1000;
    else runInfo.stages.render = { ...(runInfo.stages.render || {}), status: 'reused' };
    Object.assign(runInfo.artifacts, { video: result.videoPath, preview: result.previewPath, cover: result.coverPath || null });
    runInfo.stages.render = {
      status: 'completed', seconds: timings.video,
      inputDigest: await digestRenderInputs(dir, scriptObj, voiceResult.audioPath),
      videoDigest: await digestFile(result.videoPath)
    };
    runInfo.duration = result.duration;
    runInfo.frameCount = result.frameCount;
    const renderInfo = resumedVideo ? (resumed || {}) : await fs.readFile(path.join(dir, 'run_info.json'), 'utf8').then(JSON.parse).catch(() => ({}));
    if (renderInfo.scene_plan) runInfo.scene_plan = renderInfo.scene_plan;
    if (renderInfo.assets) runInfo.renderAssets = renderInfo.assets;
    await persist({ status: currentStage });
    onStep({ step: 'video', data: { result, seconds: timings.video, image: video.image } });

    let quality = null;
    if (process.env.QUALITY_CHECK === '0') {
      quality = { passed: false, skipped: true, errors: ['QUALITY_CHECK=0: kalite kapısı atlandı; otomatik yayın güvenli değil.'] };
      runInfo.stages.quality = { status: 'skipped', errors: quality.errors };
    } else {
      currentStage = 'quality_check';
      await persist({ status: currentStage });
      quality = await new QualityAgent().inspect(result.videoPath, voiceResult.srtPath, seconds, { script: scriptObj, workDir: dir, wordTiming: voiceResult.words?.length ? voiceResult.words : false });
      runInfo.stages.quality = { status: quality.passed ? 'passed' : 'failed', ...quality };
    }
    runInfo.status = quality?.passed ? 'ready' : 'failed';
    await persist({ status: runInfo.status, quality });
    onStep({ step: 'quality', data: { quality } });

    let metadataPath = null;
    if (writeMetadata) {
      const sources = (research.sources || []).map((source) => `${source.title}: ${source.url}`);
      const metadata = {
        title: `${scriptObj.title} #shorts`.slice(0, 100),
        description: [scriptObj.description || scriptObj.title, topicObj.isFiction ? 'Kurgu içeriktir.' : '', sources.length ? `Kaynaklar:\n${sources.join('\n')}` : ''].filter(Boolean).join('\n\n'),
        tags: scriptObj.tags || [], contentMode: topicObj.contentMode, tone: topicObj.tone
      };
      metadataPath = await saveJson('youtube_metadata.json', metadata);
    }
    await storageAgent.addRecord({ runId, topic: topicObj.topic, category: topicObj.category, status: runInfo.status, videoPath: result.videoPath, contentMode: topicObj.contentMode });
    return { runId, workDir: dir, topicObj, research, script: scriptObj, voice: voiceResult, audioSeconds: seconds, video: result, quality, metadataPath, timings };
  } catch (error) {
    runInfo.status = 'failed';
    runInfo.error = { stage: currentStage, message: String(error?.message || error), at: new Date().toISOString() };
    await persist({ status: 'failed' }).catch((persistError) => log('Pipeline', `run_info kaydedilemedi: ${persistError.message}`, 'ERROR'));
    if (topicObj?.topic) await storageAgent.addRecord({ runId, topic: topicObj.topic, category: topicObj.category, status: 'failed', error: runInfo.error.message }).catch(() => {});
    throw error;
  }
}

export { estimateSeconds };
