import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { log } from '../logger.js';
import { probeMedia, resolveBinaries } from '../utils/ffmpeg.js';
import { VisionAgent } from './VisionAgent.js';

const execFileAsync = promisify(execFile);
const TIME_RE = /(\d{2}):(\d{2}):(\d{2}),(\d{3})/;
function timestampSeconds(value) {
  const match = String(value).match(TIME_RE);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000 : null;
}
function parseCues(srt) {
  return srt.split(/\r?\n\s*\r?\n/).map((block) => {
    const lines = block.split(/\r?\n/);
    const timing = lines.find((line) => line.includes('-->'));
    if (!timing) return null;
    const [start, end] = timing.split('-->').map((part) => part.trim());
    return { start: timestampSeconds(start), end: timestampSeconds(end), text: lines.slice(lines.indexOf(timing) + 1).join(' ').trim() };
  }).filter(Boolean);
}

export function wordsIn(text) {
  return String(text || '').toLocaleLowerCase('tr').match(/[\p{L}\p{N}]+/gu) || [];
}

/** Place QA samples at representative scene midpoints, using actual word timing when available. */
export function getVisualSamplePoints(scenes, duration, timedWords = null, maxSamples = 5) {
  if (!Array.isArray(scenes) || !scenes.length || !(duration > 0)) return [];
  const counts = scenes.map((scene) => wordsIn(scene.narration).length);
  const totalWords = counts.reduce((sum, count) => sum + count, 0);
  const count = Math.min(scenes.length, Math.max(1, maxSamples));
  const indices = [...new Set(Array.from({ length: count }, (_, i) =>
    Math.round(i * (scenes.length - 1) / Math.max(1, count - 1))
  ))];
  let prefix = 0;
  const starts = counts.map((words) => { const start = prefix; prefix += words; return start; });
  return indices.map((sceneIndex) => {
    const targetWord = starts[sceneIndex] + Math.max(0, counts[sceneIndex] - 1) / 2;
    let time = totalWords > 0 ? duration * ((targetWord + 0.5) / totalWords) : duration * ((sceneIndex + 0.5) / scenes.length);
    if (Array.isArray(timedWords) && timedWords.length && totalWords > 0) {
      const wordIndex = Math.min(timedWords.length - 1, Math.max(0, Math.round(targetWord * timedWords.length / totalWords)));
      const word = timedWords[wordIndex];
      const start = Number(word?.start);
      const end = Number(word?.end);
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) time = (start + end) / 2;
    }
    return { sceneIndex, time: Math.min(duration - 0.1, Math.max(0, time)) };
  });
}

export class QualityAgent {
  async inspect(videoPath, srtPath, expectedAudioDuration, { script = null, workDir = path.dirname(videoPath), wordTiming = null } = {}) {
    const errors = [];
    const warnings = [];
    const stat = await fs.stat(videoPath).catch(() => null);
    if (!stat || stat.size < 500_000) errors.push('Video dosyası yok veya çok küçük.');

    const srtContent = await fs.readFile(srtPath, 'utf8').catch(() => '');
    if (srtContent.trim().length < 20 || !srtContent.includes('-->')) errors.push('Altyazı (SRT) dosyası boş veya bozuk.');
    const cues = parseCues(srtContent);
    cues.forEach((cue, index) => {
      if (cue.start === null || cue.end === null || cue.end <= cue.start) errors.push(`Altyazı ${index + 1}: zaman damgası geçersiz.`);
      if ([...cue.text].length > 48) warnings.push(`Altyazı ${index + 1}: yazı yoğunluğu yüksek; mobil önizlemede kontrol edin.`);
      if (cue.start !== null && cue.end - cue.start > 8) warnings.push(`Altyazı ${index + 1}: ${Math.round(cue.end - cue.start)} saniyeden uzun ekranda kalıyor.`);
      if (index && cues[index - 1].end !== null && cue.start !== null && cue.start < cues[index - 1].end - 0.08) errors.push(`Altyazı ${index + 1}: önceki altyazıyla çakışıyor.`);
    });
    if (cues.length < 6) warnings.push(`Altyazı parça sayısı düşük (${cues.length}).`);
    let subtitleMatch = null;
    if (script?.narration && cues.length) {
      const scriptWords = wordsIn(script.narration);
      const subtitleWords = new Set(wordsIn(cues.map((cue) => cue.text).join(' ')));
      subtitleMatch = scriptWords.length ? scriptWords.filter((word) => subtitleWords.has(word)).length / scriptWords.length : 1;
      if (subtitleMatch < 0.75) errors.push(`Altyazı anlatımla uyuşmuyor (kelime kapsaması %${Math.round(subtitleMatch * 100)}).`);
    }

    const info = await probeMedia(videoPath);
    const vStream = info.streams?.find((stream) => stream.codec_type === 'video');
    const aStream = info.streams?.find((stream) => stream.codec_type === 'audio');
    const vDuration = Number.parseFloat(vStream?.duration || info.format?.duration || '0');
    const aDuration = Number.parseFloat(aStream?.duration || '0');
    if (!vStream || vStream.width !== 1080 || vStream.height !== 1920) errors.push(`Çözünürlük 1080x1920 değil (${vStream?.width}x${vStream?.height}).`);
    if (!aStream) errors.push('Videoda ses kanalı yok.');
    // Süre bir içerik hedefidir, mutlak kalite hatası değildir; yalnızca boş/uzun üretimler uyarılır.
    if (vDuration <= 0) errors.push('Video süresi okunamadı.');
    else if (vDuration < 8 || vDuration > 180) warnings.push(`Olağandışı video süresi: ${vDuration.toFixed(1)} saniye.`);
    const expected = Number(expectedAudioDuration);
    const syncProblems = [];
    if (Number.isFinite(expected) && expected > 0 && Math.abs(vDuration - expected) > 1.5) syncProblems.push(`Video ${vDuration.toFixed(1)}s / kaynak ses ${expected.toFixed(1)}s`);
    if (aDuration > 0 && Math.abs(vDuration - aDuration) > 1.5) syncProblems.push(`Video ${vDuration.toFixed(1)}s / video ses kanalı ${aDuration.toFixed(1)}s`);
    if (syncProblems.length) errors.push(`Ses-görüntü senkron farkı çok yüksek (${syncProblems.join(' | ')}).`);

    const { ffmpeg } = await resolveBinaries();
    let blackErr = '';
    try { ({ stderr: blackErr } = await execFileAsync(ffmpeg, ['-i', videoPath, '-vf', 'blackdetect=d=1.5:pix_th=0.10', '-an', '-f', 'null', '-'])); }
    catch (error) {
      blackErr = String(error.stderr || '');
      errors.push(`Siyah kare denetimi çalıştırılamadı: ${String(error.message || error).slice(0, 180)}`);
    }
    if (blackErr.includes('black_duration')) errors.push('1.5 saniyeden uzun siyah ekran tespit edildi.');
    let volErr = '';
    try { ({ stderr: volErr } = await execFileAsync(ffmpeg, ['-i', videoPath, '-af', 'volumedetect', '-vn', '-f', 'null', '-'])); }
    catch (error) {
      volErr = String(error.stderr || '');
      errors.push(`Ses seviyesi denetimi çalıştırılamadı: ${String(error.message || error).slice(0, 180)}`);
    }
    const volMatch = volErr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    if (!volMatch) errors.push('Ses seviyesi okunamadı; ses kalite denetimi tamamlanamadı.');
    else if (Number.parseFloat(volMatch[1]) < -55) errors.push(`Ses seviyesi aşırı düşük veya sessiz (${volMatch[1]} dB).`);

    const timedWords = Array.isArray(wordTiming) ? wordTiming : null;
    if (wordTiming === false || (Array.isArray(wordTiming) && wordTiming.length === 0)) warnings.push('Seslendirme CLI yedeğiyle üretildi; kelime bazlı zamanlama yok, yalnızca altyazı zamanları kullanılıyor.');
    const visualScenes = script?.scenes?.length ? script.scenes : String(script?.narration || '').split(/(?<=[.!?])\s+/).filter(Boolean).map((narration) => ({ narration, visualObjects: [] }));
    const visuals = [];
    const vision = new VisionAgent();
    if (visualScenes.length && vision.isEnabled() && vDuration > 0) {
      const sampleDir = path.join(workDir, 'frames', 'quality');
      await fs.mkdir(sampleDir, { recursive: true });
      const samplePoints = getVisualSamplePoints(visualScenes, vDuration, timedWords);
      for (const { time, sceneIndex } of samplePoints) {
        const scene = visualScenes[sceneIndex];
        const framePath = path.join(sampleDir, `sample_${Math.round(time * 1000)}.jpg`);
        try {
          await execFileAsync(ffmpeg, ['-y', '-ss', String(time), '-i', videoPath, '-frames:v', '1', '-q:v', '3', framePath], { timeout: 30000 });
          const verdict = await vision.check(framePath, scene.narration, scene.visualObjects || []);
          if (verdict) {
            visuals.push({ time, sceneIndex, score: verdict.score, note: verdict.note });
            if (verdict.score < 5) errors.push(`Örnek kare ${sceneIndex + 1}: anlatım-görsel uyumu düşük (${verdict.score}/10).`);
          } else errors.push(`Örnek kare ${sceneIndex + 1} görsel denetimi sonuç vermedi; anlamsal kalite doğrulanamadı.`);
        } catch (error) { errors.push(`Örnek kare ${sceneIndex + 1} denetlenemedi; görsel kalite doğrulanamadı: ${String(error.message || error).slice(0, 180)}`); }
      }
    } else if (visualScenes.length) {
      if (process.env.QUALITY_ALLOW_NO_VISION === '1') errors.push('Vision denetimi açıkça atlandı; yerel render tamamlanabilir ancak otomatik yayın kalite kapısını geçemez.');
      else errors.push('Sahneli içerik için VisionAgent etkin değil; görsel-anlatım kalite kapısı geçemedi. Yerel atlama otomatik yayına izin vermez.');
    }

    const passed = errors.length === 0;
    log('QualityAgent', passed ? 'Nihai kalite kapısı GEÇTİ.' : `Kalite HATALARI: ${errors.join(' | ')}`, passed ? 'INFO' : 'WARN');
    return { passed, errors, warnings, duration: vDuration, subtitleCues: cues.length, subtitleMatch, visuals, wordTiming: Boolean(timedWords?.length || wordTiming === true) };
  }
}
