This file is a merged representation of the entire codebase, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of the entire repository's contents.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
data/
  history.json
docs/
  cizim-mantigi.md
  denetim.md
src/
  agents/
    DeveloperAgent.js
    ImageAgent.js
    ManagerAgent.js
    QualityAgent.js
    ResearchAgent.js
    ReviewerAgent.js
    ScriptAgent.js
    TelegramAgent.js
    TrendAgent.js
    VisionAgent.js
    VoiceAgent.js
    WhiteboardVideoAgent.js
    YouTubeAgent.js
  llm/
    gemini.js
    ollamaClient.js
    provider.js
  pipeline/
    shortPipeline.js
  scripts/
    autoVideo.js
    doctor.js
    initEnv.js
    listModels.js
    whiteboardDemo.js
    youtubeAuth.js
  utils/
    envBootstrap.js
    envCheck.js
    envLoad.js
    ffmpeg.js
    text.js
  whiteboard/
    assets/
      music/
        paper_plucks.mp3
      hand_marker_raw.png
      hand_marker.json
      hand_marker.png
    cover.py
    ink.py
    prepare_hand.py
    render.py
    scenes.py
    subtitles.py
    tts_timing.py
  config.js
  index.js
  logger.js
  storage.js
test/
  customProvider.test.js
  envCheck.test.js
  envLoad.test.js
  provider.test.js
  research.test.js
  scriptSplit.test.js
  trend.test.js
  validation.test.js
.env.duzeltilmis
.env.example
.gitignore
package.json
README.md
requirements.txt
````

# Files

## File: src/agents/DeveloperAgent.js
````javascript
import { askOllama } from '../llm/ollamaClient.js';

export class DeveloperAgent {
  async analyzeError(errorMessage) {
    return askOllama({
      system: 'Sen LocalAgentTeam Developer ajanısın. Sistem hatalarını analiz edip kısa ve net çözüm önerirsin.',
      prompt: `Şu sistem hatası için olası sebep ve çözüm adımı nedir?\nHata: ${errorMessage}`
    });
  }
}
````

## File: src/agents/TelegramAgent.js
````javascript
import TelegramBot from 'node-telegram-bot-api';
import { config } from '../config.js';
import { log } from '../logger.js';

export class TelegramAgent {
  constructor() {
    this.bot = null;
    this.decision = 'pending';
  }

  init(onImmediatePublish) {
    if (!config.telegramBotToken || !config.telegramChatId) {
      log('TelegramAgent', 'Telegram ayarları eksik, bot pasif.', 'WARN');
      return;
    }

    this.bot = new TelegramBot(config.telegramBotToken, { polling: true });
    const isOwner = (msg) => String(msg.chat.id) === String(config.telegramChatId);

    this.bot.onText(/\/yayinla/, async (msg) => {
      if (!isOwner(msg)) return;
      this.decision = 'publish';
      await this.bot.sendMessage(msg.chat.id, 'Onay alındı! Video hemen YouTube\'a yükleniyor...');
      if (onImmediatePublish) await onImmediatePublish();
    });

    this.bot.onText(/\/iptal/, async (msg) => {
      if (!isOwner(msg)) return;
      this.decision = 'cancel';
      await this.bot.sendMessage(msg.chat.id, 'Bugünkü yayın İPTAL edildi.');
    });

    this.bot.onText(/\/ertele/, async (msg) => {
      if (!isOwner(msg)) return;
      this.decision = 'postpone';
      await this.bot.sendMessage(msg.chat.id, 'Yayın ERTELENDİ. Bugün yüklenmeyecek.');
    });

    log('TelegramAgent', 'Telegram botu aktif ve komutları dinliyor.');
  }

  resetDecision() {
    this.decision = 'pending';
  }

   async sendPreview(videoPath, script) {
    if (!this.bot) return;
    const caption =
      `🎬 Günün Shorts Videosu Hazır!\n\n` +
      `Başlık: ${script.title}\n\n` +
      `20:00'da otomatik yayınlanacak.\n` +
      `Komutlar:\n/yayinla - Şimdi yükle\n/iptal - İptal et\n/ertele - Ertele`;
    try {
      await this.bot.sendVideo(config.telegramChatId, videoPath, { caption });
      log('TelegramAgent', 'Önizleme Telegram\'a gönderildi.');
    } catch (err) {
      log('TelegramAgent', `Önizleme gönderilemedi: ${err.message}`, 'ERROR');
    }
  }

  async notify(text) {
    if (!this.bot) return;
    try {
      await this.bot.sendMessage(config.telegramChatId, text);
    } catch (err) {
      log('TelegramAgent', `Mesaj gönderilemedi: ${err.message}`, 'ERROR');
    }
  }
}
````

## File: src/agents/YouTubeAgent.js
````javascript
import fs from 'node:fs';
import { google } from 'googleapis';
import { config } from '../config.js';
import { log } from '../logger.js';

export class YouTubeAgent {
  getAuthClient() {
    const oauth2Client = new google.auth.OAuth2(
      config.youtube.clientId,
      config.youtube.clientSecret,
      config.youtube.redirectUri
    );

    if (!fs.existsSync(config.youtube.tokenPath)) {
      throw new Error('YouTube token yok! Önce "npm run youtube-auth" çalıştır.');
    }

    const tokens = JSON.parse(fs.readFileSync(config.youtube.tokenPath, 'utf8'));
    oauth2Client.setCredentials(tokens);

    oauth2Client.on('tokens', (newTokens) => {
      const merged = { ...tokens, ...newTokens };
      fs.writeFileSync(config.youtube.tokenPath, JSON.stringify(merged, null, 2));
    });

    return oauth2Client;
  }

  async uploadVideo(videoPath, script) {
    const auth = this.getAuthClient();
    const youtube = google.youtube({ version: 'v3', auth });

    const res = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: script.title.slice(0, 100),
          description: script.description,
          tags: script.tags || ['shorts'],
          categoryId: '22',
          defaultLanguage: 'tr'
        },
        status: {
          privacyStatus: config.youtube.privacyStatus,
          selfDeclaredMadeForKids: false
        }
      },
      media: {
        body: fs.createReadStream(videoPath)
      }
    });

    const videoId = res.data.id;
    const url = `https://youtube.com/shorts/${videoId}`;
    log('YouTubeAgent', `Video yüklendi (${config.youtube.privacyStatus}): ${url}`);
    return { videoId, url };
  }
}
````

## File: src/scripts/listModels.js
````javascript
/**
 * Sağlayıcının gerçek model listesini yazar.
 *
 *   npm.cmd run models            # .env'deki LLM_PROVIDER için
 *   npm.cmd run models -- groq    # belirli bir sağlayıcı için
 *
 * Model adları sık değişiyor (Groq'ta `llama-3.3-70b-versatile` kaldırıldı ve
 * 404 döndü). Tahmin etmek yerine listeyi görmek en hızlı yol.
 */

import '../utils/envBootstrap.js';
import { CUSTOM_PRESETS, activeProvider, listProviderModels, pickModel } from '../llm/provider.js';

const provider = (process.argv[2] || activeProvider()).toLowerCase();

if (provider === 'ollama') {
  console.log('Ollama için: ollama list');
  process.exit(0);
}

if (!CUSTOM_PRESETS[provider] && !process.env.LLM_API_URL) {
  console.log(`ℹ️  ${provider} OpenAI uyumlu değil. Desteklenen: ${Object.keys(CUSTOM_PRESETS).join(', ')} + custom`);
  process.exit(1);
}

try {
  const models = await listProviderModels(provider);
  const best = pickModel(models);
  console.log(`\n${provider} — ${models.length} model (${process.env.LLM_API_URL || CUSTOM_PRESETS[provider]})\n`);
  for (const id of models) {
    console.log(`${id === best ? '→' : ' '} ${id}`);
  }
  if (best) {
    console.log(`\nÖnerilen: LLM_MODEL=${best}`);
    console.log('  (ya da LLM_MODEL satırını boş bırakın — kod her çalıştırmada listeyi okuyup seçer)');
  }
} catch (err) {
  console.error(`❌ ${err.message}`);
  console.error('   LLM_API_KEY doğru mu? Anahtarın sonunda boşluk/nokta olmasın.');
  process.exit(1);
}
````

## File: src/utils/envBootstrap.js
````javascript
/**
 * Giriş betiklerinin İLK import'u: `.env`'i diğer modüller `process.env`'i
 * okumadan önce yükler (ve temizler).
 *
 * ESM'de import'lar sırayla değerlendirilir; bu dosya ilk sıradaysa
 * ScriptAgent/provider gibi modüllerin modül-seviyesi sabitleri temiz değerleri
 * görür. Aksi hâlde `GROUNDING_MIN_NUMBER` gibi sabitler .env yüklenmeden
 * hesaplanıyordu.
 */

import { loadEnvFile } from './envLoad.js';

// Sessiz: giriş betikleri (doctor, auto-video) raporu kendileri yazar.
loadEnvFile({ quiet: true });
````

## File: src/utils/envLoad.js
````javascript
/**
 * `.env` dosyasını yükler — ve yüklerken **düzeltir**.
 *
 * Sadece uyarı vermek yetmedi: kullanıcı `.env`e Groq anahtarını sohbetten
 * kopyaladı, sonunda nokta kaldı (`gsk_...0mb6X.`). Dosya "geçerli" göründü,
 * üretim başladı, 401 "Invalid API Key" ile durdu. Artık değer okunurken
 * temizleniyor (bkz. envCheck.js `sanitizeEnvValue`).
 *
 * Sıra önemli: bu modül, `process.env`'i modül yüklenirken okuyan dosyalardan
 * (ScriptAgent'taki GROUNDING_MIN_NUMBER gibi) ÖNCE çalışmalı. Bu yüzden giriş
 * betiklerinin ilk import'u `envBootstrap.js`.
 */

import fs from 'node:fs';
import path from 'node:path';

import { parseEnvContent } from './envCheck.js';

const STORE = Symbol.for('localagent.envReport');

/** Daha önce yüklenen rapor (yoksa null). */
export function getEnvReport() {
  return globalThis[STORE] || null;
}

/**
 * @param {{filePath?: string, quiet?: boolean, force?: boolean, reload?: boolean}} [options]
 *   force  : dosyadaki değer kabukta verilmiş olsa bile yazılır
 *   reload : önbelleği yok sayar (normalde dosya bir kez okunur)
 * @returns {{loaded: boolean, path: string, cleaned: Array, issues: Array,
 *            applied: number, skipped: string[]}}
 */
export function loadEnvFile({ filePath, quiet = false, force = false, reload = false } = {}) {
  const target = filePath || path.resolve(process.cwd(), '.env');

  const previous = getEnvReport();
  if (previous && !force && !reload) return previous;

  let raw;
  try {
    raw = fs.readFileSync(target, 'utf8');
  } catch {
    const missing = { loaded: false, path: target, cleaned: [], issues: [], applied: 0, skipped: [] };
    globalThis[STORE] = missing;
    return missing;
  }

  const { values, cleaned, issues } = parseEnvContent(raw);
  const skipped = [];
  let applied = 0;

  for (const [key, value] of Object.entries(values)) {
    // Kabukta açıkça verilen değer dosyayı yener (dotenv ile aynı davranış).
    if (!force && process.env[key] !== undefined && process.env[key] !== '') {
      skipped.push(key);
      continue;
    }
    process.env[key] = value;
    applied += 1;
  }

  const report = { loaded: true, path: target, cleaned, issues, applied, skipped };
  globalThis[STORE] = report;

  if (!quiet) printEnvReport(report);
  return report;
}

/** Uyarıları tek satırda, değer sızdırmadan yazar. */
export function printEnvReport(report) {
  if (!report?.loaded) return;
  if (!report.cleaned.length) return;
  for (const item of report.cleaned) {
    console.log(`🔧 .env: ${item.key} — ${item.line}. satırda ${item.what} (okurken düzeltildi).`);
  }
  console.log('   Dosyayı da düzeltin ki uyarı kalksın: notepad .env\n');
}
````

## File: src/utils/ffmpeg.js
````javascript
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from '../config.js';

const execFileAsync = promisify(execFile);

let cachedBinaries = null;

async function commandExists(bin) {
  try {
    await execFileAsync(bin, ['-version']);
    return true;
  } catch {
    return false;
  }
}

async function resolvePython() {
  const candidates = [process.env.PYTHON_BIN || config.pythonBin, 'python3', 'python'].filter(Boolean);
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['--version']);
      return bin;
    } catch {
      // sıradaki aday
    }
  }
  return null;
}

/**
 * ffmpeg/ffprobe yollarını bulur.
 * Sıra: FFMPEG_PATH/FFPROBE_PATH -> PATH -> python imageio-ffmpeg paketi.
 * imageio-ffmpeg kuruluysa sistemde ffmpeg olmasa da video üretilebilir.
 */
export async function resolveBinaries() {
  if (cachedBinaries) return cachedBinaries;

  let ffmpeg = null;
  let ffprobe = null;

  const envFfmpeg = process.env.FFMPEG_PATH;
  if (envFfmpeg && (await commandExists(envFfmpeg))) ffmpeg = envFfmpeg;

  if (!ffmpeg && (await commandExists('ffmpeg'))) ffmpeg = 'ffmpeg';
  if (await commandExists('ffprobe')) ffprobe = process.env.FFPROBE_PATH || 'ffprobe';

  if (!ffmpeg) {
    const python = await resolvePython();
    if (python) {
      try {
        const { stdout } = await execFileAsync(python, [
          '-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'
        ]);
        const bin = stdout.trim();
        if (bin && (await commandExists(bin))) ffmpeg = bin;
      } catch {
        // imageio-ffmpeg yok
      }
    }
  }

  if (!ffmpeg) {
    throw new Error(
      'ffmpeg bulunamadı. `pip install imageio-ffmpeg` ile kurun ' +
      'ya da FFMPEG_PATH ortam değişkenini ayarlayın.'
    );
  }

  cachedBinaries = { ffmpeg, ffprobe, python: await resolvePython() };
  return cachedBinaries;
}

/** ffprobe yoksa `ffmpeg -i` çıktısından medya bilgisini çıkarır. */
function parseFfmpegInfo(stderr) {
  const text = String(stderr || '');
  const durationMatch = text.match(/Duration:\s*(\d+):(\d{2}):(\d{2})\.(\d{2})/);
  const duration = durationMatch
    ? +durationMatch[1] * 3600 + +durationMatch[2] * 60 + +durationMatch[3] + +durationMatch[4] / 100
    : 0;

  const streams = [];
  const videoMatch = text.match(/Stream #\d+:\d+.*?Video:.*?(\d{2,5})x(\d{2,5})/);
  if (videoMatch) {
    streams.push({
      codec_type: 'video',
      width: Number(videoMatch[1]),
      height: Number(videoMatch[2]),
      duration: String(duration)
    });
  }
  if (/Stream #\d+:\d+.*?Audio:/.test(text)) {
    streams.push({ codec_type: 'audio', duration: String(duration) });
  }
  return { format: { duration: String(duration) }, streams };
}

/** Medya bilgisini döndürür: {format, streams} (ffprobe JSON şemasına yakın). */
export async function probeMedia(filePath) {
  const { ffprobe, ffmpeg } = await resolveBinaries();

  if (ffprobe) {
    const { stdout } = await execFileAsync(ffprobe, [
      '-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath
    ]);
    return JSON.parse(stdout);
  }

  const { stderr } = await execFileAsync(ffmpeg, ['-i', filePath]).catch((err) => ({
    stderr: err.stderr || ''
  }));
  return parseFfmpegInfo(stderr);
}

export async function getAudioDuration(audioPath) {
  try {
    const info = await probeMedia(audioPath);
    const duration = parseFloat(info?.format?.duration);
    if (Number.isFinite(duration) && duration > 0) return duration;
  } catch {
    // sessizce yut; çağıran taraf yedek davranış uygular
  }
  return 0;
}
````

## File: src/utils/text.js
````javascript
/** Ortak metin yardımcıları (ajanlar arasında tekrar etmesin). */

export function cleanText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .replace(/…{2,}/g, '…')
    .replace(/\.{3,}/g, '…')
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\s+([.,!?…])/g, '$1')
    .trim();
}

export function countWords(text) {
  return text ? String(text).split(/\s+/).filter(Boolean).length : 0;
}

/**
 * Metni cümlelere böler.
 * Türkçe kısaltmalar (vb., vs., Dr., Prof.) cümle sonu sayılmaz.
 */
export function splitSentences(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const protectedText = clean.replace(/\b(vb|vs|Dr|Prof|No|ör)\./gi, (m) => m.replace('.', '\u0001'));
  return protectedText
    .split(/(?<=[.!?…])\s+/)
    .map((sentence) => sentence.replace(/\u0001/g, '.').trim())
    .filter(Boolean);
}

export function normalizeTr(text) {
  return String(text || '').toLocaleLowerCase('tr');
}

export function tokenSet(text) {
  return new Set(
    String(text || '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2)
  );
}

/** İki metnin kelime örtüşmesi (Jaccard). 0-1 arası. */
export function similarity(a, b) {
  const setA = tokenSet(a);
  const setB = tokenSet(b);
  if (!setA.size || !setB.size) return 0;
  let common = 0;
  for (const token of setA) if (setB.has(token)) common += 1;
  return common / new Set([...setA, ...setB]).size;
}
````

## File: src/whiteboard/assets/hand_marker.json
````json
{
  "tip_x": 6,
  "tip_y": 6,
  "width": 848,
  "height": 944
}
````

## File: src/whiteboard/ink.py
````python
"""Keçeli kalem (marker) görünümünü taklit eden çizim yardımcıları.

Vektör çizgileri gerçek marker gibi göstermek için:
  * değişken uç kalınlığı (basınç profili + el titremesi),
  * uç birikmesi (ink blob) ve hafif "çift geçiş" yumuşatma,
  * kâğıt dokusu, lif ve vinyet,
  * yarı saydam, bantlı (üst üste binen) renk dolguları.

Tüm çizimler kapalı çokgen olarak yapılır; bu sayede tek `polygon` çağrısı
ile kalınlığı değişen yumuşak bir çizgi elde edilir.
"""

import math
import random

from PIL import Image, ImageDraw, ImageFilter

PAPER = (252, 251, 249)
PAPER_SHADOW = (226, 226, 224)


# ------------------------------------------------------------------ geometri


def path_length(pts):
    return sum(math.hypot(x2 - x1, y2 - y1) for (x1, y1), (x2, y2) in zip(pts, pts[1:]))


def resample(pts, step):
    """Poliliniyi eşit aralıklı noktalara böler."""
    if len(pts) < 2:
        return list(pts)
    out = [pts[0]]
    acc = 0.0
    prev = pts[0]
    for nxt in pts[1:]:
        seg = math.hypot(nxt[0] - prev[0], nxt[1] - prev[1])
        if seg <= 1e-9:
            prev = nxt
            continue
        pos = step - acc
        while pos <= seg:
            t = pos / seg
            out.append((prev[0] + (nxt[0] - prev[0]) * t, prev[1] + (nxt[1] - prev[1]) * t))
            pos += step
        acc = (acc + seg) % step
        prev = nxt
    if out[-1] != pts[-1]:
        out.append(pts[-1])
    return out


def truncate(pts, progress):
    """Poliliniyi toplam uzunluğun `progress` kadarından keser."""
    if progress >= 1.0:
        return list(pts)
    if progress <= 0.0 or len(pts) < 2:
        return [pts[0]] if pts else []

    total = path_length(pts)
    target = total * progress
    acc = 0.0
    out = [pts[0]]
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        seg = math.hypot(x2 - x1, y2 - y1)
        if acc + seg <= target:
            out.append((x2, y2))
            acc += seg
        else:
            t = (target - acc) / seg if seg else 0.0
            out.append((x1 + (x2 - x1) * t, y1 + (y2 - y1) * t))
            break
    return out


def _normals(pts):
    """Her nokta için birim normal vektörü."""
    n = len(pts)
    normals = []
    for i in range(n):
        if i == 0:
            dx, dy = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
        elif i == n - 1:
            dx, dy = pts[-1][0] - pts[-2][0], pts[-1][1] - pts[-2][1]
        else:
            dx = pts[i + 1][0] - pts[i - 1][0]
            dy = pts[i + 1][1] - pts[i - 1][1]
        length = math.hypot(dx, dy) or 1.0
        normals.append((-dy / length, dx / length))
    return normals


def _pressure(n, base_width, seed=0):
    """Marker basınç profili: uçlarda incelir, ortada dolgun, hafif dalgalı."""
    rnd = random.Random(seed)
    wobble_phase = rnd.uniform(0, math.tau)
    wobble_amp = rnd.uniform(0.04, 0.11)
    widths = []
    for i in range(n):
        t = i / max(1, n - 1)
        if t < 0.12:
            taper = 0.55 + 0.45 * (t / 0.12)
        elif t > 0.88:
            taper = 0.62 + 0.38 * ((1 - t) / 0.12)
        else:
            taper = 1.0
        wobble = 1.0 + wobble_amp * math.sin(wobble_phase + t * math.tau * 1.7)
        widths.append(base_width * taper * wobble)
    return widths


def stroke_polygon(pts, base_width, seed=0, step=None):
    """Kalınlığı değişen çizgiyi kapalı çokgen olarak döndürür."""
    if len(pts) < 2:
        return None
    step = step or max(3.0, base_width * 0.55)
    pts = resample(pts, step)
    if len(pts) < 2:
        return None

    widths = _pressure(len(pts), base_width, seed)
    normals = _normals(pts)

    left = []
    right = []
    for (x, y), (nx, ny), w in zip(pts, normals, widths):
        half = w / 2.0
        left.append((x + nx * half, y + ny * half))
        right.append((x - nx * half, y - ny * half))
    return left + right[::-1]


# ------------------------------------------------------------------ kağıt


def make_paper(w, h, seed=7):
    """Beyaz kâğıt: ince grain, lif dokusu, hafif vinyet ve alt gölge."""
    rnd = random.Random(seed)
    img = Image.new("RGB", (w, h), PAPER)
    draw = ImageDraw.Draw(img)

    # Alt tarafta yumuşak gölge (kâğıdın masaya oturması)
    shade_h = int(h * 0.16)
    for i in range(shade_h):
        y = h - shade_h + i
        k = (i / shade_h) ** 2
        tone = tuple(int(PAPER[c] * (1 - k) + PAPER_SHADOW[c] * k) for c in range(3))
        draw.line([(0, y), (w, y)], fill=tone)

    # Grain (hafif kâğıt kumlanması)
    grain = Image.effect_noise((w, h), 14).convert("L").filter(ImageFilter.GaussianBlur(0.4))
    grain_alpha = grain.point(lambda v: int(max(0, abs(v - 128) - 12) * 0.55))
    img = Image.composite(
        Image.new("RGB", (w, h), (255, 255, 255)), img, grain_alpha
    )

    # Kâğıt lifleri
    fibers = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fibers)
    for _ in range(int(w * h / 52000)):
        x, y = rnd.uniform(0, w), rnd.uniform(0, h)
        length = rnd.uniform(w * 0.01, w * 0.05)
        angle = rnd.uniform(-0.35, 0.35)
        fd.line(
            [(x, y), (x + length * math.cos(angle), y + length * math.sin(angle))],
            fill=(190, 188, 182, rnd.randint(10, 24)),
            width=1,
        )
    img = Image.alpha_composite(img.convert("RGBA"), fibers).convert("RGB")

    # Vinyet (kenarlara doğru çok hafif kararma)
    small = Image.radial_gradient("L").resize((w, h), Image.BILINEAR)
    vignette = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    vignette.putalpha(small.point(lambda v: int(max(0, v - 205) * 0.30)))
    img = Image.alpha_composite(img.convert("RGBA"), vignette).convert("RGB")
    return img


# ------------------------------------------------------------------ dolgular


def make_fill(bbox, polygon, color, seed=0, scale=1.0):
    """Marker ile boyanmış yarı saydam, bantlı dolgu görseli üretir.

    Döndürür: (x, y, RGBA görsel) — görsel kendi bbox'ı kadar.
    """
    x0, y0, x1, y1 = bbox
    bw, bh = max(1, int(x1 - x0)), max(1, int(y1 - y0))
    local = [(px - x0, py - y0) for px, py in polygon]

    # Şeklin maskesi (kenarlarda 2-3 px taşma: marker dışarı taşar)
    mask = Image.new("L", (bw, bh), 0)
    md = ImageDraw.Draw(mask)
    md.polygon(local, fill=255)
    if scale > 0:
        mask = mask.filter(ImageFilter.MaxFilter(5))

    base = Image.new("RGBA", (bw, bh), color + (0,))
    base.putalpha(mask.point(lambda v: int(v * 0.80)))

    # Üst üste binen marker bantları
    bands = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bands)
    rnd = random.Random(seed)
    dark = tuple(max(0, int(c * 0.82)) for c in color)
    spacing = max(9.0, bw / 26.0)
    span = bw + bh
    x = -bh
    while x < span:
        alpha = rnd.randint(16, 34)
        bd.line([(x, 0), (x + bh * 0.55, bh)], fill=dark + (alpha,), width=int(spacing * 0.55))
        x += spacing
    bands.putalpha(Image.composite(bands.getchannel("A"), Image.new("L", (bw, bh), 0), mask))

    fill = Image.alpha_composite(base, bands)

    # Kenarda hafif koyulaşma (mürekkep birikmesi)
    edge = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    ed = ImageDraw.Draw(edge)
    ed.polygon(local, outline=tuple(int(c * 0.88) for c in color) + (70,), width=3)
    fill = Image.alpha_composite(fill, edge)
    # Dar ve uzun şekillerde dolgu yukarıdan aşağı sürülür
    axis = "y" if bh > bw * 1.35 else "x"
    return (int(x0), int(y0), fill, axis)


def draw_fill_reveal(frame, fill_sprite, progress):
    """Dolguyu marker sürüyormuş gibi açar (baskın eksende ilerler)."""
    x, y, sprite = fill_sprite[0], fill_sprite[1], fill_sprite[2]
    axis = fill_sprite[3] if len(fill_sprite) > 3 else "x"
    if progress <= 0:
        return
    if axis == "y":
        cut = int(sprite.height * min(1.0, progress))
        if cut <= 0:
            return
        part = sprite.crop((0, 0, sprite.width, cut))
        frame.alpha_composite(part, (x, y))
        return
    cut = int(sprite.width * min(1.0, progress))
    if cut <= 0:
        return
    part = sprite.crop((0, 0, cut, sprite.height))
    frame.alpha_composite(part, (x, y))


def ink_blob(draw, point, width, color, seed=0):
    """Çizgi başında/ucunda mürekkep birikmesi."""
    rnd = random.Random(seed)
    r = max(1.0, width * rnd.uniform(0.55, 0.75))
    draw.ellipse([point[0] - r, point[1] - r, point[0] + r, point[1] + r], fill=color)


def draw_stroke(layer, pts, color, width, seed=0):
    """Tamamlanmış bir çizgiyi katmana çizer (değişken kalınlık + yumuşatma)."""
    draw = ImageDraw.Draw(layer)
    poly = stroke_polygon(pts, width, seed=seed)
    if not poly:
        return
    # Hafif dışa taşan, düşük alfalı ikinci geçiş: kenarları yumuşatır
    if width >= 4:
        soft = [(x + 0.8, y + 0.9) for x, y in poly]
        draw.polygon(soft, fill=tuple(color) + (90,))
    draw.polygon(poly, fill=tuple(color) + (255,))
    ink_blob(draw, pts[0], width, tuple(color) + (255,), seed=seed)
    if len(pts) > 2:
        ink_blob(draw, pts[-1], width * 0.8, tuple(color) + (255,), seed=seed + 1)


def draw_partial(layer, pts, color, width, progress, seed=0):
    """Çizilmekte olan darbenin görünen kısmını çizer; kalem ucunu döndürür."""
    visible = truncate(pts, progress)
    if len(visible) < 2:
        return visible[0] if visible else None
    draw = ImageDraw.Draw(layer)
    poly = stroke_polygon(visible, width, seed=seed)
    if poly:
        draw.polygon(poly, fill=tuple(color) + (255,))
    ink_blob(draw, visible[0], width, tuple(color) + (255,), seed=seed)
    return visible[-1]
````

## File: src/whiteboard/prepare_hand.py
````python
"""Chroma-key'li el görselini alfa kanallı PNG'ye çevirir.

`assets/hand_marker_raw.png` (düz yeşil zemin) -> `assets/hand_marker.png`

Çıktı: kalem ucu (0,0) noktasına taşınmış, kenarları yumuşatılmış sprite +
`assets/hand_marker.json` (uç noktası bilgisi).

Yeniden üretmek için:
    python src/whiteboard/prepare_hand.py
"""

import json
import os

from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
RAW = os.path.join(ASSETS, "hand_marker_raw.png")
OUT = os.path.join(ASSETS, "hand_marker.png")
META = os.path.join(ASSETS, "hand_marker.json")


def chroma_key(img):
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, _a = px[x, y]
            # Yeşil baskınlığı: zemin ne kadar yeşilse o kadar saydam
            dominance = g - max(r, b)
            if dominance > 60:
                px[x, y] = (r, g, b, 0)
            elif dominance > 18:
                alpha = int(255 * (1 - (dominance - 18) / 42))
                # Yeşil taşmasını bastır
                g2 = int(g - dominance * 0.85)
                px[x, y] = (r, max(0, g2), b, alpha)
    return img


def trim_to_tip(img):
    """Şeffaf kenarları kırpar, kalem ucunu sol-üste taşır."""
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    px = img.load()
    w, h = img.size
    tip = None
    best = None
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 200:
                score = x + y
                if best is None or score < best:
                    best, tip = score, (x, y)
    if tip is None:
        raise SystemExit("El sprite'ında opak piksel bulunamadı.")

    pad = 6
    canvas = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(img, (pad - tip[0], pad - tip[1]))
    return canvas, (pad, pad)


def main():
    if not os.path.exists(RAW):
        raise SystemExit(f"Ham görsel yok: {RAW}")
    keyed = chroma_key(Image.open(RAW))
    # Kenarları 1px yumuşat
    alpha = keyed.getchannel("A").filter(ImageFilter.GaussianBlur(0.6))
    keyed.putalpha(alpha)

    sprite, (tx, ty) = trim_to_tip(keyed)
    # Shorts için makul boyut (kalem ucu 1080px tuvalde ~6px pay)
    sprite.save(OUT)
    with open(META, "w", encoding="utf-8") as f:
        json.dump({"tip_x": tx, "tip_y": ty, "width": sprite.width, "height": sprite.height},
                  f, indent=2)
    print(f"OK {OUT} {sprite.size} tip=({tx},{ty})")


if __name__ == "__main__":
    main()
````

## File: src/whiteboard/tts_timing.py
````python
"""edge-tts ile seslendirme + kelime zaman damgaları + altyazı üretimi.

Kullanım:
    python tts_timing.py --text-file metin.txt --voice tr-TR-AhmetNeural \
        --rate +20% --media ses.mp3 --words kelimeler.json --srt altyazi.srt

Neden ayrı bir betik: edge-tts'in CLI'sı altyazıyı kendi böldüğü için
zamanlama cümle sınırlarına denk gelmiyor. Kütüphaneyi doğrudan kullanınca
her kelimenin başlangıç/bitiş zamanı (100 ns biriminde) elimize geçiyor;
altyazı ve sahne geçişleri bu gerçek zamanlara göre kuruluyor.
"""

import argparse
import asyncio
import json
import sys

WORD_BOUNDARY_PER_SECOND = 10_000_000  # edge-tts 100 ns biriminde verir

# Altyazı kuralları: en fazla 7 kelime, ~42 karakter, cümle sonunda biter
MAX_WORDS_PER_CUE = 7
MAX_CHARS_PER_CUE = 44
MAX_GAP_SECONDS = 0.65
SENTENCE_END = ".!?…"


def _fmt_timestamp(seconds: float) -> str:
    if seconds < 0:
        seconds = 0.0
    total_ms = int(round(seconds * 1000))
    hours, rem = divmod(total_ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def build_cues(words, max_words=MAX_WORDS_PER_CUE):
    """Kelime zamanlarından cümle sınırlarına saygılı altyazı parçaları üretir.

    Kurallar: cümle sonunda kes, en fazla `max_words` kelime, satır ~44 karakter.
    Tek kelimelik kırıntı oluşmasın diye satır sonu kelimesi taşırılabilir.
    """
    cues = []
    current = []

    def flush():
        nonlocal current
        if not current:
            return
        cues.append({
            "text": " ".join(word["text"] for word in current).strip(),
            "start": current[0]["start"],
            "end": current[-1]["end"],
        })
        current = []

    for word in words:
        text = word.get("text", "").strip()
        if not text:
            continue

        if current:
            text_so_far = " ".join(item["text"] for item in current)
            projected = len(text_so_far) + 1 + len(text)
            gap = word["start"] - current[-1]["end"]
            sentence_done = current[-1]["text"][-1:] in tuple(SENTENCE_END)
            word_ends_sentence = text[-1:] in tuple(SENTENCE_END)
            too_many = len(current) >= max_words
            too_long = projected > MAX_CHARS_PER_CUE and len(current) >= 3
            pause = gap > MAX_GAP_SECONDS

            # Satır sonu kelimesi cümleyi bitiriyorsa taşırmayı kabul et
            if sentence_done or too_many or pause or (too_long and not word_ends_sentence):
                flush()

        current.append({"text": text, "start": float(word["start"]), "end": float(word["end"])})

        if text[-1:] in tuple(SENTENCE_END):
            flush()

    flush()

    # Tek kelimelik kırıntıları önceki parçaya ekle (çok uzamıyorsa)
    merged = []
    for cue in cues:
        if (
            merged
            and len(cue["text"].split()) <= 2
            and len(merged[-1]["text"].split()) + len(cue["text"].split()) <= max_words + 1
        ):
            merged[-1]["text"] = f"{merged[-1]['text']} {cue['text']}".strip()
            merged[-1]["end"] = cue["end"]
        else:
            merged.append(cue)
    return merged


def cues_to_srt(cues):
    blocks = []
    for index, cue in enumerate(cues, start=1):
        blocks.append(
            f"{index}\n{_fmt_timestamp(cue['start'])} --> {_fmt_timestamp(cue['end'])}\n{cue['text']}"
        )
    return "\n\n".join(blocks) + "\n"


async def synthesize(text, voice, rate, media_path, words_path, srt_path):
    import edge_tts  # gecikmeli import: kurulu değilse üst katman yedeğe düşer

    communicate = edge_tts.Communicate(text, voice, rate=rate)
    words = []

    with open(media_path, "wb") as audio:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / WORD_BOUNDARY_PER_SECOND
                end = (chunk["offset"] + chunk["duration"]) / WORD_BOUNDARY_PER_SECOND
                words.append({"text": chunk["text"], "start": start, "end": end})

    if not words:
        raise RuntimeError("edge-tts kelime zamanı döndürmedi")

    cues = build_cues(words)
    with open(words_path, "w", encoding="utf-8") as handle:
        json.dump({"words": words, "cues": cues}, handle, ensure_ascii=False, indent=1)
    with open(srt_path, "w", encoding="utf-8") as handle:
        handle.write(cues_to_srt(cues))

    return {
        "words": len(words),
        "cues": len(cues),
        "duration": words[-1]["end"] if words else 0.0,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--text-file", required=True)
    parser.add_argument("--voice", default="tr-TR-AhmetNeural")
    parser.add_argument("--rate", default="+20%")
    parser.add_argument("--media", required=True)
    parser.add_argument("--words", required=True)
    parser.add_argument("--srt", required=True)
    args = parser.parse_args()

    with open(args.text_file, encoding="utf-8") as handle:
        text = " ".join(handle.read().split())

    if not text:
        raise SystemExit("metin boş")

    info = asyncio.run(
        synthesize(text, args.voice, args.rate, args.media, args.words, args.srt)
    )
    print(json.dumps({"ok": True, **info}, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001 - üst katman hatayı yedeğe çevirir
        print(json.dumps({"ok": False, "error": str(exc)[:300]}, ensure_ascii=False))
        sys.exit(1)
````

## File: src/logger.js
````javascript
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.paths.logFile), { recursive: true });

export function log(agent, message, level = 'INFO') {
  const line = `[${new Date().toISOString()}] [${level}] [${agent}] ${message}`;
  console.log(line);
  fs.appendFileSync(config.paths.logFile, line + '\n', 'utf8');
}
````

## File: test/envCheck.test.js
````javascript
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { summarizeIssues, validateEnvFile } from '../src/utils/envCheck.js';

async function writeEnv(content) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'envcheck-'));
  const file = path.join(dir, '.env');
  await fs.writeFile(file, content, 'utf8');
  return file;
}

test('GROUNDING_MIN_NUMBER=10cls sayı değil diye hata verir', async () => {
  const file = await writeEnv('GROUNDING_MIN_NUMBER=10cls\n');
  const { issues, values } = await validateEnvFile(file);
  assert.equal(values.GROUNDING_MIN_NUMBER, '10cls');
  const error = issues.find((item) => item.key === 'GROUNDING_MIN_NUMBER');
  assert.ok(error, 'sorun bildirilmeli');
  assert.equal(error.level, 'error');
  assert.match(error.message, /sayı değil/);
});

test('aynı anahtar iki kez yazılırsa hata verir ve son değeri tutar', async () => {
  const file = await writeEnv('LLM_PROVIDER=gemini\nGEMINI_MODEL=\nLLM_PROVIDER=groq\n');
  const { issues, values } = await validateEnvFile(file);
  assert.equal(values.LLM_PROVIDER, 'groq');
  const dup = issues.find((item) => item.key === 'LLM_PROVIDER');
  assert.ok(dup);
  assert.equal(dup.level, 'error');
  assert.match(dup.message, /birden fazla/);
  assert.match(dup.message, /1\. ve 3\. satır/);
});

test('değerin sonundaki boşluk ve nokta temizlenir, uyarı verilir', async () => {
  const file = await writeEnv('LLM_API_KEY=gsk_c39YABCdef.   \nLLM_MODEL=llama-3.3-70b-versatile \n');
  const { issues, values } = await validateEnvFile(file);
  assert.equal(values.LLM_API_KEY, 'gsk_c39YABCdef');
  assert.equal(values.LLM_MODEL, 'llama-3.3-70b-versatile');
  const trail = issues.find((item) => item.key === 'LLM_API_KEY');
  assert.ok(trail);
  assert.equal(trail.level, 'warn');
});

test('tanınmayan sağlayıcı adı hata verir', async () => {
  const file = await writeEnv('LLM_PROVIDER=gemini-pro\n');
  const { issues } = await validateEnvFile(file);
  const error = issues.find((item) => item.key === 'LLM_PROVIDER');
  assert.ok(error);
  assert.equal(error.level, 'error');
  assert.match(error.message, /tanınmıyor/);
});

test('groq gibi ücretsiz sağlayıcılar geçerli sayılır', async () => {
  const file = await writeEnv('LLM_PROVIDER=groq\nVISION_PROVIDER=groq\nGROUNDING_MIN_NUMBER=10\n');
  const { issues } = await validateEnvFile(file);
  assert.deepEqual(issues, []);
  assert.equal(summarizeIssues(issues), '0 sorun (0 hata, 0 uyarı)');
});

test('yorumlar ve boş satırlar sorun sayılmaz', async () => {
  const file = await writeEnv('# başlık\n\nIMAGE_REQUEST_DELAY_MS=8000\n   \n');
  const { issues } = await validateEnvFile(file);
  assert.deepEqual(issues, []);
});

test('aralık dışı sayı uyarı verir', async () => {
  const file = await writeEnv('RESEARCH_FACT_OVERLAP=4\n');
  const { issues } = await validateEnvFile(file);
  const warn = issues.find((item) => item.key === 'RESEARCH_FACT_OVERLAP');
  assert.ok(warn);
  assert.equal(warn.level, 'warn');
  assert.equal(summarizeIssues(issues), '1 sorun (0 hata, 1 uyarı)');
});
````

## File: test/envLoad.test.js
````javascript
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { parseEnvContent, sanitizeEnvValue } from '../src/utils/envCheck.js';
import { loadEnvFile } from '../src/utils/envLoad.js';

async function writeEnv(content) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'envload-'));
  const file = path.join(dir, '.env');
  await fs.writeFile(file, content, 'utf8');
  return file;
}

test('anahtarın sonundaki nokta temizlenir (Groq 401 vakası)', () => {
  const { value, cleaned } = sanitizeEnvValue('LLM_API_KEY', 'gsk_c39YABC0mb6X.  ');
  assert.equal(value, 'gsk_c39YABC0mb6X');
  assert.match(cleaned, /temizlendi/);
});

test('serbest metin alanlarında nokta korunur', () => {
  const { value, cleaned } = sanitizeEnvValue('IMAGE_STYLE_PROMPT', 'siyah marker çizgi.');
  assert.equal(value, 'siyah marker çizgi.');
  assert.equal(cleaned, null);
});

test('tırnaklar ve satır sonu yorumu temizlenir', () => {
  assert.equal(sanitizeEnvValue('OLLAMA_MODEL', '"qwen2.5:7b"').value, 'qwen2.5:7b');
  assert.equal(sanitizeEnvValue('LLM_PROVIDER', 'groq   # ücretsiz').value, 'groq');
});

test('parseEnvContent temizlenen satırları ve satır numarasını bildirir', () => {
  const { values, cleaned, issues } = parseEnvContent('A=1\nLLM_API_KEY=gsk_abc123.\n');
  assert.equal(values.LLM_API_KEY, 'gsk_abc123');
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].line, 2);
  assert.ok(issues.some((item) => item.level === 'warn' && item.key === 'LLM_API_KEY'));
});

test('loadEnvFile değerleri düzeltip process.env yazar', async () => {
  const file = await writeEnv('LLM_MODEL=llama-3.3-70b-versatile.   \nGROUNDING_MIN_NUMBER=10\n');
  delete process.env.LLM_MODEL;
  delete process.env.GROUNDING_MIN_NUMBER;
  const report = loadEnvFile({ filePath: file, quiet: true, force: true });
  assert.equal(report.loaded, true);
  assert.equal(process.env.LLM_MODEL, 'llama-3.3-70b-versatile');
  assert.equal(process.env.GROUNDING_MIN_NUMBER, '10');
  assert.ok(report.cleaned.some((item) => item.key === 'LLM_MODEL'));
});

test('loadEnvFile kabukta verilmiş değeri ezmez', async () => {
  const file = await writeEnv('LLM_PROVIDER=groq\n');
  process.env.LLM_PROVIDER = 'ollama';
  const report = loadEnvFile({ filePath: file, quiet: true, reload: true });
  assert.equal(process.env.LLM_PROVIDER, 'ollama');
  assert.ok(report.skipped.includes('LLM_PROVIDER'));
});

test('dosya yoksa sessizce devam eder', () => {
  const report = loadEnvFile({ filePath: path.join(os.tmpdir(), 'yok-boyle-dosya.env'), quiet: true, reload: true });
  assert.equal(report.loaded, false);
});
````

## File: test/research.test.js
````javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSearchQuery,
  pickBestArticle,
  relevanceScore,
  stemTr,
  topicKeywords
} from '../src/agents/ResearchAgent.js';

// Gerçek olay: "Buzun sırrı ne?" konusu Wikipedia'da "Mehmed Selim Sırrı Paşa"
// maddesine gidiyordu; senaryo bambaşka bir konuda yazılıyordu.
test('soru kelimeleri arama sorgusundan temizlenir', () => {
  assert.equal(buildSearchQuery('Buzun sırrı ne?'), 'buz');
  assert.deepEqual(topicKeywords('Buzun sırrı ne?'), ['buz']);
  assert.ok(buildSearchQuery('Mısır piramitleri nasıl yapıldı?').startsWith('mısır'));
});

test('Türkçe çekim ekleri gövdeye indirilir', () => {
  assert.equal(stemTr('buzun'), 'buz');
  assert.equal(stemTr('suyun'), 'su');
  assert.equal(stemTr('kediler'), 'kedi');
  assert.equal(stemTr('ağırdır'), 'ağır');
});

test('konuyla ilgisiz madde seçilmez (kelime tesadüfü)', () => {
  const wrong = [{ title: 'Mehmed Selim Sırrı Paşa', snippet: 'Sırrı Paşa Osmanlı devlet adamıdır.' }];
  assert.equal(pickBestArticle('Buzun sırrı ne?', wrong), null);
});

test('doğru madde seçilir', () => {
  const candidates = [
    { title: 'Buzul', snippet: 'Buzullar binlerce yılda oluşur.' },
    { title: 'Buz', snippet: 'Su 0 derecenin altında donarak buzu oluşturur.' }
  ];
  assert.equal(pickBestArticle('Buzun sırrı ne?', candidates)?.title, 'Buz');
  assert.equal(
    pickBestArticle('Bal neden bozulmaz?', [{ title: 'Balık', snippet: 'Suda yaşayan hayvan.' }]),
    null,
    'bal ≠ balık'
  );
  assert.equal(
    pickBestArticle('Bal neden bozulmaz?', [{ title: 'Bal', snippet: 'Arıların ürettiği tatlı madde.' }])?.title,
    'Bal'
  );
});

test('alaka puanı 0-1 arasında ve örtüşmeyle artar', () => {
  const relevant = relevanceScore('Buzun sırrı ne?', 'Su donduğunda buz oluşur.');
  const irrelevant = relevanceScore('Buzun sırrı ne?', 'Osmanlı devlet adamı paşa.');
  assert.ok(relevant > irrelevant);
  assert.ok(relevant <= 1 && irrelevant >= 0);
});
````

## File: test/scriptSplit.test.js
````javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  canonicalNumber,
  checkGrounding,
  checkSentence,
  sanitizeScenes,
  splitLongSentence
} from '../src/agents/ScriptAgent.js';

// qwen2.5:7b 17-38 kelimelik cümleler yazıyor; eskiden hepsi "çok uzun" diye
// atılıyordu ve senaryo 20 dakika sonra hata veriyordu.
test('uzun cümle atılmaz, anlamlı sınırlardan bölünür', () => {
  const long = 'Buz su molekülleri donduğunda altıgen kristal bir yapı oluşur ve bu yapı sayesinde '
    + 'buz suyun üzerinde yüzer, çünkü yoğunluğu sıvı sudan azdır.';
  assert.ok(long.split(/\s+/).length > 16);

  const pieces = splitLongSentence(long);
  assert.ok(pieces.length >= 2, 'en az iki parça');
  for (const piece of pieces) {
    const verdict = checkSentence(piece);
    assert.ok(verdict.ok, `parça geçerli olmalı: ${piece} (${verdict.reason})`);
    assert.ok(piece.split(/\s+/).length <= 16);
  }
  // bağlaç/virgül korunur: kelimeler bitişik yazılmaz
  assert.ok(pieces.every((piece) => !/\w,\s*$/.test(piece)));
});

test('kısa cümle atılmaz, öncekine eklenir', () => {
  const kept = sanitizeScenes([
    { narration: 'Buz suyun üzerinde yüzer.' },
    { narration: 'Çok soğuk.' }
  ]);
  assert.equal(kept.length, 1);
  assert.match(kept[0].narration, /, çok soğuk\.$/);
});

test('sayı biçimleri aynı sayıya indirgenir', () => {
  assert.equal(canonicalNumber('3.000'), '3000');
  assert.equal(canonicalNumber('3 000'), '3000');
  assert.equal(canonicalNumber('3000'), '3000');
  assert.equal(canonicalNumber('2,5'), '2.5');
});

test('küçük sayılar serbest, büyük sayılar kaynağa bağlı', () => {
  const facts = ['Mısır da 3000 yıllık bal küpleri bulundu.'];

  // 0-9 arası sayılar serbest; 10+ kaynakta olmalı (varsayılan GROUNDING_MIN_NUMBER=10)
  assert.equal(checkGrounding([{ narration: 'Bal 0 derecenin altında donmaz.' }], facts).problems.length, 0);
  const seventeen = checkGrounding([{ narration: 'Balın içinde yüzde 17 su vardır.' }], facts);
  assert.ok(seventeen.problems.length || seventeen.warnings.length, '17 kaynakta yok');

  // 3000 kaynakta var, "3.000" yazımı da eşleşir
  assert.equal(checkGrounding([{ narration: 'Bal 3.000 yıl sonra bile yenilebilir.' }], facts).problems.length, 0);

  // kaynakta olmayan yıl yakalanır
  const bad = checkGrounding([
    { narration: 'Mısır da 3000 yıllık bal bulundu.' },
    { narration: 'Bal 1851 yılında keşfedildi.' }
  ], facts);
  assert.ok(bad.problems.length || bad.warnings.length, '1851 kaynakta yok');
});
````

## File: test/trend.test.js
````javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { TrendAgent } from '../src/agents/TrendAgent.js';

const trend = new TrendAgent();

test('somut ve soru biçimli başlık yüksek puan alır', () => {
  assert.ok(trend.scoreTopic('Bal neden bozulmaz?') >= 6);
  assert.ok(trend.scoreTopic("Mısır'da 3000 yıllık bal bulundu") >= 6);
});

test('soyut / magazin başlık reddedilir', () => {
  assert.ok(trend.scoreTopic('Sakızlı balıkların gizemli hayatı') < 2);
  assert.ok(trend.scoreTopic('Ünlü yıldızın skandal aşk iddiası') < 2);
});

test('çok uzun başlık ceza alır', () => {
  const long = 'Bu başlık gerçekten çok uzun ve tek bir konuya odaklanmıyor çünkü her şeyi anlatmaya çalışıyor '
    + 've sonunda hiçbir şey anlatmıyor';
  assert.ok(trend.scoreTopic(long) < trend.scoreTopic('Buz neden kaygandır?'));
});

test('boş başlık en düşük puanı alır', () => {
  assert.ok(trend.scoreTopic('') <= -4);
});
````

## File: test/validation.test.js
````javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  findAbstractWords,
  checkGrounding,
  validateScript,
  dedupeScenes,
  sanitizeScenes,
  checkSentence,
  deriveLabel,
  normalizeScenes
} from '../src/agents/ScriptAgent.js';
import { buildTimelineFromWords, splitSentences } from '../src/agents/WhiteboardVideoAgent.js';
import { cleanText, similarity } from '../src/utils/text.js';

const sentence = 'Mısır mezarlarında 3000 yıllık bal küpleri bulundu.';
const facts = [sentence];

function scenes(count = 12, text = sentence, objects = ['bal küpü', 'mezar']) {
  return Array.from({ length: count }, (_, i) => ({
    narration: text.replace('3000', String(3000 + i)),
    visualObjects: objects
  }));
}

test('soyut kelimeler çekim ekleriyle de yakalanır', () => {
  assert.deepEqual(findAbstractWords('Bu gizemli bir hikaye'), ['gizemli']);
  assert.deepEqual(findAbstractWords('ilginçti ve şaşırtıcıydı'), ['ilginçti', 'şaşırtıcıydı']);
  assert.deepEqual(findAbstractWords('bal hızla bozulur'), []);
});

test('validateScript soyut kelimeyi hata sayar', () => {
  const list = scenes(12);
  list[3] = { narration: 'Bu gerçekten gizemli bir kavanoz hikayesi.', visualObjects: ['kavanoz'] };
  const result = validateScript(list, { facts });
  assert.equal(result.ok, false);
  assert.match(result.problems.join(' '), /soyut kelime/);
});

test('validateScript kaynakta olmayan sayıyı yakalar', () => {
  const list = Array.from({ length: 12 }, () => ({
    narration: 'Mısır mezarlarında 5000 yıllık bal küpleri bulundu.',
    visualObjects: ['bal küpü', 'mezar']
  }));
  // tekrar hatası da çıkar; kaynak kontrolüne bakıyoruz
  const result = validateScript(list, { facts });
  assert.match(result.problems.join(' '), /kaynakta olmayan sayı/);
});

test('checkGrounding kaynak yoksa sessiz kalır', () => {
  const result = checkGrounding(scenes(3), []);
  assert.deepEqual(result.problems, []);
});

test('çizilebilir nesne eksikse uyarı verilir, hata değil', () => {
  const list = scenes(12).map((scene) => ({ ...scene, visualObjects: [] }));
  const result = validateScript(list, { facts });
  assert.equal(result.ok, result.problems.length === 0);
  assert.match(result.warnings.join(' '), /çizilebilir nesne yok/);
});

test('aynı cümle tekrarı senaryoyu bozar', () => {
  const list = Array.from({ length: 12 }, () => ({ narration: sentence, visualObjects: ['bal'] }));
  const result = validateScript(list, { facts });
  assert.equal(result.ok, false);
  assert.match(result.problems.join(' '), /tekrar/);
});

test('checkSentence etiketi ve yarım cümleyi reddeder', () => {
  assert.equal(checkSentence('Kanca cümlesi: bal bozulmaz.').ok, false);
  assert.equal(checkSentence('Bal hava almadığı için bozulmaz ve').ok, false);
  assert.equal(checkSentence(sentence).ok, true);
});

test('normalizeScenes visual_objects ve image_prompt alanlarını okur', () => {
  const [scene] = normalizeScenes({
    scenes: [{
      narration: sentence,
      visual_objects: ['bal küpü', 'mezar'],
      image_prompt: 'mezarda duran bal küpü',
      title: '3000 YIL'
    }]
  });
  assert.deepEqual(scene.visualObjects, ['bal küpü', 'mezar']);
  assert.equal(scene.imagePrompt, 'mezarda duran bal küpü');
  assert.equal(scene.titleHint, '3000 YIL');
});

test('dedupeScenes kelime örtüşmesine göre eler', () => {
  const list = [
    { narration: 'Bal hava almadığı için binlerce yıl bozulmadan kaldı.' },
    { narration: 'Bal hava almadığı için binlerce yıl bozulmadan kalır.' },
    { narration: 'Arılar petek gözlerine bal doldurur.' }
  ];
  assert.equal(dedupeScenes(list).length, 2);
});

test('sanitizeScenes bozuk cümleleri atar', () => {
  const kept = sanitizeScenes([
    { narration: '3): kanca cümlesi burada duruyor.' },
    { narration: sentence }
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].narration, sentence);
});

test('buildTimelineFromWords kelime zamanlarından sahne süresi çıkarır', () => {
  const words = 'Bal hava almadığı için bozulmaz.'.split(' ').map((word, i) => ({
    word,
    start: i * 0.4,
    end: i * 0.4 + 0.35
  }));
  const timeline = buildTimelineFromWords([words.map((w) => w.word).join(' ')], words, 2.4);
  assert.equal(timeline.length, 1);
  assert.ok(timeline[0].duration > 0);
});

test('splitSentences kısaltmaları bölmez', () => {
  assert.equal(splitSentences('Bal, süt vb. gıdalar bozulur.').length, 1);
});

test('deriveLabel sayıyı ve konu kelimesini etiket yapar', () => {
  assert.equal(deriveLabel(sentence, 'bal'), '3000 YIL');
  assert.equal(deriveLabel('Kavanoz taştan yapılmıştı.', 'kavanoz'), 'KAVANOZ');
});

test('cleanText ve similarity temel davranış', () => {
  assert.equal(cleanText('  çok   fazla   boşluk  '), 'çok fazla boşluk');
  assert.equal(similarity('bal küpü mezar', 'bal küpü mezar'), 1);
  assert.equal(similarity('bal küpü', 'roket uzay'), 0);
});
````

## File: requirements.txt
````
# Python tarafı bağımlılıkları (beyaz tahta çizimi, ses, kapak)
# Kurulum:  python -m pip install -r requirements.txt
# (Windows'ta "normal site-packages is not writeable" uyarısı zararsızdır,
#  pip otomatik olarak kullanıcı klasörüne kurar.)

# Kare çizimi, altyazı, kapak (zorunlu)
Pillow>=10.0.0

# ffmpeg ikilisi PATH'te yoksa indirir (zorunlu değil, kolaylık)
imageio-ffmpeg>=0.4.9

# Türkçe seslendirme (zorunlu: ses olmadan video sessiz kalır)
edge-tts>=6.1.9
````

## File: data/history.json
````json
{
  "usedTopics": [
    "Buzun sırrı ne?",
    "Atalarımızdan Farklı Vücut Sıcaklığımız Neden?",
    "Vücut Sıcaklığımız Neden Küçük?",
    "Nükleer Ayakta Telsizlerin Şimdilik Yükseltme Nedenleri",
    "Rusya'nın veriye göre Ukrayna'daki kayıplar",
    "Rusya'nın Ukrayna'daki veriye göre kayıplar",
    "Dünyanın en derin çukuru nerede?"
  ],
  "videos": [],
  "usedCategories": [
    "bilim-teknoloji",
    "gizem"
  ]
}
````

## File: src/llm/gemini.js
````javascript
/**
 * Gemini (Google AI Studio) istemcisi.
 *
 * Bu dosyanın işi tek bir şey: Gemini çağrılarını **öngörülebilir** yapmak.
 * Önceki sürümde yaşanan üç sorun burada çözülüyor:
 *
 *  1. Model adı emekliye ayrılınca (404 "use models/X") kod ölüyordu.
 *     Artık API'nin önerdiği ad otomatik alınır, hiç yoksa model listesinden
 *     "en yeni flash" seçilir. .env'i düzenlemek gerekmez.
 *  2. Bağlantı hatasında istek sonsuza kadar asılı kalıyordu (TimeoutError).
 *     Artık her denemede `GEMINI_TIMEOUT_MS` kadar beklenir, 429/5xx/ağ
 *     hatasında üstel bekleme ile tekrar denenir.
 *  3. `fetch failed` gerçek nedeni saklıyordu. Artık ECONNRESET/ENOTFOUND
 *     gibi kod ve IPv4/IPv6 bilgisi hata mesajına yazılır.
 */

import dns from 'node:dns';

// Windows'ta IPv6 çözümlemesi Google'a bağlanırken sık sık asılı kalıyor.
try {
  dns.setDefaultResultOrder(process.env.LLM_DNS_ORDER || 'ipv4first');
} catch {
  // Eski Node sürümlerinde yok; zararsız
}

const HOST = 'https://generativelanguage.googleapis.com';
const MIN_OUTPUT_TOKENS = 8192;   // düşünme (thinking) token'ları da bu limite sayılır
const MAX_OUTPUT_TOKENS = 32768;

/** Tekrar denemeler arasındaki bekleme (testlerde kısaltılabilir). */
function backoffMs(attempt) {
  const base = Number(process.env.LLM_RETRY_BASE_MS || 2000);
  return Math.min(Number(process.env.LLM_RETRY_MAX_MS || 30_000), base * 2 ** attempt);
}

let cachedModel = null;

export function geminiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
}

export function isGeminiConfigured() {
  return Boolean(geminiKey());
}

/** .env'de GEMINI_MODEL boşsa çözülen adı döndürür (varsa). */
export function currentGeminiModel() {
  return process.env.GEMINI_MODEL || cachedModel || '';
}

export function setGeminiModel(model) {
  if (model) cachedModel = model;
}

/** 404 gövdesinden "use models/X" önerisini çıkarır. */
export function suggestedModelFromError(text) {
  const body = String(text || '');
  const patterns = [
    /use models\/([\w.\-]+)/i,
    /models\/([\w.\-]+) is no longer available/i,
    /model:?\s*models\/([\w.\-]+)/i
  ];
  for (const pattern of patterns) {
    const match = body.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/**
 * Kullanılabilir modeller listesinden en uygun sohbet modelini seçer.
 * Tercih: flash-lite > flash > diğer > pro; sürüm numarası büyük olan önce.
 */
export function pickModelName(models) {
  const usable = (models || [])
    .map((item) => String(item?.name || '').replace(/^models\//, ''))
    .filter(Boolean)
    // AI Studio's model list can include internal/preview endpoints (for example
    // antigravity-preview) that do not accept the public Gemini API request body.
    // They often have a higher date/version number and would otherwise win below.
    .filter((name) => !/embedding|aqa|imagen|veo|tts|image|antigravity|preview|experimental|^gemma/i.test(name));
  if (!usable.length) return null;

  const version = (name) => {
    const match = name.match(/(\d+)(?:[.\-](\d+))?/);
    return match ? Number(match[1]) * 100 + Number(match[2] || 0) : 0;
  };
  const rank = (name) => {
    if (/flash-lite/i.test(name)) return 3;
    if (/flash/i.test(name)) return 2;
    if (/pro/i.test(name)) return 1;
    return 0;
  };
  return usable.sort((a, b) => (version(b) - version(a)) || (rank(b) - rank(a)))[0];
}

async function geminiFetch(url, options = {}, timeoutMs = null) {
  const timeout = timeoutMs || Number(process.env.GEMINI_TIMEOUT_MS || 45_000);
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  } catch (err) {
    const cause = err?.cause?.code || err?.cause?.message || err?.message || err?.name;
    const hint = /Timeout|abort/i.test(String(cause))
      ? ` (${timeout / 1000} sn içinde yanıt yok — internet/VPN/güvenlik duvarı; GEMINI_TIMEOUT_MS ile süre değişir)`
      : '';
    const error = new Error(`Gemini bağlantı hatası: ${cause}${hint}`);
    error.connection = true;
    throw error;
  }
}

/**
 * Model adını çözer: env → 404 önerisi (cache) → canlı model listesi.
 * @returns {Promise<string>}
 */
export async function resolveGeminiModel() {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL;
  if (cachedModel) return cachedModel;

  const key = geminiKey();
  if (!key) throw new Error('GEMINI_API_KEY tanımlı değil');

  const res = await geminiFetch(`${HOST}/v1beta/models?pageSize=200`, {
    headers: { 'x-goog-api-key': key }
  });
  if (!res.ok) {
    throw new Error(`Gemini model listesi alınamadı (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
  const data = await res.json();
  const chosen = pickModelName(data.models || []);
  if (!chosen) throw new Error('Gemini hesabında kullanılabilir sohbet modeli bulunamadı');
  cachedModel = chosen;
  return chosen;
}

/**
 * generateContent çağrısı. 429/5xx/ağ hatasında üstel bekleme ile tekrar dener,
 * 404'te API'nin önerdiği model adına geçip bir kez daha dener.
 */
export async function geminiGenerate({ model, body, timeoutMs, retries = null, label = 'gemini' } = {}) {
  const key = geminiKey();
  if (!key) throw new Error('GEMINI_API_KEY tanımlı değil');

  const maxAttempts = retries ?? Number(process.env.LLM_RETRIES || 2);
  let activeModel = model || (await resolveGeminiModel());
  let lastError = null;
  let modelSwitched = false;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const res = await geminiFetch(
      `${HOST}/v1beta/models/${activeModel}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body)
      },
      timeoutMs
    ).catch((err) => {
      lastError = err;
      return null;
    });

    if (!res) {
      // Ağ hatası: bekle ve tekrar dene
      const wait = backoffMs(attempt);
      console.warn(`[llm] ${label}: ${lastError.message}; ${Math.round(wait / 1000)} sn sonra tekrar (${attempt + 1}/${maxAttempts}).`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }

    if (res.status === 404) {
      const text = await res.text();
      const suggestion = suggestedModelFromError(text);
      if (suggestion && !modelSwitched) {
        console.warn(`[llm] ${activeModel} artık yok; API'nin önerdiği model kullanılacak: ${suggestion}`);
        activeModel = suggestion;
        setGeminiModel(suggestion);
        modelSwitched = true;
        attempt -= 1;   // model değişimi deneme hakkı yemesin
        continue;
      }
      throw new Error(
        `Gemini modeli bulunamadı (${activeModel}). GEMINI_MODEL=${activeModel} geçerli mi? ` +
        `Hata: ${text.slice(0, 200)}`
      );
    }

    if (!res.ok) {
      const text = (await res.text()).slice(0, 300);
      lastError = new Error(`Gemini API hatası (${res.status}): ${text}`);
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable) throw lastError;
      const retryAfter = Number(res.headers?.get?.('retry-after') || 0) * 1000;
      const wait = retryAfter || backoffMs(attempt);
      console.warn(`[llm] ${label}: ${res.status}; ${Math.round(wait / 1000)} sn sonra tekrar (${attempt + 1}/${maxAttempts}).`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const finish = candidate?.finishReason;
    const content = (candidate?.content?.parts || [])
      .map((part) => part.text || '')
      .join('')
      .trim();

    if (finish && finish !== 'STOP') {
      console.warn(`[llm] ${label}: finishReason=${finish}`);
    }
    if (!content) {
      lastError = new Error(`Gemini boş yanıt döndürdü (finishReason=${finish || 'yok'})`);
      continue;
    }

    return { content, finishReason: finish, model: activeModel, raw: data };
  }

  throw lastError || new Error('Gemini çağrısı başarısız');
}

/** JSON yanıtını ayrıştırır; yarım kalan JSON'u onarmayı dener. */
export function parseJsonContent(content) {
  const text = String(content || '').trim();
  const strip = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(strip);
  } catch {
    const match = strip.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        // Yarım JSON: kapanmamış süslü parantezleri tamamla
        const repaired = match[0].replace(/,\s*$/, '');
        const open = (repaired.match(/\{/g) || []).length - (repaired.match(/\}/g) || []).length;
        const openArr = (repaired.match(/\[/g) || []).length - (repaired.match(/\]/g) || []).length;
        const patched = repaired + ']'.repeat(Math.max(0, openArr)) + '}'.repeat(Math.max(0, open));
        try {
          return JSON.parse(patched);
        } catch {
          /* aşağıda hata */
        }
      }
    }
    throw new Error(`Model geçerli JSON döndürmedi: ${strip.slice(0, 200)}`);
  }
}

export function geminiOutputTokens(requested) {
  return Math.min(MAX_OUTPUT_TOKENS, Math.max(MIN_OUTPUT_TOKENS, Number(requested) || MIN_OUTPUT_TOKENS));
}
````

## File: src/scripts/initEnv.js
````javascript
/**
 * `.env` dosyasını hazırlar.
 *
 * - `.env` varsa **üzerine yazmaz**; sadece boş bırakılmış önemli alanları söyler.
 * - Yoksa `.env.example` dosyasını kopyalar.
 *
 * Kullanım: npm run env:init
 */

import '../utils/envBootstrap.js';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const ENV_PATH = path.join(ROOT, '.env');
const EXAMPLE_PATH = path.join(ROOT, '.env.example');

const IMPORTANT = [
  ['LLM_PROVIDER', 'ollama | gemini | anthropic (senaryo modeli)'],
  ['GEMINI_API_KEY', 'Gemini kullanacaksan'],
  ['OPENAI_API_KEY', 'OpenAI görseli kullanacaksan'],
  ['IMAGE_PROVIDER', 'openai | gemini | custom (sahne görselleri)'],
  ['IMAGE_MODEL', 'gemini: imagen-3.0-generate-002, openai: gpt-image-1'],
  ['TTS_VOICE', 'edge-tts sesi (varsayılan tr-TR-AhmetNeural)']
];

function parseEnv(content) {
  const values = new Map();
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    values.set(trimmed.slice(0, index).trim(), trimmed.slice(index + 1).trim());
  }
  return values;
}

async function main() {
  const exists = await fs.stat(ENV_PATH).then(() => true).catch(() => false);

  if (!exists) {
    const example = await fs.readFile(EXAMPLE_PATH, 'utf8').catch(() => null);
    if (example === null) {
      console.error('.env.example bulunamadı; depo eksik görünüyor.');
      process.exit(1);
    }
    await fs.writeFile(ENV_PATH, example, 'utf8');
    console.log('✅ .env oluşturuldu (.env.example kopyalandı).');
  } else {
    console.log('ℹ️  .env zaten var; üzerine yazılmadı.');
  }

  const content = await fs.readFile(ENV_PATH, 'utf8');
  const values = parseEnv(content);
  const empty = IMPORTANT.filter(([key]) => !values.get(key));

  console.log(`\nDosya: ${ENV_PATH}`);
  if (empty.length) {
    console.log('\nDoldurman gereken alanlar:');
    for (const [key, hint] of empty) {
      console.log(`  ${key.padEnd(18)} ${hint}`);
    }
    console.log('\nDüzenlemek için:  notepad .env');
  } else {
    console.log('Tüm önemli alanlar dolu görünüyor.');
  }

  console.log('\nİpucu: sadece yerel Ollama ile devam edeceksen hiçbir şey yazmana gerek yok.');
  console.log('Sahne görselleri için: IMAGE_PROVIDER=gemini + GEMINI_API_KEY=...');
}

main().catch((err) => {
  console.error(`Hata: ${err.message}`);
  process.exit(1);
});
````

## File: src/scripts/youtubeAuth.js
````javascript
import '../utils/envBootstrap.js';
import http from 'node:http';
import fs from 'node:fs';
import { google } from 'googleapis';
import { config } from '../config.js';

const oauth2Client = new google.auth.OAuth2(
  config.youtube.clientId,
  config.youtube.clientSecret,
  config.youtube.redirectUri
);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: ['https://www.googleapis.com/auth/youtube.upload']
});

console.log('\n1) Tarayıcıda şu linki aç ve izin ver:\n\n' + authUrl + '\n');

const server = http.createServer(async (req, res) => {
  if (!req.url?.startsWith('/oauth2callback')) return;
  const url = new URL(req.url, 'http://localhost:3000');
  const code = url.searchParams.get('code');
  if (!code) {
    res.end('Kod bulunamadi.');
    return;
  }
  const { tokens } = await oauth2Client.getToken(code);
  fs.mkdirSync(config.paths.dataDir, { recursive: true });
  fs.writeFileSync(config.youtube.tokenPath, JSON.stringify(tokens, null, 2));
  res.end('Basarili! Bu sekmeyi kapatabilirsiniz.');
  console.log('Token kaydedildi:', config.youtube.tokenPath);
  server.close();
});

server.listen(3000, () => console.log('Dinleniyor: http://localhost:3000/oauth2callback'));
````

## File: src/utils/envCheck.js
````javascript
/**
 * `.env` dosyası ayrıştırma (parse) ve denetimi.
 *
 * Gerçek olaylar:
 *   1) `GROUNDING_MIN_NUMBER=10cls` yazılmıştı. `Number('10cls')` = NaN olduğu
 *      için uydurma-sayı kontrolü sessizce **tamamen kapandı** — hata vermedi.
 *   2) Aynı anahtar iki kez yazılınca (LLM_PROVIDER=gemini ... sonra =groq)
 *      hangisinin geçerli olduğu belirsizleşiyor.
 *   3) Anahtar sohbetten kopyalanınca sonunda nokta kalıyor: `gsk_...0mb6X.`
 *      → Groq 401 "Invalid API Key". Uyarı vermek yetmedi, **düzeltmek** gerekti.
 *
 * Bu modül hem denetler (issues) hem de temizlenmiş değerleri döndürür
 * (values + cleaned). `envLoad.js` bu değerleri `process.env`'e yazar.
 */

import fs from 'node:fs/promises';

/** Sayı beklenen anahtarlar: [tip, min, max] */
const NUMERIC_KEYS = {
  GEMINI_TIMEOUT_MS: ['int', 1000, 600000],
  LLM_RETRIES: ['int', 1, 10],
  LLM_API_TIMEOUT_MS: ['int', 1000, 600000],
  LLM_BREAKER_FAILURES: ['int', 1, 10],
  OLLAMA_TIMEOUT_MS: ['int', 10000, 3600000],
  OLLAMA_SLOW_WARN_MS: ['int', 1000, 3600000],
  OLLAMA_NUM_PREDICT: ['int', 50, 8192],
  OLLAMA_NUM_GPU: ['int', 0, 999],
  GROUNDING_MIN_NUMBER: ['int', 0, 1000000],
  RESEARCH_MIN_MATCH: ['float', 0, 1],
  RESEARCH_FACT_OVERLAP: ['float', 0, 1],
  SCRIPT_BUDGET_SEC: ['int', 30, 7200],
  SCRIPT_FALLBACK_SCENES: ['int', 1, 40],
  SCRIPT_FALLBACK_WORDS: ['int', 10, 500],
  SCRIPT_MIN_SCORE: ['int', 1, 10],
  IMAGE_REQUEST_DELAY_MS: ['int', 0, 300000],
  IMAGE_429_RETRIES: ['int', 1, 20],
  IMAGE_MAX_ATTEMPTS: ['int', 1, 10],
  IMAGE_VISION_PASS: ['int', 1, 10],
  RENDER_WORKERS: ['int', 1, 32],
  TTS_WORDS_PER_SECOND: ['float', 0.5, 10],
  MUSIC_VOLUME: ['float', 0, 1],
  MUSIC_FADE_OUT: ['float', 0, 10]
};

const PROVIDERS = new Set([
  'ollama', 'gemini', 'anthropic', 'custom',
  'groq', 'openrouter', 'cerebras', 'together', 'lmstudio', 'llamacpp',
  'openai'
]);

const VISION_PROVIDERS = new Set(['gemini', 'openai', 'custom', 'groq', 'openrouter']);

/**
 * Değeri olan anahtarlar: sonundaki nokta asla gerçek veri değildir.
 * (`IMAGE_STYLE_PROMPT` gibi serbest metinlere dokunmuyoruz — orada nokta
 * gerçek bir cümle sonu olabilir.)
 */
const NO_TRAILING_DOT = /_(KEY|TOKEN|SECRET|ID|MODEL|URL)$/;

/**
 * Tek bir değeri normalize eder: tırnakları çıkarır, satır sonu yorumunu atar,
 * baştaki/sondaki boşluğu (ve gerekiyorsa noktayı) temizler.
 *
 * @returns {{value: string, cleaned: string|null}}
 */
export function sanitizeEnvValue(key, rawValue) {
  let value = String(rawValue ?? '').trim();
  let cleaned = null;

  // "..." / '...' : tırnak içindeki boşluklar korunur
  const quoted = value.match(/^(['"])([\s\S]*)\1$/);
  if (quoted) {
    value = quoted[2];
    if (quoted[1] === '"') value = value.replace(/\\n/g, '\n');
    return { value: value.trimEnd(), cleaned: null };
  }

  // Satır sonu yorumu: FOO=bar   # açıklama
  const hash = value.search(/\s#/);
  if (hash >= 0) value = value.slice(0, hash).trim();

  if (NO_TRAILING_DOT.test(key) && /[.]+$/.test(value)) {
    const stripped = value.replace(/[.]+$/, '');
    if (stripped) {
      cleaned = 'sonundaki "." temizlendi';
      value = stripped;
    }
  }

  return { value, cleaned };
}

/**
 * Ham `.env` içeriğini ayrıştırır.
 *
 * @param {string} raw
 * @returns {{
 *   values: Record<string,string>,
 *   entries: Array<{key:string, value:string, line:number}>,
 *   cleaned: Array<{key:string, line:number, what:string, value:string}>,
 *   issues: Array<{level:'error'|'warn', key:string|null, message:string}>
 * }}
 */
export function parseEnvContent(raw) {
  const issues = [];
  const values = {};
  const entries = [];
  const cleaned = [];
  const seen = new Map();

  String(raw ?? '')
    .split(/\r?\n/)
    .forEach((line, index) => {
      const lineNo = index + 1;
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;

      const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!match) {
        issues.push({
          level: 'warn',
          key: null,
          message: `${lineNo}. satır anlaşılmadı: ${trimmed.slice(0, 60)}`
        });
        return;
      }

      const key = match[1];
      const { value, cleaned: what } = sanitizeEnvValue(key, match[2]);
      if (what) {
        cleaned.push({ key, line: lineNo, what, value });
        issues.push({
          level: 'warn',
          key,
          message: `${key}: ${lineNo}. satırda ${what} — değer okunurken düzeltildi (dosyayı da temizleyin).`
        });
      }

      if (seen.has(key)) {
        issues.push({
          level: 'error',
          key,
          message: `${key} birden fazla tanımlı (${seen.get(key)}. ve ${lineNo}. satır). Son satır geçerli olur; birini silin.`
        });
      }
      seen.set(key, lineNo);
      values[key] = value;
      entries.push({ key, value, line: lineNo });

      const numeric = NUMERIC_KEYS[key];
      if (numeric && value !== '') {
        const [type, min, max] = numeric;
        const pattern = type === 'int' ? /^-?\d+$/ : /^-?\d+(\.\d+)?$/;
        if (!pattern.test(value)) {
          issues.push({
            level: 'error',
            key,
            message: `${key}="${value}" sayı değil. Bu hâliyle kod varsayılana döner veya kontrol sessizce kapanır (${lineNo}. satır).`
          });
        } else {
          const num = Number(value);
          if (num < min || num > max) {
            issues.push({
              level: 'warn',
              key,
              message: `${key}=${num} beklenen aralığın dışında (${min}-${max}).`
            });
          }
        }
      }
    });

  if (values.LLM_PROVIDER && !PROVIDERS.has(values.LLM_PROVIDER.toLowerCase())) {
    issues.push({
      level: 'error',
      key: 'LLM_PROVIDER',
      message: `LLM_PROVIDER="${values.LLM_PROVIDER}" tanınmıyor. Geçerli: ${[...PROVIDERS].join(', ')}`
    });
  }

  if (values.VISION_PROVIDER && !VISION_PROVIDERS.has(values.VISION_PROVIDER.toLowerCase())) {
    issues.push({
      level: 'error',
      key: 'VISION_PROVIDER',
      message: `VISION_PROVIDER="${values.VISION_PROVIDER}" tanınmıyor. Geçerli: ${[...VISION_PROVIDERS].join(', ')}`
    });
  }

  return { values, entries, cleaned, issues };
}

/**
 * @param {string} filePath
 * @returns {Promise<{values: object, entries: Array, cleaned: Array, issues: Array}>}
 */
export async function validateEnvFile(filePath) {
  let raw;
  try {
    raw = await fs.readFile(filePath, 'utf8');
  } catch {
    return {
      values: {},
      entries: [],
      cleaned: [],
      issues: [{ level: 'warn', key: null, message: `${filePath} okunamadı` }]
    };
  }
  return parseEnvContent(raw);
}

/** Özet satırı: "3 sorun (2 hata, 1 uyarı)" */
export function summarizeIssues(issues) {
  const errors = issues.filter((item) => item.level === 'error').length;
  const warns = issues.length - errors;
  return `${issues.length} sorun (${errors} hata, ${warns} uyarı)`;
}

/**
 * Anahtarın kimliğini sızdırmadan parmak izi: "52 karakter · gsk_…b6X".
 * 401 hatasında yapıştırılan anahtarın gerçekten yeni anahtar mı, yoksa
 * kopyalama kalıntısı mı olduğunu görmek için.
 */
export function fingerprintSecret(secret) {
  const value = String(secret ?? '').trim();
  if (!value) return 'boş';
  const head = value.slice(0, 4);
  const tail = value.slice(-3);
  return `${value.length} karakter · ${head}…${tail}`;
}

/** Sağlayıcıya göre anahtar biçimi (kopyalama kalıntısını/eksik yapıştırmayı yakalar). */
const KEY_FORMATS = {
  groq: [/^gsk_[A-Za-z0-9]{40,}$/, 'gsk_ ile başlar ve ~52 karakterdir'],
  openrouter: [/^sk-or-v1-[A-Za-z0-9]{40,}$/, 'sk-or-v1- ile başlar'],
  gemini: [/^[A-Za-z0-9_\-]{20,}$/, 'AIza… ya da AQ.… biçiminde'],
  anthropic: [/^sk-ant-[A-Za-z0-9_\-]{20,}$/, 'sk-ant- ile başlar']
};

/**
 * @returns {string|null} uyarı metni ya da biçim beklenmiyorsa null
 */
export function keyFormatWarning(provider, key) {
  const value = String(key ?? '').trim();
  const rule = KEY_FORMATS[String(provider ?? '').toLowerCase()];
  if (!value || !rule) return null;
  const [pattern, note] = rule;
  if (pattern.test(value)) return null;
  return `LLM_API_KEY biçimi ${provider} anahtarına benzemiyor (${fingerprintSecret(value)}). Beklenen: ${note}`;
}
````

## File: src/whiteboard/cover.py
````python
"""Kapak (thumbnail) üretir: 1080x1920, kâğıt zemin + çizim + büyük başlık.

Kullanım:
  python src/whiteboard/cover.py --frame kare.png --title "3000 YIL" \
      --subtitle "Bal hiç bozulmaz mı?" --out cover.jpg --size 1080x1920

Kapak, Shorts listesinde ilk izlenimi belirler: burada amaç büyük ve okunur
bir başlık + tek bir net çizim. Metin render edilirken karelere gömülmez,
sadece kapakta kullanılır.
"""

import argparse
import os
import sys

try:
    from PIL import Image, ImageDraw, ImageFilter  # noqa: E402
except ImportError:  # pragma: no cover - kullanıcıya anlaşılır mesaj
    raise SystemExit(
        "Pillow kurulu değil. Kurulum: python -m pip install -r requirements.txt"
    ) from None

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ink import make_paper  # noqa: E402
from subtitles import find_font  # noqa: E402
from render import autocrop_white  # noqa: E402

BLACK = (22, 22, 22)
YELLOW = (242, 183, 5)


def wrap(draw, text, font, max_width):
    words = text.split()
    lines, current = [], ""
    for word in words:
        candidate = f"{current} {word}".strip()
        width = draw.textlength(candidate, font=font)
        if width <= max_width or not current:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def fit_font(size):
    """subtitles.find_font ile aynı aday listesini kullanır (yol değil, font döner)."""
    return find_font(size)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--frame", required=True)
    parser.add_argument("--title", default="")
    parser.add_argument("--subtitle", default="")
    parser.add_argument("--out", required=True)
    parser.add_argument("--size", default="1080x1920")
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()

    width, height = (int(v) for v in args.size.lower().split("x"))
    paper = make_paper(width, height, seed=args.seed).convert("RGB")

    source = Image.open(args.frame).convert("RGB")
    source = autocrop_white(source)

    # Görsel: üst %58'lik bant, kenarlardan boşluklu ve ortalanmış
    max_w, max_h = width * 0.88, height * 0.54
    ratio = min(max_w / source.width, max_h / source.height)
    size = (max(1, int(source.width * ratio)), max(1, int(source.height * ratio)))
    art = source.resize(size, Image.LANCZOS).filter(
        ImageFilter.UnsharpMask(radius=1.8, percent=120, threshold=3)
    )
    art_x = (width - size[0]) // 2
    art_y = int(height * 0.10)
    paper.paste(art, (art_x, art_y))

    draw = ImageDraw.Draw(paper)

    title = (args.title or "").strip().upper()
    subtitle = (args.subtitle or "").strip()

    # Başlık: sarı marker vurgusu + koyu metin (en fazla 3 satır)
    if title:
        title_font = fit_font(int(width * 0.115))
        max_text_w = width * 0.84
        while draw.textlength(title, font=title_font) > max_text_w and title_font.size > 40:
            title_font = fit_font(title_font.size - 6)

        lines = wrap(draw, title, title_font, max_text_w)[:3]
        line_h = int(title_font.size * 1.22)
        block_h = line_h * len(lines)
        top = int(height * 0.70)

        # Sarı vurgu bandı (elle çizilmiş gibi hafif eğik)
        pad = int(width * 0.035)
        band = [int(width * 0.06), top - pad, int(width * 0.94), top + block_h + pad]
        draw.rounded_rectangle(band, radius=int(width * 0.02), fill=YELLOW)

        y = top
        for line in lines:
            w = draw.textlength(line, font=title_font)
            draw.text(((width - w) / 2, y), line, font=title_font, fill=BLACK)
            y += line_h

        bottom_of_title = top + block_h

        if subtitle:
            sub_font = fit_font(int(width * 0.048))
            sub_lines = wrap(draw, subtitle, sub_font, max_text_w)[:2]
            y = bottom_of_title + int(height * 0.045)
            for line in sub_lines:
                w = draw.textlength(line, font=sub_font)
                draw.text(((width - w) / 2, y), line, font=sub_font, fill=(60, 60, 60))
                y += int(sub_font.size * 1.3)

    paper.save(args.out, quality=92)
    print(args.out)


if __name__ == "__main__":
    main()
````

## File: src/index.js
````javascript
import './utils/envBootstrap.js';
import cron from 'node-cron';
import { config } from './config.js';
import { log } from './logger.js';
import { ManagerAgent } from './agents/ManagerAgent.js';

process.on('unhandledRejection', (err) => {
  log('System', `Yakalanmayan hata: ${err?.message || err}`, 'ERROR');
});
const manager = new ManagerAgent();
manager.startBot();

if (process.argv.includes('--run-now')) {
  log('System', 'Manuel test modu başladı...');
  const job = await manager.prepareDailyVideo();
  if (job) {
    await manager.sendToTelegramForApproval();
    log('System', 'Telegram önizlemesi atıldı. Onaylamak için bota /yayinla yaz.');
  }
} else {
  // 19:30 -> Araştır, yaz, seslendir, montajla, kalite kontrol et
  cron.schedule(config.prepareCron, async () => {
    await manager.prepareDailyVideo();
  });

  // 19:55 -> Telegram'a videoyu gönder
  cron.schedule(`${config.telegramMinute} ${config.telegramHour} * * *`, async () => {
    await manager.sendToTelegramForApproval();
  });

  // 20:00 -> İptal/Ertele yoksa YouTube'a yükle
  cron.schedule(`${config.publishMinute} ${config.publishHour} * * *`, async () => {
    await manager.publishPendingVideo();
  });

  log('System', 'LocalAgentTeam günlük Shorts otomasyonu başlatıldı.');
}
````

## File: src/storage.js
````javascript
import fs from 'node:fs/promises';
import { existsSync, mkdirSync } from 'node:fs';
import { config } from './config.js';

mkdirSync(config.paths.dataDir, { recursive: true });

const defaultData = { usedTopics: [], usedCategories: [], videos: [] };

async function readDb() {
  if (!existsSync(config.paths.historyFile)) {
    await fs.writeFile(config.paths.historyFile, JSON.stringify(defaultData, null, 2));
    return structuredClone(defaultData);
  }
  const raw = await fs.readFile(config.paths.historyFile, 'utf8');
  const db = JSON.parse(raw);
  // Eski kayıtlarla uyumluluk
  db.usedTopics = Array.isArray(db.usedTopics) ? db.usedTopics : [];
  db.usedCategories = Array.isArray(db.usedCategories) ? db.usedCategories : [];
  db.videos = Array.isArray(db.videos) ? db.videos : [];
  return db;
}

async function writeDb(data) {
  await fs.writeFile(config.paths.historyFile, JSON.stringify(data, null, 2), 'utf8');
}

export const storage = {
  async getUsedTopics() {
    const db = await readDb();
    return db.usedTopics;
  },
  /** Konu seçildiği anda işaretlenir; yayın iptal edilse de tekrar seçilmez. */
  async reserveTopic(topic, category = '') {
    if (!topic) return;
    const db = await readDb();
    const normalized = topic.trim().toLocaleLowerCase('tr');
    const exists = db.usedTopics.some(
      (item) => String(item).trim().toLocaleLowerCase('tr') === normalized
    );
    if (!exists) db.usedTopics.push(topic.trim());
    if (category && !db.usedCategories.includes(category)) db.usedCategories.push(category);
    await writeDb(db);
  },
  async getRecentCategories(limit = 5) {
    const db = await readDb();
    return db.usedCategories.slice(-limit);
  },
  async addRecord(record) {
    const db = await readDb();
    if (record.topic && !db.usedTopics.includes(record.topic)) {
      db.usedTopics.push(record.topic);
    }
    if (record.category && !db.usedCategories.includes(record.category)) {
      db.usedCategories.push(record.category);
    }
    db.videos.push({ ...record, createdAt: new Date().toISOString() });
    await writeDb(db);
  }
};
````

## File: test/provider.test.js
````javascript
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Gerçek ağ yok: fetch sahte. Kullanıcının yaşadığı üç arıza burada taklit edilir:
//  1) model emekliye ayrıldı (404 + "use models/X" önerisi)
//  2) 503 / yoğun talep
//  3) bağlantı tamamen koptu (fetch failed / timeout)

const GEMINI_OK = {
  candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"ok":true}' }] } }]
};
const OLLAMA_OK = { message: { content: '{"ok":true}' } };

function jsonResponse(body, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] || null },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body)
  };
}

function setEnv(overrides = {}) {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'gemini-2.0-flash';
  process.env.LLM_PROVIDER = 'gemini';
  process.env.GEMINI_TIMEOUT_MS = '2000';
  process.env.LLM_RETRY_BASE_MS = '5';
  process.env.LLM_RETRIES = '3';
  delete process.env.LLM_NO_FALLBACK;
  delete process.env.LLM_BREAKER_FAILURES;
  Object.assign(process.env, overrides);
}

let calls = [];
let script = [];

beforeEach(() => {
  calls = [];
  script = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), body: options.body });
    const next = script.shift();
    if (!next) throw new Error(`beklenmeyen istek: ${url}`);
    if (next instanceof Error) throw next;
    return next;
  };
});

const geminiUrl = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

test('emekli model adı 404 dönerse API önerisi otomatik kullanılır', async () => {
  setEnv();
  script = [
    jsonResponse({
      error: {
        code: 404,
        message: 'This model models/gemini-2.0-flash is no longer available. '
          + 'Please update your code to use models/gemini-3.8-flash for the latest features.'
      }
    }, 404),
    jsonResponse(GEMINI_OK)
  ];

  const { askLLM } = await import('../src/llm/provider.js?case=404');
  const result = await askLLM({ prompt: 'test', json: true });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /gemini-3\.8-flash/);
});

test('503 gelirse bekleyip yeniden dener, sonunda başarılı olur', async () => {
  setEnv();
  script = [jsonResponse({ error: 'overloaded' }, 503), jsonResponse(GEMINI_OK)];

  const { askLLM } = await import('../src/llm/provider.js?case=503');
  const result = await askLLM({ prompt: 'test', json: true });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
});

test('bağlantı koparsa denemeler tükenince anlaşılır hata verir ve Ollama denenir', async () => {
  setEnv();
  // 3 deneme: hepsi ağ hatası; sonra Ollama'ya düşer
  script = [
    new Error('fetch failed'),
    new Error('fetch failed'),
    new Error('fetch failed'),
    jsonResponse(OLLAMA_OK)
  ];

  const { askLLM } = await import('../src/llm/provider.js?case=conn');
  const result = await askLLM({ prompt: 'test', json: true });

  assert.deepEqual(result, { ok: true });         // Ollama yanıtı
  assert.equal(calls.length, 4);
  assert.match(calls[0].url, /generativelanguage/);
  assert.match(calls[3].url, /127\.0\.0\.1:11434/);
});

test('LLM_NO_FALLBACK=1 ise yavaş yerel modele düşmeden hata verir', async () => {
  setEnv({ LLM_NO_FALLBACK: '1' });
  script = [new Error('fetch failed'), new Error('fetch failed'), new Error('fetch failed')];

  const { askLLM } = await import('../src/llm/provider.js?case=nofb');
  await assert.rejects(
    () => askLLM({ prompt: 'test', json: true }),
    (err) => {
      assert.match(err.message, /LLM_NO_FALLBACK=1/);
      return true;
    }
  );
  assert.ok(calls.every((call) => /generativelanguage/.test(call.url)), 'Ollama çağrılmamalı');
});

test('üst üste hata sonrası devre kesici: sonraki çağrı boşuna beklemez', async () => {
  setEnv({ LLM_BREAKER_FAILURES: '2' });
  script = [
    // 1. çağrı: 3 deneme de kopuyor + Ollama
    new Error('fetch failed'), new Error('fetch failed'), new Error('fetch failed'),
    jsonResponse(OLLAMA_OK),
    // 2. çağrı: 3 deneme de kopuyor + Ollama
    new Error('fetch failed'), new Error('fetch failed'), new Error('fetch failed'),
    jsonResponse(OLLAMA_OK),
    // 3. çağrı: devre açık → doğrudan Ollama
    jsonResponse(OLLAMA_OK)
  ];

  const { askLLM } = await import('../src/llm/provider.js?case=breaker');
  await askLLM({ prompt: 'a', json: true });
  await askLLM({ prompt: 'b', json: true });
  const before = calls.filter((call) => /generativelanguage/.test(call.url)).length;
  await askLLM({ prompt: 'c', json: true });
  const after = calls.filter((call) => /generativelanguage/.test(call.url)).length;

  assert.equal(before, 6);
  assert.equal(after, before, 'devre açıkken Gemini hiç denenmemeli');
});

test('yarım kalan JSON onarılır', async () => {
  const { parseJsonContent } = await import('../src/llm/gemini.js');
  const broken = '{"scenes":[{"narration":"Bal bozulmaz.","visual_objects":["bal","kavanoz"]}';
  const parsed = parseJsonContent(broken);
  assert.equal(parsed.scenes[0].narration, 'Bal bozulmaz.');
});

test('model adı ya da API sürümü değişirse öneri ayrıştırılır', async () => {
  const { suggestedModelFromError, pickModelName } = await import('../src/llm/gemini.js');
  assert.equal(
    suggestedModelFromError('This model models/gemini-2.0-flash is no longer available. use models/gemini-3.8-flash'),
    'gemini-3.8-flash'
  );
  assert.equal(
    pickModelName([
      { name: 'models/gemini-2.5-pro' },
      { name: 'models/gemini-3.8-flash' },
      { name: 'models/antigravity-preview-09-2026' },
      { name: 'models/gemini-99.0-flash-preview' },
      { name: 'models/text-embedding-004' },
      { name: 'models/imagen-3.0' }
    ]),
    'gemini-3.8-flash'
  );
});
````

## File: .env.duzeltilmis
````
# ============================================================================
#  TEMİZ .env  —  bu dosyayı .env olarak kaydedin (üzerine yazın)
#
#  1) Dosya adını ".env" yapın:   Copy-Item .env.duzeltilmis .env -Force
#  2) LLM_API_KEY satırına YENİ Groq anahtarınızı yazın (aşağıdaki nota bakın)
#  3) npm.cmd run doctor      -> hepsi ✅ olmalı
#
#  Not: Sohbete yapıştırdığınız iki anahtar artık açıkta. İkisini de iptal edip
#  yenileyin:  https://console.groq.com/keys  ve  https://aistudio.google.com/apikey
#
#  Kurallar (bu dosyanın neden böyle olduğu):
#   - Her anahtar SADECE BİR KEZ yazılır. Eskiden LLM_PROVIDER iki kez vardı
#     (gemini, sonra groq) ve son satır sessizce kazanıyordu.
#   - Sayısal değerlerde harf olmaz. GROUNDING_MIN_NUMBER=10cls yüzünden
#     uydurma-sayı kontrolü sessizce tamamen kapanmıştı.
#   - Değerin sonunda boşluk/nokta olmaz ("gsk_...X." gibi). Kopyala-yapıştır
#     kalıntısı anahtarı geçersiz yapar.
#   - Model adı uydurulmaz: GEMINI_MODEL boş bırakılır, kod kendi çözer.
# ============================================================================

TZ=Europe/Istanbul

# --- Yerel model (yedek) ---
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:7b

# --- Senaryoyu kim yazsın ---
# Gemini ücretsiz kotanız doldu (429). Groq ücretsiz katmanı hızlı ve geniş:
# saniyeler içinde cevap verir. Anahtar: https://console.groq.com/keys
LLM_PROVIDER=groq
LLM_API_KEY=
# BOŞ BIRAKIN: Groq model adlarını sık değiştiriyor (llama-3.3-70b-versatile
# kaldırıldı → 404). Boşsa kod `GET /models` listesinden uygun sohbet modelini
# kendisi seçer. Görmek için: npm.cmd run models
LLM_MODEL=
LLM_API_URL=
LLM_API_TIMEOUT_MS=60000

# Gemini'yi sonra tekrar denemek isterseniz yeni anahtarı buraya yazıp
# LLM_PROVIDER=gemini yapın. Model adı YAZMAYIN, boş kalsın.
GEMINI_API_KEY=
GEMINI_MODEL=
GEMINI_TIMEOUT_MS=45000

# Anthropic ücretli, kullanmıyoruz.
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-5

# 429/ağ hatasında kaç kez denensin
LLM_RETRIES=2
# 1 = birincil sağlayıcı çökerse Ollama'ya düşme, hemen hata ver.
# Yavaş yerel modelle 10 dakika beklemektense sorunu anında görmek iyidir.
LLM_NO_FALLBACK=1
LLM_BREAKER_FAILURES=2

OLLAMA_NUM_PREDICT=900
OLLAMA_NUM_GPU=
OLLAMA_KEEP_ALIVE=30m
OLLAMA_TIMEOUT_MS=300000
OLLAMA_SLOW_WARN_MS=90000

PREPARE_CRON=30 19 * * *
TELEGRAM_HOUR=19
TELEGRAM_MINUTE=55
PUBLISH_HOUR=20
PUBLISH_MINUTE=0

# --- Sahne görselleri: ücretsiz, anahtarsız ---
IMAGE_PROVIDER=pollinations
IMAGE_MODEL=flux
IMAGE_SIZE=1024x1536
IMAGE_API_KEY=
IMAGE_API_URL=
IMAGE_STYLE_PROMPT=
IMAGE_MAX_ATTEMPTS=3
IMAGE_VISION_PASS=7
# Pollinations anonim katmanı oran sınırlı (~5-15 sn'de 1 istek).
# 8000'in altına indirmeyin; 429'da kod bekleyip kendisi tekrar dener.
IMAGE_REQUEST_DELAY_MS=8000
IMAGE_429_RETRIES=4

IMAGE_SHARPEN=1
IMAGE_LINE_BOOST=1
WHITEBOARD_COVER=1

# --- Görsel doğrulama (vision) ---
# Gemini kotası dolu olduğu için KAPALI. Üretim durmaz, sadece "görsel cümleyi
# anlatıyor mu" puanlaması atlanır. Gemini anahtarını yenileyince 1 yapın.
VISION_CHECK=0
VISION_PROVIDER=
VISION_MODEL=
VISION_API_URL=
VISION_API_KEY=

# --- Araştırma ---
RESEARCH_ENABLED=1
RESEARCH_MIN_MATCH=0.34
RESEARCH_FACT_OVERLAP=0.45
# Bu sayının altındaki sayılar (0-99) kaynak denetiminden muaf.
# TEK satır, düz sayı. (Eskiden "10cls" yazıyordu + ikinci bir "=1" satırı vardı.)
GROUNDING_MIN_NUMBER=10

SCRIPT_CRITIQUE=1
SCRIPT_BUDGET_SEC=600
# auto = ollama seçiliyse tek geçiş. Groq hızlı olduğu için burada da tek geçiş
# yeterli; tek çağrıda bütün senaryoyu yazar.
SCRIPT_SINGLE_PASS=1
SCRIPT_FALLBACK_SCENES=6
SCRIPT_FALLBACK_WORDS=55
SCRIPT_MIN_SCORE=7

# --- Beyaz tahta video ---
PYTHON_BIN=python
FFMPEG_PATH=
WHITEBOARD_FONT=
FRAME_FORMAT=jpg
SUBTITLE_KARAOKE=1
RENDER_WORKERS=1

MUSIC_PATH=
MUSIC_VOLUME=0.16
MUSIC_FADE_OUT=0.8

TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=

YOUTUBE_CLIENT_ID=
YOUTUBE_CLIENT_SECRET=
YOUTUBE_REDIRECT_URI=http://localhost:3000/oauth2callback
YOUTUBE_PRIVACY_STATUS=unlisted

TTS_VOICE=tr-TR-AhmetNeural
TTS_RATE=+20%
TTS_WORDS_PER_SECOND=2.9
````

## File: docs/cizim-mantigi.md
````markdown
# Çizim mantığı — bir sahne nasıl çiziliyor?

Bu dosya, çizimlerin nereden geldiğini ve neden "rastgele ikon" gibi göründüğünü anlatır.
Başka bir modele (Claude vb.) danışmak için dosyanın sonundaki **brief**'i olduğu gibi kopyalayabilirsin.

## 0. Nerede kaldık (v5)

Teşhis doğruydu: sorun görsel modelinde değil, **cümlenin çizilebilir olmaması** ve
**görselin doğrulanmaması**. v5'te şunlar eklendi:

| Adım | Dosya | Ne yapıyor |
|---|---|---|
| Kaynak toplama | `src/agents/ResearchAgent.js` | Wikipedia TR + EN → kaynak metin → 6-8 somut olgu (kaynakta olmayan elenir) |
| Çizilebilir script | `src/agents/ScriptAgent.js` | `visual_objects` alanı, soyut kelime yasağı, 8-14 kelime, tek bilgi |
| Editör geçişi | `ScriptAgent.critiqueScript()` | 1-10 puan; `SCRIPT_MIN_SCORE` altındaysa yeniden yaz |
| Görsel + onarım | `src/agents/ImageAgent.js` | prompt = stil + `image_prompt` + nesneler; aynı görsel çıkarsa yeni kompozisyon |
| Vision doğrulama | `src/agents/VisionAgent.js` | görsel + cümle → puan + eksik nesneler → prompt düzelt → yeniden üret |

Katalog yolu **hâlâ yedek**: anahtar yoksa veya görsel üretilemezse video durmuyor.

## 1. İki ayrı çizim yolu var

```
cümle ──► IMAGE_PROVIDER dolu mu?
           ├─ EVET → ImageAgent → PNG (her sahne için ayrı illüstrasyon)
           │        └─► render.py: ImageSceneRenderer (maske ile kontur açma + boyama)
           └─ HAYIR → planCompositions → katalogdan nesne seçimi (57 sabit doodle)
                    └─► render.py: SceneRenderer (sabit stroke listeleri)
```

`.env` içinde `IMAGE_PROVIDER` boşsa **ikinci yol** çalışır. Senin videolarında görünen çizimler bu yol.
Yani "AI çizim yapmıyor", **hazır 57 doodle'dan seçip yerleştiriyor**.

## 2. Katalog yolu: neye göre çiziyor?

### a) Nesne seçimi (LLM)
`WhiteboardVideoAgent.planCompositions()` (dosya içinde ara)

Modele şu prompt gider (özet):

> "Her cümle için **katalogdan 1-3 nesne** seç ve sayfaya yerleştir. Cümlede anlatılan OLAYI
> göster… Aynı nesneyi her cümlede tekrarlama… x ve y 0-1 arası, size 0.25-0.6"

Katalog = `SCENE_HINTS` (`WhiteboardVideoAgent.js` başı) — **57 nesne**:

`egyptian_vase, honey_pot, milk_bread_honey, water_drop, bacteria_honey, question, clock, sun,
heart, money, house, book, check, cross, bee, phone, chart, shield, flame, factory, cloud_rain,
sky, rainbow, planet, coffee, lightbulb, battery, tree, car, rocket, brain, map, thermometer,
ice, salt, eye, ear, key, ladder, bridge, boat, airplane, calendar, moon, magnet, leaf, road,
person, two_people, arrow_up, arrow_down, bubble, star, magnifier, gear, shopping, generic`

Model çıktısı: `{"scenes":[{"index":1,"objects":[{"type":"ice","x":0.42,"y":0.58,"size":0.45}]}]}`

**Kritik nokta:** model bir şey "çizmiyor", sadece **bu 57 etiketten birini seçiyor**. Cümle
katalogda yoksa (ör. "Zenit'in gerçek adı", "ismi nereden geliyor") en yakın genel doodle'a
düşüyor: `question`, `eye`, `magnifier`, `clock`, `book`. Bu yüzden çizim cümleyi anlatmıyor,
"konuyla ilgili rastgele bir simge" gibi duruyor.

### b) Model başarısız olursa (yedekler)
`planCompositions` sırasıyla:
1. `scoreScenes(cümle + çizim tarifi)` → `SCENE_KEYWORDS` sözlüğünde **alt dizgi** eşleşmesi.
   Ör. "bal" geçen her cümle → `honey_pot` ya da `bee`.
2. `pickAnchor(cümleler, konu)` → konu kelimesinin en sık eşleştiği sahne.
3. Hiçbiri yoksa → `question`, o da kullanıldıysa `book`.

### c) Çeşitlendirme (rastgeleliğin kaynağı)
- `planCompositions`: art arda aynı nesne kümesi gelirse **ana nesne "ilgili sahne" ile değiştirilir**
  (`relatedScene`), yani anlamdan bağımsız bir ikame.
- `planCompositions`: art arda aynı nesne kümesi gelirse `relatedScene` ile ana nesne değiştirilir.
- (v6'da silinen eski yol — `planScenes` — bir nesne 2 kez kullanılırsa zorla başkasına atlardı.)

Bu iki kural yüzünden bazen cümleyle hiç ilgisi olmayan bir nesne sahneye giriyor.

### d) Çizimin kendisi
`src/whiteboard/scenes.py` — her nesne **elle yazılmış sabit koordinat listesi**. Örnek:

```python
def scene_ice():
    top   = [(420, 700), (660, 640), (820, 720), (580, 790)]
    left  = [(420, 700), (580, 790), (580, 1080), (420, 990)]
    right = [(580, 790), (820, 720), (820, 1010), (580, 1080)]
    return [_fill_poly(top, (214,238,248)), _poly(top) @ BLACK 12, ...]
```

Yani çizim = elips / dikdörtgen / çokgen / bezier noktaları. Renderer bu noktaları sırayla
"kalem darbesi" gibi çizer, her darbeye 2 px titreşim (`_jitter`) ekler, el sprite'ı darbe ucunu
takip eder. **Nesne şekli sabit**; sadece konum/boyut/renk sırası değişir.

Sonuç: sahne = sayfaya serpiştirilmiş 1-3 **genel simge**. Tek bir "kompozisyon" (ör. bir
insanın buzu eritmesi) hiç üretilmiyor, çünkü katalogda böyle bir sahne yok.

## 3. Görsel üretimi yolu (kaliteli olan)

`IMAGE_PROVIDER=gemini|openai|custom` ise:
1. `ScriptAgent` her sahneye `image_prompt` yazar (cümledeki nesneler + olay).
2. `ImageAgent` (Imagen / gpt-image-1 / kendi API'n) → `images/scene_XX.png`.
3. `ImageSceneRenderer` görseli kontur + renk katmanına ayırır; kontur sahne süresinin %68'inde
   yukarıdan aşağıya maskeyle açılır (el kalemi sınırı takip eder), kalan %24'te renk fırçayla dolar.
4. Görsel üretilemezse o sahne katalog yoluna düşer (video durmaz).

Bu yol kod olarak hazır ve test edildi; **tek eksik API anahtarı**.

## 4. Kalan karar: hangi görsel sağlayıcı?

İki yol hazır, seçim maliyet/kalite meselesi. (v5 ile script ve doğrulama katmanı ikisinde de aynı.)

| Yol | Anahtar/kurulum | Kalite | Maliyet | Durum |
|---|---|---|---|---|
| **A. Imagen / gpt-image** | `GEMINI_API_KEY` / `OPENAI_API_KEY` | Yüksek — cümleye özel illüstrasyon | ~$0.02-0.05/görsel → video başına ~$0.3-0.7 | **kod hazır** |
| **B. Yerel difüzyon** (Flux schnell / SDXL) | Model indirme | Yüksek-orta | Ücretsiz | kurulmadı |
| **C. Prosedürel DSL** (LLM stroke üretsin) | Yok | Orta | Ücretsiz | kurulmadı |
| **D. Kataloğu büyütmek** | — | Düşük | — | çıkmaz sokak (denendi) |

Eski karşılaştırma tablosu (referans olsun diye):

| Yol | Anahtar/kurulum | Kalite | Maliyet | Emek |
|---|---|---|---|---|
| **A. Hazır (Imagen / gpt-image)** | `GEMINI_API_KEY` veya `OPENAI_API_KEY` | Yüksek — cümleye özel illüstrasyon | ~$0.02-0.05 / görsel → video başına ~$0.3-0.7 | Sıfır (kod hazır) |
| **B. Yerel difüzyon** (Flux.1-schnell / SDXL, ComfyUI veya mflux) | Model indirme, Python | Yüksek-orta | Ücretsiz | Orta; 8-12 GB VRAM, CPU'da yavaş |
| **C. Prosedürel "çizim DSL"i** — LLM doğrudan stroke/path JSON'u üretsin | Yok | Orta; stil korunur ama şekiller kaba | Ücretsiz | Yüksek: şema + doğrulayıcı + onarım döngüsü |
| **D. Kataloğu büyütmek** | — | Düşük | Ücretsiz | **Çıkmaz sokak** (denendi, reddedildi) |

C seçeneği teknik olarak şöyle olurdu: modele `{"strokes":[{"pts":[[0.1,0.2],...],"color":"black","width":8}]}`
gibi 0-1 normalize koordinat ürettirilir; `render.py` bunları `SceneRenderer`'a verir. Risk:
7B yerel model koordinat üretmede zayıf → şekiller tanınmaz; büyük model + katı şema + 2-3 kez
onarım gerekir.

## 5. Claude'a yapıştırılacak brief

```
Türkçe YouTube Shorts üreten bir Node.js + Python hattım var. Sorun: sahnelerdeki çizimler
cümleyi anlatmıyor, sayfaya serpiştirilmiş genel simgeler gibi duruyor.

Mimari:
1) src/agents/TrendAgent.js — konu seçer (Google Trends TR + RSS, geçmiş tekrarını engeller).
2) src/agents/ScriptAgent.js — 30-45 sn senaryo; her sahne {narration, image_prompt}.
3) src/agents/ImageAgent.js — IMAGE_PROVIDER varsa sahne başına PNG üretir
   (openai: gpt-image-1, gemini: imagen-3.0-generate-002, custom: POST {prompt}).
4) src/agents/WhiteboardVideoAgent.js:468 planCompositions() — görsel yoksa LLM'e
   "katalogdan 1-3 nesne seç" dedirtir. Katalog = 57 sabit doodle (SCENE_HINTS, satır 26).
   Yedek: SCENE_KEYWORDS alt-dizgi eşleşmesi (scoreScenes), sonra pickAnchor, sonra 'question'/'book'.
   Ek olarak art arda aynı nesne gelirse relatedScene ile zorla değiştirilir (rastgele görünüm).
5) src/whiteboard/scenes.py — her doodle elle yazılmış sabit koordinat listesi
   (elips/dikdörtgen/çokgen/bezier), 1080x1920 tuval.
6) src/whiteboard/render.py — SceneRenderer stroke'ları sırayla çizer, _jitter ile 2px titreşim,
   el sprite'ı kalem ucunu izler; ImageSceneRenderer ise üretilen PNG'yi kontur+renk katmanına
   ayırıp maske ile açar (LINE_PHASE=0.68, COLOR_PHASE=0.24), autocrop_white ile kenar boşluğu kırpar.
7) Ses: edge-tts (tr-TR-AhmetNeural), kelime zamanları SRT'ye; ffmpeg kareleri sesle birleştirir.

Kısıtlarım:
- Ücretli API zorunlu olmamalı; anahtar yoksa sistem çalışmaya devam etmeli (yerel Ollama qwen2.5:7b).
- Stil: beyaz kâğıt, siyah keçeli kalem konturu + sarı/mavi/turuncu sade dolgu, gerçek el kalemi tutuyor.
- Sahne = tek net kompozisyon (cümledeki olay), ekranı doldurmalı, minik ikon değil.
- Windows + Node.js + Python 3.15 + Pillow ortamı.

Şu üç yolu karşılaştır ve somut dosya/plan öner:
A) IMAGE_PROVIDER ile gerçek görsel üretimi (kod hazır) — maliyet/kalite dengesi, hangi model,
   hangi prompt, kaç sahne, önbellek stratejisi, başarısızlık yönetimi.
B) Anahtarsız yerel difüzyon (Flux schnell / SDXL; ComfyUI veya mflux) — Windows'ta kurulum,
   VRAM gereksinimi, sahne başına süre, stil tutarlılığı (aynı seed + stil prompt).
C) LLM'in doğrudan stroke/path JSON'u ürettiği prosedürel DSL — şema tasarımı, doğrulayıcı,
   onarım döngüsü, 7B modelde başarı şansı; hangi model minimum gerekli.

Ayrıca: mevcut katalog yolunu tamamen kaldırmadan "kalite tabanı" nasıl yükseltilir?
(ör. sahne başına nesne sayısı, kompozisyon şablonları, metin etiketi ile birlikte çizim)
Somut kod değişikliği öner, dosya adları ve fonksiyon imzalarıyla.
```
````

## File: src/agents/VisionAgent.js
````javascript
import fs from 'node:fs/promises';
import { log } from '../logger.js';
import { geminiGenerate, geminiKey, resolveGeminiModel } from '../llm/gemini.js';

/**
 * Vision doğrulaması: üretilen görsel cümleyi anlatıyor mu?
 *
 * Desteklenen sağlayıcılar:
 *  - gemini  (GEMINI_API_KEY; model GEMINI_MODEL/VISION_MODEL veya otomatik çözülür)
 *  - openai  (OPENAI_API_KEY, varsayılan model gpt-4o-mini)
 *
 * Anahtar yoksa `isEnabled()` false döner ve doğrulama atlanır; üretim durmaz.
 */

const TIMEOUT_MS = 60000;

function envValue(...names) {
  for (const name of names) {
    const value = process.env[name];
    if (value && String(value).trim()) return String(value).trim();
  }
  return '';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Modelin döndürdüğü serbest metinden JSON'u çıkarır. */
function parseJsonLoose(text) {
  const raw = String(text || '').trim();
  const direct = raw.match(/\{[\s\S]*\}/);
  if (!direct) return null;
  try {
    return JSON.parse(direct[0]);
  } catch {
    return null;
  }
}

export class VisionAgent {
  constructor() {
    const explicit = envValue('VISION_PROVIDER').toLowerCase();
    this.provider = explicit || (envValue('GEMINI_API_KEY', 'GOOGLE_API_KEY') ? 'gemini' : 'openai');
    this.model = envValue('VISION_MODEL', 'GEMINI_MODEL')
      || (this.provider === 'openai' ? 'gpt-4o-mini' : '');
    this.apiUrl = envValue('VISION_API_URL');
    this.enabled = process.env.VISION_CHECK !== '0';
  }

  key() {
    if (this.provider === 'openai') return envValue('OPENAI_API_KEY');
    if (this.provider === 'custom') return envValue('VISION_API_KEY', 'IMAGE_API_KEY');
    return envValue('GEMINI_API_KEY', 'GOOGLE_API_KEY');
  }

  isEnabled() {
    if (!this.enabled) return false;
    // custom: yerel vision sunucusu (Ollama llava vb.) anahtar istemeyebilir
    if (this.provider === 'custom') return Boolean(this.apiUrl);
    return Boolean(this.key());
  }

  statusLine() {
    if (this.isEnabled()) {
      return `Görsel doğrulama açık (${this.provider}/${this.model})`;
    }
    if (!this.enabled) return 'Görsel doğrulama kapalı (VISION_CHECK=0)';
    return 'Görsel doğrulama kapalı: vision anahtarı yok';
  }

  buildQuestion(narration, objects = []) {
    const list = objects.length ? objects.join(', ') : '(belirtilmedi)';
    return [
      'Bu görsel, bir beyaz tahta çiziminin karesidir.',
      `Anlatılması gereken cümle: "${narration}"`,
      `Cümlede geçen ve görselde olması gereken nesneler: ${list}`,
      '',
      'Görselin bu cümleyi ne kadar iyi anlattığını 1-10 arası puanla.',
      'Eksik veya yanlış nesneleri listele.',
      'Yalnızca JSON döndür: {"score": 7, "missing": ["..."], "note": "kısa açıklama"}'
    ].join('\n');
  }

  async geminiVision(base64, question, mimeType = 'image/png') {
    // Model adı emekliye ayrılmış olabilir: çözümleme ve 404 kurtarma gemini.js'te
    const model = this.model || (await resolveGeminiModel());
    const { content } = await geminiGenerate({
      model,
      body: {
        contents: [{
          parts: [
            { text: question },
            { inline_data: { mime_type: mimeType, data: base64 } }
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          // Düşünen modellerde puan JSON'u 300 token'a sığmıyordu (puan hiç gelmiyordu)
          maxOutputTokens: 2048,
          responseMimeType: 'application/json'
        }
      },
      label: 'gemini-vision'
    });
    return parseJsonLoose(content);
  }

  async openaiVision(base64, question) {
    const res = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.key()}`
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.1,
        max_tokens: 300,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: question },
            { type: 'image_url', image_url: { url: `data:image/png;base64,${base64}` } }
          ]
        }]
      })
    });
    if (!res.ok) throw new Error(`OpenAI vision hatası (${res.status}): ${(await res.text()).slice(0, 160)}`);
    const data = await res.json();
    return parseJsonLoose(data?.choices?.[0]?.message?.content);
  }

  /** Kendi vision API'niz: POST {image, question} -> {score, missing, note}. */
  async customVision(base64, question) {
    const res = await fetchWithTimeout(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.key() ? { Authorization: `Bearer ${this.key()}` } : {})
      },
      body: JSON.stringify({ model: this.model, image: base64, question })
    });
    if (!res.ok) throw new Error(`Vision API hatası (${res.status}): ${(await res.text()).slice(0, 160)}`);
    return parseJsonLoose(await res.text());
  }

  /**
   * @param {string|Buffer} image  dosya yolu veya PNG tamponu
   * @returns {Promise<{score:number, missing:string[], note:string}|null>}
   */
  async check(image, narration, objects = []) {
    if (!this.isEnabled()) return null;
    let base64;
    let mimeType = 'image/png';
    try {
      const buffer = Buffer.isBuffer(image) ? image : await fs.readFile(image);
      base64 = buffer.toString('base64');
      // Pollinations JPEG döndürüyor; yanlış mime tipi Gemini'de hataya yol açıyor
      if (buffer[0] === 0xff && buffer[1] === 0xd8) mimeType = 'image/jpeg';
      else if (buffer[0] === 0x89 && buffer[1] === 0x50) mimeType = 'image/png';
      else if (buffer.slice(0, 4).toString() === 'RIFF') mimeType = 'image/webp';
    } catch (err) {
      log('VisionAgent', `Görsel okunamadı: ${err.message}`, 'WARN');
      return null;
    }

    const question = this.buildQuestion(narration, objects);
    try {
      const raw = this.provider === 'openai'
        ? await this.openaiVision(base64, question)
        : (this.provider === 'custom'
          ? await this.customVision(base64, question)
          : await this.geminiVision(base64, question, mimeType));
      if (!raw) return null;
      const score = Number(raw.score);
      return {
        score: Number.isFinite(score) ? Math.max(1, Math.min(10, score)) : 0,
        missing: Array.isArray(raw.missing)
          ? raw.missing.map((item) => String(item).trim()).filter(Boolean).slice(0, 5)
          : [],
        note: String(raw.note || '').slice(0, 140)
      };
    } catch (err) {
      log('VisionAgent', `Doğrulama yapılamadı: ${err.message}`, 'WARN');
      return null;
    }
  }
}
````

## File: src/pipeline/shortPipeline.js
````javascript
/**
 * Tek video üretim hattı: konu → araştırma → senaryo → ses → beyaz tahta video.
 *
 * İki giriş noktası da (CLI `auto-video` ve Telegram/YouTube botu) buradan geçer;
 * böylece ikisi arasında kalite farkı oluşmaz. Adım adım ilerlemeyi `onStep`
 * geri çağrısıyla bildirir (CLI bunları ekrana basar).
 */

import fs from 'node:fs/promises';
import path from 'node:path';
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

export function stamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-` +
    `${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
}

export function slugify(text) {
  return String(text || 'video')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'video';
}

async function audioSeconds(audioPath) {
  try {
    return await getAudioDuration(audioPath);
  } catch {
    return null;
  }
}

/**
 * @param {object} options
 * @param {string|null} options.topic      elle verilen konu (yoksa trend seçer)
 * @param {string} options.category        elle konu için kategori
 * @param {string|null} options.text       elle senaryo metni
 * @param {string[]|null} options.scenes   elle sahne zinciri
 * @param {boolean} options.review         ek LLM inceleme turu
 * @param {string|null} options.workDir    çalışma klasörü (yoksa output/auto/<ts>-<slug>)
 * @param {boolean} options.writeMetadata  youtube_metadata.json yazılsın mı
 * @param {object|null} options.voiceAgent  ses ajanı (test için değiştirilebilir)
 * @param {object|null} options.videoAgent  video ajanı (test için değiştirilebilir)
 * @param {(event: {step: string, data: object}) => void} options.onStep
 * @param {boolean} options.scriptOnly     sadece senaryoyu üret ve dur (ses/render yok)
 */
export async function generateShort({
  topic = null,
  category = null,
  text = null,
  scenes = null,
  review = false,
  workDir = null,
  writeMetadata = true,
  // Test/gömme için dışarıdan ajan verilebilir (varsayılan: gerçek ajanlar)
  voiceAgent = null,
  videoAgent = null,
  onStep = () => {},
  scriptOnly = false
} = {}) {
  const trend = new TrendAgent();
  const scriptAgent = new ScriptAgent();
  const reviewer = new ReviewerAgent();
  const researchAgent = new ResearchAgent();
  const voice = voiceAgent || new VoiceAgent();
  const video = videoAgent || new WhiteboardVideoAgent();
  const timings = {};

  // 1) Konu
  const topicObj = topic
    ? { topic, category: category || 'gündem', popularityScore: 100, source: 'manuel' }
    : await trend.pickDailyTopic();

  const dir = workDir
    || path.join(config.paths.outputDir, 'auto', `${stamp()}-${slugify(topicObj.topic)}`);
  await fs.mkdir(dir, { recursive: true });
  onStep({ step: 'topic', data: { topicObj, workDir: dir } });

  // 2) Senaryo
  let scriptObj;
  if (text) {
    scriptObj = {
      title: topicObj.topic,
      description: text.slice(0, 160),
      tags: [],
      narration: text.replace(/\s+/g, ' ').trim(),
      scenes: [],
      sceneHints: null,
      sceneObjects: null,
      labels: [],
      visualQueries: []
    };
    onStep({
      step: 'manual-text',
      data: {
        narration: scriptObj.narration,
        words: countWords(scriptObj.narration),
        sentences: splitSentences(scriptObj.narration).length
      }
    });
  } else {
    const researchStart = Date.now();
    const research = await researchAgent.research(topicObj.topic);
    timings.research = (Date.now() - researchStart) / 1000;
    onStep({ step: 'research', data: { research, seconds: timings.research } });

    const scriptStart = Date.now();
    scriptObj = await scriptAgent.generateScript(topicObj, '', research);
    timings.script = (Date.now() - scriptStart) / 1000;
    onStep({
      step: 'script',
      data: { script: scriptObj, seconds: timings.script, words: countWords(scriptObj.narration) }
    });
  }

  // İsteğe bağlı ek inceleme turu
  if (!text && review) {
    const reviewStart = Date.now();
    let verdict = await reviewer.reviewScript(scriptObj);
    if (!verdict.approved) {
      log('pipeline', `Reviewer revize istedi: ${verdict.feedback}`);
      scriptObj = await scriptAgent.generateScript(topicObj, verdict.feedback);
      verdict = await reviewer.reviewScript(scriptObj);
      if (!verdict.approved) {
        log('pipeline', `Senaryo onaylanmadı, yine de devam ediliyor: ${verdict.feedback}`, 'WARN');
      }
    }
    timings.review = (Date.now() - reviewStart) / 1000;
    onStep({ step: 'review', data: { verdict, seconds: timings.review } });
  }

  // Sadece senaryo: ses/görsel/render atlanır (metni hızlı denetlemek için)
  if (scriptOnly) {
    const scriptPath = path.join(dir, 'script.json');
    await fs.writeFile(scriptPath, JSON.stringify(scriptObj, null, 2), 'utf8');
    return { workDir: dir, topicObj, script: scriptObj, scriptPath, scriptOnly: true, timings };
  }

  // 3) Ses (zorunlu)
  const voiceStart = Date.now();
  const voiceResult = await voice.synthesize(scriptObj.narration, dir);
  timings.voice = (Date.now() - voiceStart) / 1000;
  const seconds = await audioSeconds(voiceResult.audioPath);
  onStep({
    step: 'voice',
    data: { voiceResult, audioSeconds: seconds, seconds: timings.voice }
  });

  // 4) Video
  const videoStart = Date.now();
  const fileName = `shorts_whiteboard_${stamp()}.mp4`;
  const result = await video.renderShorts({
    audioPath: voiceResult.audioPath,
    srtPath: voiceResult.srtPath,
    narration: scriptObj.narration,
    sceneHints: scriptObj.sceneHints,
    sceneLabels: scriptObj.labels,
    sceneObjects: scriptObj.sceneObjects || null,
    words: voiceResult.words || null,
    topic: topicObj.topic,
    scenes: Array.isArray(scenes) && scenes.length ? scenes : null,
    workDir: dir,
    fileName
  });
  timings.video = (Date.now() - videoStart) / 1000;
  onStep({ step: 'video', data: { result, seconds: timings.video, image: video.image } });

  // 4b) Kalite kontrol (bot akışıyla aynı kontroller; CLI'da ölümcül değil)
  let quality = null;
  if (process.env.QUALITY_CHECK !== '0') {
    try {
      quality = await new QualityAgent().inspect(
        result.videoPath,
        voiceResult.srtPath,
        result.duration ?? seconds
      );
    } catch (err) {
      log('Pipeline', `Kalite kontrolü çalıştırılamadı: ${err.message}`, 'WARN');
    }
    if (quality && !quality.passed) {
      log('Pipeline', `Kalite uyarıları: ${quality.errors.join(' | ')}`, 'WARN');
    }
    onStep({ step: 'quality', data: { quality } });
  }

  // 5) YouTube künyesi
  let metadataPath = null;
  if (writeMetadata) {
    metadataPath = path.join(dir, 'youtube_metadata.json');
    await fs.writeFile(metadataPath, JSON.stringify({
      title: `${scriptObj.title} #shorts`,
      description: scriptObj.description || scriptObj.title,
      tags: scriptObj.tags || []
    }, null, 2), 'utf8');
  }

  return {
    workDir: dir,
    topicObj,
    script: scriptObj,
    voice: voiceResult,
    audioSeconds: seconds,
    video: result,
    quality,
    metadataPath,
    timings
  };
}

export { estimateSeconds };
````

## File: src/whiteboard/subtitles.py
````python
"""Altyazıları (SRT) Pillow ile karelere gömer.

Referans videodaki görünüm: ekranın altında koyu yarı saydam kutu,
beyaz kalın yazı, en fazla iki satır, ortalanmış.

ASS/libass'a ve font kurulumuna ihtiyaç duymaz; ffmpeg sadece kareleri
birleştirmek için kullanılır.
"""

import os
import re

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:  # pragma: no cover - kullanıcıya anlaşılır mesaj
    raise SystemExit(
        "Pillow kurulu değil. Kurulum: python -m pip install -r requirements.txt"
    ) from None

SRT_TIME = re.compile(r"(\d{2}):(\d{2}):(\d{2})[,.](\d{3})")

FONT_CANDIDATES = [
    os.environ.get("WHITEBOARD_FONT", ""),
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
]


def find_font(size):
    for path in FONT_CANDIDATES:
        if path and os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    # Hiçbiri yoksa Pillow'un gömülü fontu (küçük olur ama çalışır)
    return ImageFont.load_default()


def _seconds(match):
    h, m, s, ms = match.groups()
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0


def parse_srt(srt_text):
    """SRT metnini [(start, end, text), ...] listesine çevirir."""
    cues = []
    for block in re.split(r"\r?\n\s*\r?\n", srt_text.strip()):
        lines = [ln for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue
        time_idx = next((i for i, ln in enumerate(lines) if "-->" in ln), None)
        if time_idx is None:
            continue
        start_s, end_s = [p.strip() for p in lines[time_idx].split("-->")]
        m1, m2 = SRT_TIME.search(start_s), SRT_TIME.search(end_s)
        if not m1 or not m2:
            continue
        text = " ".join(lines[time_idx + 1:]).strip()
        text = re.sub(r"<[^>]+>", "", text)  # <i> gibi etiketleri temizle
        if text:
            cues.append((_seconds(m1), _seconds(m2), text))
    return cues


def _wrap(draw, text, font, max_width):
    words = text.split()
    lines, current = [], ""
    for word in words:
        trial = f"{current} {word}".strip()
        if draw.textlength(trial, font=font) <= max_width or not current:
            current = trial
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def _norm_word(word):
    """Karşılaştırma için kelimeyi sadeleştirir (noktalama ve büyük/küçük harf)."""
    return re.sub(r"[^\wçğıöşüÇĞİÖŞÜ]", "", str(word)).lower()


def attach_word_timings(cues, words):
    """SRT ipuçlarını TTS kelime zamanlarıyla eşleştirir.

    cues: [(start, end, text), ...]
    words: [{"word"/"text": ..., "start": float, "end": float}, ...]

    Dönüş: [(start, end, text, [(word, w_start, w_end), ...])]
    Eşleşme oranı düşükse (kelimeler farklıysa) o ipucu için karaoke kapalı kalır.
    """
    if not words:
        return [(s, e, t, []) for s, e, t in cues]

    normalized = []
    for item in words:
        text = item.get("word") or item.get("text") or ""
        key = _norm_word(text)
        if not key:
            continue
        try:
            normalized.append((key, float(item.get("start", 0.0)), float(item.get("end", 0.0))))
        except (TypeError, ValueError):
            continue

    out = []
    cursor = 0
    for start, end, text in cues:
        tokens = [tok for tok in text.split() if tok.strip()]
        keys = [_norm_word(tok) for tok in tokens]
        # Cümle başını zaman çizelgesinde bul (kaymayı tolere et)
        begin = cursor
        found = None
        for i in range(max(0, cursor - 3), min(len(normalized), cursor + 60)):
            if i < len(normalized) and keys and normalized[i][0] == keys[0]:
                found = i
                break
        if found is not None:
            begin = found

        timed = []
        idx = begin
        matched = 0
        for token, key in zip(tokens, keys):
            if not key:
                timed.append((token, None, None))
                continue
            # 2 kelime ileriye kadar tolerans (TTS farklı bölebilir)
            hit = None
            for j in range(idx, min(len(normalized), idx + 3)):
                if normalized[j][0] == key:
                    hit = j
                    break
            if hit is None:
                timed.append((token, None, None))
                continue
            timed.append((token, normalized[hit][1], normalized[hit][2]))
            idx = hit + 1
            matched += 1

        ratio = matched / max(1, len([k for k in keys if k]))
        if ratio < 0.6:
            timed = []
        else:
            cursor = idx
        out.append((start, end, text, timed))
    return out


class SubtitleRenderer:
    """Kare üzerine altyazı çizer; font nesnesini bir kez yükler."""

    HIGHLIGHT = (242, 183, 5, 235)   # sarı marker (kapakla aynı renk)

    def __init__(self, cues, width, height, words=None):
        self.width = width
        self.height = height
        self.font = find_font(int(width * 0.048))
        self.line_gap = int(width * 0.014)
        self.max_text_width = int(width * 0.80)
        self.pad_x = int(width * 0.030)
        self.pad_y = int(width * 0.018)
        self.bottom_margin = int(height * 0.075)
        # Kelime zamanları varsa karaoke (aktif kelime vurgusu) açılır
        self.cues = attach_word_timings(cues, words) if words else [
            (s, e, t, []) for s, e, t in cues
        ]
        self.karaoke = any(c[3] for c in self.cues)

    def cue_at(self, t):
        for cue in self.cues:
            if cue[0] <= t <= cue[1]:
                return cue
        return None

    def text_at(self, t):
        cue = self.cue_at(t)
        return cue[2] if cue else None

    # --------------------------------------------------- kelime yerleşimi

    def _layout(self, draw, tokens):
        """Kelimeleri en fazla 2 satıra yerleştirir; (satırlar, konumlar) döner."""
        lines = []
        current = []
        current_w = 0.0
        space = draw.textlength(" ", font=self.font)
        for token in tokens:
            width = draw.textlength(token, font=self.font)
            if current and current_w + space + width > self.max_text_width:
                lines.append(current)
                current = [(token, width)]
                current_w = width
            else:
                current_w = current_w + (space if current else 0) + width
                current.append((token, width))
        if current:
            lines.append(current)
        return lines[:2], space

    def draw(self, frame, t):
        cue = self.cue_at(t)
        if not cue:
            return frame
        _start, _end, text, timed = cue

        draw = ImageDraw.Draw(frame, "RGBA")
        space = draw.textlength(" ", font=self.font)

        positioned = []   # (token, x, row, width, w_start, w_end)
        plain_lines = []
        karaoke = False

        if timed:
            tokens = [tok for tok, _ws, _we in timed]
            widths = [draw.textlength(tok, font=self.font) for tok in tokens]
            # 2 satıra sığıyor mu?
            lines, used_space = self._layout(draw, tokens)
            covered = sum(len(line) for line in lines)
            if covered == len(tokens):
                karaoke = True
                timing = [(ws, we) for _tok, ws, we in timed]
                index = 0
                for row, line in enumerate(lines):
                    total = sum(w for _tok, w in line) + space * (len(line) - 1)
                    x = (self.width - total) / 2
                    for tok, w in line:
                        ws, we = timing[index]
                        positioned.append((tok, x, row, w, ws, we))
                        x += w + space
                        index += 1
                plain_lines = ["" for _ in lines]
            else:
                timed = []

        if not karaoke:
            plain_lines = _wrap(draw, text, self.font, self.max_text_width)
            if len(plain_lines) > 2:
                plain_lines = _wrap(draw, " ".join(plain_lines), self.font,
                                    int(self.max_text_width * 1.08))[:2]

        line_h = self.font.size + self.line_gap
        rows = len(plain_lines) if plain_lines else max(1, max((p[2] for p in positioned), default=0) + 1)
        box_h = line_h * rows + self.pad_y * 2

        if karaoke:
            row_widths = []
            for row in range(rows):
                widths_row = [p[3] for p in positioned if p[2] == row]
                if widths_row:
                    row_widths.append(sum(widths_row) + space * (len(widths_row) - 1))
            content_w = max(row_widths or [0])
        else:
            content_w = max((draw.textlength(ln, font=self.font) for ln in plain_lines), default=0)
        box_w = min(content_w + self.pad_x * 2, self.width - int(self.width * 0.06))

        x_box = (self.width - box_w) / 2
        y_box = self.height - self.bottom_margin - box_h

        # Koyu yarı saydam kutu (referanstaki gibi)
        draw.rounded_rectangle(
            [x_box, y_box, x_box + box_w, y_box + box_h],
            radius=int(self.pad_y * 0.6),
            fill=(32, 32, 32, 165)
        )

        if not karaoke:
            y = y_box + self.pad_y
            for line in plain_lines:
                line_w = draw.textlength(line, font=self.font)
                draw.text(((self.width - line_w) / 2, y), line, font=self.font,
                          fill=(255, 255, 255, 255))
                y += line_h
            return frame

        # 1) aktif kelimenin arkasına sarı vurgu
        for _tok, x, row, w, w_start, w_end in positioned:
            if w_start is None or w_end is None or not (w_start <= t <= w_end):
                continue
            y = y_box + self.pad_y + row * line_h
            pad = int(self.font.size * 0.10)
            draw.rounded_rectangle(
                [x - pad, y - pad * 0.35, x + w + pad, y + self.font.size + pad * 0.85],
                radius=int(self.font.size * 0.16),
                fill=self.HIGHLIGHT
            )
            break

        # 2) kelimeler; vurgulu olan koyu renkte
        for tok, x, row, _w, w_start, w_end in positioned:
            y = y_box + self.pad_y + row * line_h
            active = w_start is not None and w_end is not None and w_start <= t <= w_end
            draw.text((x, y), tok, font=self.font,
                      fill=(20, 20, 20, 255) if active else (255, 255, 255, 255))
        return frame
````

## File: test/customProvider.test.js
````javascript
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Gemini kotası dolduğunda kullanıcı ücretsiz/ucuz bir OpenAI-uyumlu sağlayıcıya
// (Groq, OpenRouter, Cerebras, yerel LM Studio) geçebilsin diye eklendi.

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body)
  };
}

const OK = {
  choices: [{ message: { content: '{"ok":true}' } }]
};

let calls = [];
let script = [];

beforeEach(() => {
  calls = [];
  script = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), body: JSON.parse(options.body || '{}') });
    const next = script.shift();
    if (!next) throw new Error(`beklenmeyen istek: ${url}`);
    return next;
  };
});

function setEnv(overrides = {}) {
  process.env.LLM_PROVIDER = 'groq';
  process.env.LLM_API_KEY = 'test-key';
  process.env.LLM_MODEL = 'llama-3.3-70b-versatile';
  process.env.LLM_RETRIES = '2';
  delete process.env.LLM_API_URL;
  delete process.env.LLM_NO_FALLBACK;
  Object.assign(process.env, overrides);
}

test('groq/özel sağlayıcı hazır URL ile çağrılır (LLM_API_URL gerekmez)', async () => {
  setEnv();
  script = [jsonResponse(OK)];

  const { askLLM } = await import('../src/llm/provider.js?case=custom-url');
  const result = await askLLM({ prompt: 'test', json: true });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls[0].url, 'https://api.groq.com/openai/v1/chat/completions');
});

test('sağlayıcı response_format desteklemezse JSON modu olmadan tekrar dener', async () => {
  setEnv();
  script = [
    jsonResponse({ error: 'response_format is not supported' }, 400),
    jsonResponse(OK)
  ];

  const { askLLM } = await import('../src/llm/provider.js?case=custom-400');
  const result = await askLLM({ prompt: 'test', json: true });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
  assert.ok('response_format' in calls[0].body);
  assert.ok(!('response_format' in calls[1].body));
});

test('429 gelirse bekleyip tekrar dener', async () => {
  setEnv();
  script = [jsonResponse({ error: 'rate limit' }, 429), jsonResponse(OK)];

  const { askLLM } = await import('../src/llm/provider.js?case=custom-429');
  const result = await askLLM({ prompt: 'test', json: true });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
});

test('LLM_MODEL boşsa model listesinden otomatik seçilir', async () => {
  setEnv({ LLM_MODEL: '', LLM_NO_FALLBACK: '1' });
  script = [
    jsonResponse({ data: [{ id: 'whisper-large-v3' }, { id: 'gpt-oss-120b' }, { id: 'llama-3.1-8b-instant' }] }),
    jsonResponse(OK)
  ];
  const { askLLM } = await import('../src/llm/provider.js?case=custom-nomodel');
  const result = await askLLM({ prompt: 'test', json: true });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls[0].url, 'https://api.groq.com/openai/v1/models');
  assert.equal(calls[1].body.model, 'gpt-oss-120b', 'ses modeli değil, sohbet modeli seçilmeli');
});

test('LLM_MODEL 404 verirse canlı listeden yeni model seçilip tekrar denenir', async () => {
  // Gerçek olay: llama-3.3-70b-versatile Groq'tan kaldırıldı → 404 model_not_found
  setEnv({ LLM_MODEL: 'llama-3.3-70b-versatile', LLM_NO_FALLBACK: '1' });
  script = [
    jsonResponse({ error: { message: 'The model `llama-3.3-70b-versatile` does not exist', code: 'model_not_found' } }, 404),
    jsonResponse({ data: [{ id: 'llama-3.3-70b-versatile' }, { id: 'openai/gpt-oss-120b' }] }),
    jsonResponse(OK)
  ];
  const { askLLM, currentModel } = await import('../src/llm/provider.js?case=custom-404');
  const result = await askLLM({ prompt: 'test', json: true });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls[1].url, 'https://api.groq.com/openai/v1/models');
  assert.equal(calls[2].body.model, 'openai/gpt-oss-120b');
  assert.equal(currentModel('groq'), 'openai/gpt-oss-120b');
});

test('Ollama akışı (NDJSON) birleştirilir ve JSON ayrıştırılır', async () => {
  process.env.LLM_PROVIDER = 'ollama';
  const lines = [
    { message: { content: '{"scenes":[' } },
    { message: { content: '{"narration":"Bal bozulmaz."}' } },
    { message: { content: ']}' } }
  ];
  const text = `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`;
  const encoder = new TextEncoder();
  let sawStream = null;

  globalThis.fetch = async (url, options = {}) => {
    sawStream = JSON.parse(options.body).stream;
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(text));
        controller.close();
      }
    });
    return { ok: true, status: 200, body, text: async () => text, json: async () => JSON.parse(text) };
  };

  const { askOllama } = await import('../src/llm/ollamaClient.js?case=stream');
  const result = await askOllama({ system: 's', prompt: 'p', json: true });

  assert.equal(sawStream, true, 'ilerleme görünsün diye akış istenmeli');
  assert.equal(result.scenes[0].narration, 'Bal bozulmaz.');
});

test('401 anahtar reddinde parmak izi yazar (değeri sızdırmaz)', async () => {
  setEnv({ LLM_API_KEY: 'gsk_abcdefghij0mb6X', LLM_NO_FALLBACK: '1' });
  script = [jsonResponse({ error: { message: 'Invalid API Key' } }, 401)];

  const { askLLM } = await import('../src/llm/provider.js?case=auth');
  await assert.rejects(
    () => askLLM({ prompt: 'test' }),
    (err) => {
      assert.match(err.message, /anahtar reddedildi/);
      assert.match(err.message, /karakter/);
      assert.ok(!err.message.includes('gsk_abcdefghij0mb6X'), 'anahtarın tamamı yazılmamalı');
      return true;
    }
  );
  assert.equal(calls.length, 1, '401 tekrar denenmez');
});
````

## File: .gitignore
````
node_modules/
.env
output/
data/youtube_token.json
data/system.log
# Python
__pycache__/
*.pyc
````

## File: src/agents/QualityAgent.js
````javascript
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import { log } from '../logger.js';
import { probeMedia, resolveBinaries } from '../utils/ffmpeg.js';

const execFileAsync = promisify(execFile);

export class QualityAgent {
  async inspect(videoPath, srtPath, expectedAudioDuration) {
    const errors = [];

    // 1. Dosya boyutu ve altyazı kontrolü
    const stat = await fs.stat(videoPath).catch(() => null);
    if (!stat || stat.size < 500_000) {
      errors.push('Video dosyası yok veya çok küçük.');
    }

    const srtContent = await fs.readFile(srtPath, 'utf8').catch(() => '');
    if (srtContent.trim().length < 20 || !srtContent.includes('-->')) {
      errors.push('Altyazı (SRT) dosyası boş veya bozuk.');
    }
    // Altyazı parça sayısı cümle sayısıyla uyumlu mu?
    const cueCount = (srtContent.match(/-->/g) || []).length;
    if (cueCount && cueCount < 6) {
      log('QualityAgent', `Altyazı parçası az: ${cueCount} (cümle sayısı beklenirdi)`, 'WARN');
    }

    // 2. Çözünürlük, ses akışı, süre ve ses-görüntü senkron kontrolü
    const info = await probeMedia(videoPath);
    const vStream = info.streams?.find(s => s.codec_type === 'video');
    const aStream = info.streams?.find(s => s.codec_type === 'audio');
    const vDuration = parseFloat(vStream?.duration || info.format?.duration || '0');
    const aDuration = parseFloat(aStream?.duration || '0');

    if (!vStream || vStream.width !== 1080 || vStream.height !== 1920) {
      errors.push(`Çözünürlük 1080x1920 değil (${vStream?.width}x${vStream?.height}).`);
    }
    if (!aStream) {
      errors.push('Videoda ses kanalı yok.');
    }
    // Hedef 30-45 sn (87-128 kelime). 25 sn altı/55 sn üstü kabul edilmez.
    if (vDuration < 25 || vDuration > 55) {
      errors.push(`Süre hedefin dışında: ${vDuration.toFixed(1)}s (hedef 30-45s, kabul 25-55s)`);
    } else if (vDuration < 28 || vDuration > 48) {
      log('QualityAgent', `Süre hedefin biraz dışında: ${vDuration.toFixed(1)}s (hedef 30-45s)`, 'WARN');
    }
    if (Math.abs(vDuration - expectedAudioDuration) > 1.5 || Math.abs(vDuration - aDuration) > 1.5) {
      errors.push(`Ses-görüntü senkron farkı çok yüksek (Video: ${vDuration.toFixed(1)}s, Ses: ${aDuration.toFixed(1)}s).`);
    }

    const { ffmpeg } = await resolveBinaries();

    // 3. Siyah ekran kontrolü
    const { stderr: blackErr } = await execFileAsync(ffmpeg, [
      '-i', videoPath, '-vf', 'blackdetect=d=1.5:pix_th=0.10', '-an', '-f', 'null', '-'
    ]).catch(err => ({ stderr: err.stderr || '' }));

    if (blackErr.includes('black_duration')) {
      errors.push('1.5 saniyeden uzun siyah ekran tespit edildi.');
    }

    // 4. Sessiz ses kontrolü (mean_volume -60dB altındaysa ses boştur)
    const { stderr: volErr } = await execFileAsync(ffmpeg, [
      '-i', videoPath, '-af', 'volumedetect', '-vn', '-f', 'null', '-'
    ]).catch(err => ({ stderr: err.stderr || '' }));

    const volMatch = volErr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    if (volMatch && parseFloat(volMatch[1]) < -55) {
      errors.push(`Ses seviyesi aşırı düşük veya sessiz (${volMatch[1]} dB).`);
    }

    const passed = errors.length === 0;
    log('QualityAgent', passed ? 'Tüm kalite kontrolleri GEÇTİ.' : `Kalite HATALARI: ${errors.join(' | ')}`, passed ? 'INFO' : 'WARN');
    return { passed, errors, duration: vDuration };
  }
}
````

## File: src/agents/ReviewerAgent.js
````javascript
import { askLLM } from '../llm/provider.js';

export class ReviewerAgent {
  async reviewScript(scriptObj) {
    return askLLM({
      system: `Sen titiz bir Türkçe YouTube Shorts editörüsün.
Senaryoda yalnızca anlaşılır ve doğal Türkçe olmalı. Uydurma/anlamsız kelime, başka dil veya şüpheli bilgi görürsen mutlaka reddet.
Tüm ölçütler karşılanmadıkça onay verme.
Sadece JSON döndür.`,
      json: true,
      temperature: 0.3,
      prompt: `Bu senaryoyu incele:

${JSON.stringify(scriptObj, null, 2)}

Değerlendirme kriterleri:
1. İlk 2 saniye dikkat çekiyor mu?
2. Cümleler anlaşılır Türkçe ve kısa mı? (7-18 kelime, yarım cümle yok)
3. Devrik cümle var mı?
4. Anlaşılmaz/uydurma kelime veya şüpheli bilgi var mı? Varsa onaylama ve bunları düzelt.
5. Toplam 130-171 kelime (45-60 saniye) mi?
6. Yapay/AI vibes veriyor mu?
7. Her sahnede visual_prompt var mı ve cümlede anlatılan olayı mı tarif ediyor?

Sadece şu JSON formatında dön:
{"approved": true veya false, "score": 1-10, "feedback": "Ne düzeltilecek — somut ve kısa"}`
    });
  }
}
````

## File: src/agents/VoiceAgent.js
````javascript
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { log } from '../logger.js';

const execFileAsync = promisify(execFile);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TIMING_SCRIPT = path.resolve(HERE, '../whiteboard/tts_timing.py');

function vttToSrt(vttContent) {
  const lines = vttContent.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let index = 1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('-->')) {
      const timeLine = lines[i].replace(/\./g, ',');
      const textLines = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '') {
        textLines.push(lines[i].trim());
        i++;
      }
      if (textLines.length > 0) {
        blocks.push(`${index++}\n${timeLine}\n${textLines.join('\n')}`);
      }
    }
  }
  return blocks.join('\n\n') + '\n';
}

export class VoiceAgent {
  /**
   * edge-tts ile seslendirir.
   *
   * Önce Python kütüphanesi üzerinden kelime zaman damgaları alınır
   * (altyazı ve sahne geçişleri gerçek zamana oturur). Bu yol çalışmazsa
   * eski CLI yoluna düşülür: ses üretilir, altyazı edge-tts'in kendi VTT'sinden gelir.
   */
  async synthesize(narration, workDir) {
    const audioPath = path.join(workDir, 'voice.mp3');
    const vttPath = path.join(workDir, 'subs.vtt');
    const srtPath = path.join(workDir, 'subs.srt');
    const wordsPath = path.join(workDir, 'words.json');
    const textPath = path.join(workDir, 'narration.txt');

    const cleanText = narration.replace(/\s+/g, ' ').trim();
    await fs.writeFile(textPath, cleanText, 'utf8');

    const timing = await this.synthesizeWithTimings(cleanText, { audioPath, wordsPath, srtPath });
    if (timing) return timing;

    // --- yedek yol: CLI (kelime zamanı yok) ---
    try {
      await execFileAsync(config.pythonBin, [
        '-m', 'edge_tts',
        '--voice', config.ttsVoice,
        '--rate', config.ttsRate,
        '--text', cleanText,
        '--write-media', audioPath,
        '--write-subtitles', vttPath
      ], { maxBuffer: 8 * 1024 * 1024 });
    } catch (err) {
      const detail = String(err?.stderr || err?.message || '').trim().slice(0, 300);
      throw new Error(
        `Seslendirme başarısız (${config.pythonBin} -m edge_tts): ${detail}\n` +
        'İnternet bağlantısı ve "python -m pip install edge-tts" kurulumunu kontrol edin.'
      );
    }

    const audioStat = await fs.stat(audioPath).catch(() => null);
    if (!audioStat || audioStat.size < 5000) {
      throw new Error(
        `Ses dosyası oluşmadı veya boş (${audioPath}). ` +
        'edge-tts çıktı vermediyse internet bağlantısını kontrol edin.'
      );
    }
    log('VoiceAgent', `Ses dosyası: ${(audioStat.size / 1024).toFixed(0)} KB (kelime zamanı yok)`);

    const vtt = await fs.readFile(vttPath, 'utf8');
    await fs.writeFile(srtPath, vttToSrt(vtt), 'utf8');
    log('VoiceAgent', `Ses ve altyazı üretildi: ${audioPath}`);

    return { audioPath, srtPath, wordsPath: null, cues: [] };
  }

  /** Python kütüphanesi ile kelime zaman damgalı seslendirme. */
  async synthesizeWithTimings(cleanText, { audioPath, wordsPath, srtPath }) {
    try {
      const { stdout } = await execFileAsync(config.pythonBin, [
        TIMING_SCRIPT,
        '--text-file', path.join(path.dirname(audioPath), 'narration.txt'),
        '--voice', config.ttsVoice,
        '--rate', config.ttsRate,
        '--media', audioPath,
        '--words', wordsPath,
        '--srt', srtPath
      ], { maxBuffer: 16 * 1024 * 1024 });
      const info = JSON.parse(String(stdout).trim().split('\n').at(-1) || '{}');
      if (!info.ok) throw new Error(info.error || 'bilinmeyen hata');

      const audioStat = await fs.stat(audioPath).catch(() => null);
      if (!audioStat || audioStat.size < 5000) {
        throw new Error('ses dosyası boş');
      }

      const payload = JSON.parse(await fs.readFile(wordsPath, 'utf8'));
      log(
        'VoiceAgent',
        `Ses: ${(audioStat.size / 1024).toFixed(0)} KB, ${info.words} kelime zamanı, ` +
        `${info.cues} altyazı parçası.`
      );

      return {
        audioPath,
        srtPath,
        wordsPath,
        cues: payload.cues || [],
        words: payload.words || []
      };
    } catch (err) {
      log(
        'VoiceAgent',
        `Kelime zamanlaması alınamadı (${String(err?.message || err).slice(0, 160)}); ` +
        'CLI yedeğine geçiliyor.',
        'WARN'
      );
      return null;
    }
  }
}
````

## File: src/agents/ResearchAgent.js
````javascript
import { log } from '../logger.js';
import { askLLM } from '../llm/provider.js';
import { splitSentences } from '../utils/text.js';

// Kaynak havuzu: Türkçe ve İngilizce Wikipedia. Anahtar gerekmez.
const WIKI = {
  tr: 'https://tr.wikipedia.org',
  en: 'https://en.wikipedia.org'
};
const TIMEOUT_MS = 12000;
const MAX_SOURCE_CHARS = 2400;
const TARGET_FACTS = 7;

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'LocalAgentTeam/1.0 (whiteboard shorts)' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const TR_STOPWORDS = new Set([
  'neden', 'niçin', 'nasıl', 'nedir', 'ne', 'mi', 'mı', 'mu', 'mü', 'midir', 'mıdır',
  'kaç', 'hangi', 'kim', 'nerede', 'nereden', 'neden', 'kadar', 'için', 'ile', 've',
  'bir', 'bu', 'şu', 'o', 'çok', 'daha', 'en', 'gibi', 'olan', 'olur', 'oldu', 'var',
  'yok', 'değil', 'mi?', 'soru', 'gerçek', 'aslında', 'hakkında', 'sır', 'sırrı',
  'gizem', 'gizemi', 'hikaye', 'hikayesi'
]);

// Türkçe çekim eklerini kabaca atar: "buzun" -> "buz", "suyun" -> "su",
// "ağırdır" -> "ağır", "piramitleri" -> "piramitler"
const TR_SUFFIXES = [
  'dırlar', 'dirler', 'dur', 'dür', 'dır', 'dir', 'tır', 'tir', 'tur', 'tür',
  'nun', 'nün', 'nin', 'nın', 'lar', 'ler', 'dan', 'den', 'tan', 'ten',
  'un', 'ün', 'ın', 'in', 'da', 'de', 'ta', 'te', 'ya', 'ye', 'yi', 'yı', 'yu', 'yü',
  'a', 'e', 'i', 'ı', 'u', 'ü'
];

export function stemTr(word) {
  let stem = String(word || '').toLocaleLowerCase('tr').trim();
  for (const suffix of TR_SUFFIXES) {
    if (stem.length - suffix.length >= 3 && stem.endsWith(suffix)) {
      stem = stem.slice(0, -suffix.length);
      break;
    }
  }
  // Kaynaştırma harfi: "suy" -> "su", "arıy" -> "arı"
  if (stem.length >= 3 && stem.endsWith('y') && /[aeıioöuü]/.test(stem.charAt(stem.length - 2))) {
    stem = stem.slice(0, -1);
  }
  return stem;
}

/** Metni gövdelenmiş kelime kümesine çevirir ("balık" ≠ "bal"). */
function stemSet(text) {
  return new Set(
    String(text || '')
      .toLocaleLowerCase('tr')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 1)
      .map((word) => stemTr(word))
      .filter((word) => word.length >= 2)
  );
}

/** Konudan Wikipedia araması için anahtar kelimeler (soru/süs kelimeleri atılır). */
export function topicKeywords(topic) {
  return [...new Set(
    String(topic || '')
      .toLocaleLowerCase('tr')
      .replace(/[?!.:;,]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 1 && !TR_STOPWORDS.has(word))
      .map((word) => stemTr(word))
      .filter((word) => word.length >= 2)
  )];
}

export function buildSearchQuery(topic) {
  const keywords = topicKeywords(topic);
  return keywords.slice(0, 4).join(' ') || String(topic || '').trim();
}

/**
 * Madde/özet konuyla gerçekten ilgili mi? 0-1 arası örtüşme puanı.
 * Kelime gövdeleri karşılaştırılır: "bal" ile "balık" eşleşmez (yanlış madde riski).
 */
export function relevanceScore(topic, text) {
  const keywords = topicKeywords(topic);
  if (!keywords.length) return 0;
  const stems = stemSet(text);
  const hits = keywords.filter((keyword) => stems.has(keyword));
  return hits.length / keywords.length;
}

/**
 * Arama sonuçlarından konuya en uygun maddeyi seçer.
 * İlk sonucu körlemesine almak tehlikeli: "Buzun sırrı ne?" sorgusu
 * "Mehmed Selim Sırrı Paşa" maddesine gidebiliyor (kelime tesadüfü).
 * Kural: konunun ANA kelimesi (ilk anahtar) başlıkta/özet parçasında geçmeli.
 */
export function pickBestArticle(topic, candidates, minScore = 0.34) {
  const keywords = topicKeywords(topic);
  const primary = keywords[0] || '';
  let best = null;
  for (const candidate of candidates || []) {
    const title = String(candidate.title || '');
    const haystack = `${title} ${candidate.snippet || ''}`;
    const titleStems = stemSet(title);
    const primaryHit = primary ? stemSet(haystack).has(primary) : false;
    const score = relevanceScore(topic, haystack);
    // Ana kelime başlıkta geçiyorsa ekstra güven
    const total = score + (primary && titleStems.has(primary) ? 0.15 : 0);
    if (!primaryHit) continue;
    if (total < minScore) continue;
    if (!best || total > best.score) best = { ...candidate, score: total };
  }
  return best;
}

/** Wikipedia aramasında ilk N adayı özetiyle döner. */
async function findCandidates(host, query, limit = 5) {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: String(limit),
    srprop: 'snippet',
    format: 'json',
    origin: '*'
  });
  const data = await fetchJson(`${host}/w/api.php?${params.toString()}`);
  return (data?.query?.search || []).map((item) => ({
    title: item.title,
    snippet: String(item.snippet || '').replace(/<[^>]+>/g, ' ')
  }));
}

/** Konuyla ilgili maddeyi seçer; ilgisizse null (yanlış bilgi yazmaktansa hiç yazmamak iyidir). */
async function findArticle(host, topic) {
  const query = buildSearchQuery(topic);
  const minScore = Number(process.env.RESEARCH_MIN_MATCH || 0.34);
  const candidates = await findCandidates(host, query);
  const best = pickBestArticle(topic, candidates, minScore);
  if (best) {
    log('ResearchAgent', `Madde eşleşti: "${best.title}" (uygunluk ${(best.score * 100).toFixed(0)}%)`);
    return best.title;
  }
  if (candidates.length) {
    log(
      'ResearchAgent',
      `Konuyla ilgili madde yok; en yakın sonuç "${candidates[0].title}" yeterince alakalı değil.`,
      'WARN'
    );
  }
  return null;
}

/** Maddenin düz metin özetini çeker (ilk N cümle). */
async function articleExtract(host, title, sentences = 12) {
  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts',
    explaintext: '1',
    exsentences: String(sentences),
    titles: title,
    format: 'json',
    origin: '*',
    redirects: '1'
  });
  const data = await fetchJson(`${host}/w/api.php?${params.toString()}`);
  const pages = data?.query?.pages || {};
  const page = Object.values(pages)[0] || {};
  return {
    title: page.title || title,
    extract: String(page.extract || '').replace(/\s+/g, ' ').trim()
  };
}

/** Bir cümlede somut veri var mı? (sayı, yıl, yüzde, özel isim) */
function looksConcrete(sentence) {
  if (/\d/.test(sentence)) return true;
  const words = sentence.split(/\s+/);
  return words.slice(1).some((word) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}/.test(word));
}

function normalize(text) {
  return String(text || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
}

function tokenSet(text) {
  return new Set(
    normalize(text)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 3)
  );
}

/**
 * Modelin uydurduğu bilgiyi ayıklar.
 * Kural: kelimelerin en az %45'i kaynakta geçmeli VE olgudaki sayı/tarihler
 * kaynakta bulunmalı. ("toz şeker yedirmek kanunen yasaldır" gibi uydurmalar
 * 0.30 eşiğiyle geçiyordu.)
 */
function groundedInSource(fact, sourceTokens, sourceNumbers = new Set()) {
  const tokens = tokenSet(fact);
  if (!tokens.size) return false;
  let hits = 0;
  for (const token of tokens) if (sourceTokens.has(token)) hits += 1;
  const overlap = hits / tokens.size;
  if (overlap < Number(process.env.RESEARCH_FACT_OVERLAP || 0.45)) return false;

  const numbers = String(fact).match(/\d+(?:[.,]\d+)?/g) || [];
  for (const raw of numbers) {
    const canonical = raw.replace(/\./g, '').replace(',', '.');
    if (sourceNumbers.size && !sourceNumbers.has(canonical)) return false;
  }
  return true;
}

/**
 * Kaynak metinden somut, doğrulanabilir olgular çıkarır.
 * Model kullanılamazsa cümle seçme yedeği devreye girer.
 */
export async function extractFacts(source, topic = '', limit = TARGET_FACTS) {
  const text = String(source || '').replace(/\s+/g, ' ').trim();
  if (!text) return [];

  const sourceTokens = tokenSet(text);
  const sourceNumbers = new Set(
    (text.match(/\d+(?:[.,]\d+)?/g) || []).map((item) => item.replace(/\./g, '').replace(',', '.'))
  );

  try {
    const raw = await askLLM({
      system:
        'Sen bir araştırma editörüsün. SADECE verilen metindeki bilgileri kullanırsın. ' +
        'Metinde olmayan hiçbir şeyi yazmazsın. Yalnızca JSON döndür.',
      prompt: [
        `Konu: "${topic}"`,
        '',
        'Aşağıdaki kaynak metinden 6-8 SOMUT olgu çıkar.',
        'Kurallar:',
        '- Her olgu TEK bilgi içersin: sayı, yıl, yer, isim veya neden-sonuç.',
        '- Olgu 8-20 kelime olsun, tam cümle olsun.',
        '- Metinde geçmeyen bilgiyi YAZMA (tahmin, genel kültür, yorum yok).',
        '- Soyut ifade yok: "ilginç", "gizemli", "şaşırtıcı" gibi kelimeler kullanma.',
        '',
        'Kaynak metin:',
        text.slice(0, MAX_SOURCE_CHARS),
        '',
        'Yalnızca şu JSON biçimini döndür:',
        '{"facts":["...","..."]}'
      ].join('\n'),
      json: true,
      temperature: 0.2,
      numPredict: 700
    });

    const rawFacts = Array.isArray(raw?.facts) ? raw.facts : [];
    const facts = [];
    let dropped = 0;
    for (const item of rawFacts) {
      const fact = String(item || '').replace(/\s+/g, ' ').trim();
      const words = fact.split(' ').filter(Boolean).length;
      if (words < 5 || words > 26) continue;
      if (!groundedInSource(fact, sourceTokens, sourceNumbers)) {
        dropped += 1;
        continue;
      }
      if (facts.some((other) => normalize(other) === normalize(fact))) continue;
      facts.push(/[.!?]$/.test(fact) ? fact : `${fact}.`);
      if (facts.length >= limit) break;
    }
    if (facts.length >= 3) {
      log(
        'ResearchAgent',
        `Kaynaktan ${facts.length} olgu çıkarıldı${dropped ? `, ${dropped} uydurma elendi` : ''}.`
      );
      return facts;
    }
    if (dropped) log('ResearchAgent', `${dropped} olgu kaynakta bulunmadığı için elendi.`, 'WARN');
  } catch (err) {
    log('ResearchAgent', `Olgu çıkarma modeli kullanılamadı (${err.message}); cümlelerden seçiliyor.`, 'WARN');
  }

  // Yedek: kaynaktaki somut cümleleri seç
  return splitSentences(text)
    .filter((sentence) => {
      const words = sentence.split(' ').filter(Boolean).length;
      return words >= 6 && words <= 26 && looksConcrete(sentence);
    })
    .slice(0, limit);
}

/**
 * Konu hakkında kaynak metin ve doğrulanabilir olgular toplar.
 * Ağ yoksa boş sonuç döner; senaryo bilgi olmadan da yazılabilir.
 */
export class ResearchAgent {
  /** @returns {Promise<{summary:string,title:string,source:string,facts:string[],sources:Array}>} */
  async research(topic) {
    const clean = String(topic || '').trim();
    const empty = { summary: '', title: '', source: '', facts: [], sources: [] };
    if (!clean) return empty;

    if (process.env.RESEARCH_ENABLED === '0') {
      log('ResearchAgent', 'Araştırma kapalı (RESEARCH_ENABLED=0).');
      return empty;
    }

    const collected = [];
    const minScore = Number(process.env.RESEARCH_MIN_MATCH || 0.34);

    // Özet de konuyla örtüşüyor mu? (madde doğru başlıkta ama yanlış konuda olabilir)
    const accept = (lang, host, page) => {
      const haystack = `${page.title} ${page.extract.slice(0, 800)}`;
      const score = relevanceScore(clean, haystack);
      if (score < minScore) {
        log(
          'ResearchAgent',
          `"${page.title}" maddesi konuyla örtüşmüyor (%${(score * 100).toFixed(0)}); atlandı.`,
          'WARN'
        );
        return;
      }
      collected.push({
        lang,
        title: page.title,
        url: `${host}/wiki/${encodeURIComponent(page.title.replace(/\s+/g, '_'))}`,
        text: page.extract
      });
    };

    try {
      // 1) Türkçe Wikipedia
      const trTitle = await findArticle(WIKI.tr, clean);
      if (trTitle) {
        const tr = await articleExtract(WIKI.tr, trTitle);
        if (tr.extract) accept('tr', WIKI.tr, tr);
      }

      // Türkçe madde zayıfsa İngilizce maddeyi de dene
      const short = !collected.length || collected[0].text.length < 400;
      if (short) {
        const enTitle = await findArticle(WIKI.en, clean).catch(() => null);
        if (enTitle) {
          const en = await articleExtract(WIKI.en, enTitle);
          if (en.extract && en.extract.length > 200) accept('en', WIKI.en, en);
        }
      }
    } catch (err) {
      log('ResearchAgent', `Araştırma yapılamadı (${err.message}); senaryo bilgi olmadan yazılacak.`, 'WARN');
      return empty;
    }

    if (!collected.length) {
      log('ResearchAgent', 'Wikipedia maddesi bulunamadı, araştırma atlandı.', 'WARN');
      return { ...empty, sources: [] };
    }

    const summary = collected
      .map((item) => `[${item.lang.toUpperCase()} · ${item.title}]\n${item.text}`)
      .join('\n\n')
      .slice(0, MAX_SOURCE_CHARS);

    // Türkçe kaynak yoksa İngilizce metinden olgu çıkarken Türkçeye çevirmesi istenir.
    const facts = await extractFacts(summary, clean);

    log(
      'ResearchAgent',
      `Araştırma: ${collected.length} kaynak, ${summary.length} karakter, ${facts.length} olgu.`
    );

    return {
      summary,
      title: collected[0].title,
      source: collected[0].url,
      facts,
      sources: collected.map((item) => ({ lang: item.lang, title: item.title, url: item.url }))
    };
  }
}
````

## File: src/llm/ollamaClient.js
````javascript
import { config } from '../config.js';
import { log } from '../logger.js';

// Uzun senaryolar (130+ kelime + JSON alanları) 512 token'a sığmıyordu;
// 900 token 130-140 kelimelik senaryo için yeterli ve daha hızlı.
const DEFAULT_NUM_PREDICT = Number(process.env.OLLAMA_NUM_PREDICT || 900);
// num_gpu tanımlı değilse Ollama kendi karar verir (GPU varsa GPU kullanır).
// Önceden sabit `num_gpu: 0` CPU'ya kilitliyordu ve yavaşlığın ana sebebiydi.
const NUM_GPU = process.env.OLLAMA_NUM_GPU;
// Modeli bellekte tut: her istekte 4.7 GB modelin yeniden yüklenmesini önler.
const KEEP_ALIVE = process.env.OLLAMA_KEEP_ALIVE || '30m';

const TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS || 300_000);   // tek çağrı üst sınırı
const SLOW_MS = Number(process.env.OLLAMA_SLOW_WARN_MS || 90_000);

export async function askOllama({
  system,
  prompt,
  json = false,
  temperature = 0.7,
  numPredict = DEFAULT_NUM_PREDICT
}) {
  const options = {
    temperature,
    num_predict: numPredict
  };
  if (NUM_GPU !== undefined && NUM_GPU !== '') {
    options.num_gpu = Number(NUM_GPU);
  }

  const body = {
    model: config.ollamaModel,
    stream: true,          // ilerlemeyi görebilelim: 5-9 dakikalık bekleyiş sessiz kalmasın
    keep_alive: KEEP_ALIVE,
    options,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: prompt }
    ]
  };
  if (json) body.format = 'json';

  const startedAt = Date.now();
  let res;
  try {
    res = await fetch(`${config.ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (err) {
    const cause = err?.cause?.code || err?.message || err?.name;
    throw new Error(
      `Ollama bağlantı hatası: ${cause} (${config.ollamaUrl}). ` +
      `Ollama açık mı? Tek çağrı süresi ${Math.round(TIMEOUT_MS / 1000)} sn ile sınırlı ` +
      `(OLLAMA_TIMEOUT_MS ile değişir).`
    );
  }

  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    if (res.status === 404) {
      throw new Error(
        `Ollama modeli bulunamadı ("${config.ollamaModel}"). Kurulum: ollama pull ${config.ollamaModel}`
      );
    }
    throw new Error(`Ollama API hatası (${res.status}): ${text}`);
  }

  // NDJSON akışını parça parça oku; kullanıcı yazıldığını görsün
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  let chunks = 0;
  let lastLog = Date.now();
  const reader = res.body?.getReader?.();

  const handleLine = (line) => {
    const text = line.trim();
    if (!text) return;
    try {
      const obj = JSON.parse(text);
      const piece = obj?.message?.content || '';
      if (piece) {
        content += piece;
        chunks += 1;
      }
      if (obj?.error) throw new Error(String(obj.error));
    } catch {
      // Bozuk tek satır tüm yanıtı bozmasın
    }
  };

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let index = buffer.indexOf('\n');
      while (index >= 0) {
        handleLine(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
        index = buffer.indexOf('\n');
      }
      if (Date.now() - lastLog > 5000) {
        const seconds = Math.round((Date.now() - startedAt) / 1000);
        log(`Ollama yazıyor… ${content.length} karakter, ${seconds} sn`);
        lastLog = Date.now();
      }
    }
    handleLine(buffer);
  } else {
    // Akış yoksa tek parça yanıt
    const data = await res.json();
    content = data?.message?.content || '';
  }

  const elapsed = Date.now() - startedAt;
  if (elapsed > SLOW_MS) {
    log(
      `Ollama yanıtı ${(elapsed / 1000).toFixed(0)} sn sürdü — model CPU'da çalışıyor olabilir. ` +
      'Kontrol: OLLAMA_NUM_GPU boş olmalı, ekran kartı sürücüsü/Ollama sürümü güncel mi?',
      'WARN'
    );
  }
  if (chunks) log(`Ollama bitti: ${chunks} parça, ${(elapsed / 1000).toFixed(0)} sn.`);

  const trimmed = content.trim();
  if (!trimmed) throw new Error('Ollama boş yanıt döndürdü');

  if (json) {
    try {
      return JSON.parse(trimmed);
    } catch {
      const match = trimmed.match(/\{[\s\S]*\}/);
      if (match) return JSON.parse(match[0]);
      throw new Error(`Ollama geçerli JSON döndürmedi: ${trimmed.slice(0, 200)}`);
    }
  }
  return trimmed;
}
````

## File: src/config.js
````javascript
import path from 'node:path';
import { loadEnvFile } from './utils/envLoad.js';

// .env'i kendimiz yükleriz: dotenv değerleri olduğu gibi alır, biz ise
// sondaki nokta/boşluğu temizleriz (Groq 401'inin sebebi buydu). Zaten
// yüklendiyse tekrar okumaz.
loadEnvFile({ quiet: true });

// dotenv yalnızca .env kolaylığı sağlar. Bağımlılıklar kurulu değilse
// (ör. sadece beyaz tahta demosunu denemek isteyen kullanıcı) süreç
// çökmemeli; ortam değişkenleri doğrudan kullanılır.
try {
  const dotenv = await import('dotenv');
  (dotenv.default ?? dotenv).config({ override: false });
} catch {
  console.warn(
    '[config] dotenv bulunamadı, .env yüklenmedi. Önce `npm install`, ' +
    'sonra `npm run env:init` ile .env dosyasını oluşturun.'
  );
}

export const config = {
  ollamaUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'qwen2.5:7b',
  prepareCron: process.env.PREPARE_CRON || '30 19 * * *',
  telegramHour: Number(process.env.TELEGRAM_HOUR ?? 19),
  telegramMinute: Number(process.env.TELEGRAM_MINUTE ?? 55),
  publishHour: Number(process.env.PUBLISH_HOUR ?? 20),
  publishMinute: Number(process.env.PUBLISH_MINUTE ?? 0),
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  youtube: {
    clientId: process.env.YOUTUBE_CLIENT_ID || '',
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET || '',
    redirectUri: process.env.YOUTUBE_REDIRECT_URI || 'http://localhost:3000/oauth2callback',
    privacyStatus: process.env.YOUTUBE_PRIVACY_STATUS || 'unlisted',
    tokenPath: path.resolve('data/youtube_token.json')
  },
  ttsVoice: process.env.TTS_VOICE || 'tr-TR-AhmetNeural',
  // edge-tts hızı: +20% Türkçe için doğal, 30-45 sn hedefi buna göre
  ttsRate: process.env.TTS_RATE || '+20%',
  pythonBin: process.env.PYTHON_BIN || 'python',
  paths: {
    dataDir: path.resolve('data'),
    outputDir: path.resolve('output'),
    historyFile: path.resolve('data/history.json'),
    logFile: path.resolve('data/system.log')
  }
};
````

## File: src/agents/ImageAgent.js
````javascript
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { log } from '../logger.js';
import { similarity } from '../utils/text.js';

// Hedef videodaki stil: beyaz kâğıt üzerine keçeli kalem çizimi, sade dolgu.
// "no text" kritik: görsel modeller Türkçe yazıyı bozuk üretiyor.
const DEFAULT_STYLE =
  'hand-drawn black marker line art, whiteboard doodle style, one single clear scene, ' +
  'centered composition, large subject filling the frame, pure white background, ' +
  'simple flat marker coloring in yellow #F2B705, blue #3F7FBF and orange #E07B39, ' +
  'uniform thick marker outlines, no thin hatching, no gradients, ' +
  'no text, no letters, no numbers, no words, no watermark, no shading, portrait orientation';

const PROVIDERS = ['openai', 'gemini', 'custom', 'pollinations'];

// Vision doğrulaması bu puanın altındaysa prompt düzeltilip yeniden üretilir.
const VISION_PASS_SCORE = Number(process.env.IMAGE_VISION_PASS || 7);
const MAX_ATTEMPTS = Math.max(1, Number(process.env.IMAGE_MAX_ATTEMPTS || 3));
// İki sahnenin prompt'u bu orandan fazla örtüşürse "aynı görsel" sayılır.
const PROMPT_SIMILARITY_LIMIT = 0.8;

function envValue(...names) {
  for (const name of names) {
    const value = process.env[name];
    if (value && String(value).trim()) return String(value).trim();
  }
  return '';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 90000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sahne başına illüstrasyon üretir (Imagen / gpt-image / kendi API'n).
 *
 * Sıra: prompt kur → üret → vision ile puanla → düşükse eksik nesnelerle
 * yeniden üret (en fazla IMAGE_MAX_ATTEMPTS). Hepsi başarısız olursa `null`
 * döner ve o sahne yerleşik çizim kompozisyonuna düşer.
 */
export class ImageAgent {
  constructor() {
    this.provider = (process.env.IMAGE_PROVIDER || '').toLowerCase().trim();
    this.style = process.env.IMAGE_STYLE_PROMPT || DEFAULT_STYLE;
    this.model = process.env.IMAGE_MODEL || '';
    this.size = process.env.IMAGE_SIZE || '';
    this.apiUrl = process.env.IMAGE_API_URL || '';
    this.apiKey = envValue('IMAGE_API_KEY', 'OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY');
    this.lastRun = { scores: [], attempts: 0, retried: 0, duplicates: 0 };
    // Pollinations ücretsiz katmanı oran sınırlı: 429 gelirse bu süre kadar
    // bekleriz ve sonraki isteklerde de temkinli davranırız.
    this.requestDelayMs = Number(process.env.IMAGE_REQUEST_DELAY_MS || 8000);
    this.penaltyMs = 0;
  }

  keyFor(provider) {
    if (provider === 'openai') return envValue('OPENAI_API_KEY', 'IMAGE_API_KEY');
    if (provider === 'gemini') return envValue('GEMINI_API_KEY', 'GOOGLE_API_KEY', 'IMAGE_API_KEY');
    // pollinations.ai anahtarsız çalışır (ücretsiz, oran sınırlı)
    if (provider === 'pollinations') return 'free';
    return envValue('IMAGE_API_KEY');
  }

  /** Görsel üretimi kullanılabilir mi? */
  isEnabled() {
    if (!PROVIDERS.includes(this.provider)) return false;
    // Ücretsiz, anahtarsız sağlayıcı: kurulum gerektirmez
    if (this.provider === 'pollinations') return process.env.IMAGE_PROVIDER !== '';
    if (this.provider === 'custom') return Boolean(this.apiUrl && this.keyFor('custom'));
    return Boolean(this.keyFor(this.provider));
  }

  statusLine() {
    if (this.isEnabled()) {
      const extra = this.provider === 'pollinations' ? ' — ücretsiz, anahtarsız, oran sınırlı' : '';
      return `Görsel üretimi açık (IMAGE_PROVIDER=${this.provider}${this.model ? `, model=${this.model}` : ''})${extra}`;
    }
    if (this.provider && PROVIDERS.includes(this.provider)) {
      return `Görsel üretimi kapalı: IMAGE_PROVIDER=${this.provider} ama API anahtarı yok`;
    }
    return 'Görsel üretimi kapalı (IMAGE_PROVIDER ayarlanmamış): yerleşik çizimler kullanılacak';
  }

  /**
   * Görsel prompt'u: stil + cümledeki nesneler + sahne tarifi.
   * @param {{description?:string, narration?:string, objects?:string[]}} job
   * @param {{extraObjects?:string[], avoid?:string[]}} options
   */
  buildPrompt(job = {}, { extraObjects = [], avoid = [] } = {}) {
    const subject = String(job.description || job.narration || '').replace(/\s+/g, ' ').trim();
    const objects = [...new Set([...(job.objects || []), ...extraObjects]
      .map((item) => String(item || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean))];

    const parts = [this.style];
    if (subject) parts.push(`Scene: ${subject}`);
    if (objects.length) parts.push(`Must clearly show: ${objects.join(', ')}`);
    if (avoid.length) {
      parts.push(`Different composition from previous scene, avoid repeating: ${avoid.join(', ')}`);
    }
    return parts.join('. ');
  }

  async requestImage(prompt) {
    if (this.provider === 'openai') return this.openaiImage(prompt);
    if (this.provider === 'gemini') return this.geminiImage(prompt);
    if (this.provider === 'pollinations') return this.pollinationsImage(prompt);
    return this.customImage(prompt);
  }

  /**
   * pollinations.ai — anahtarsız, ücretsiz görsel üretimi (Flux tabanlı).
   * GET /prompt/<metin>?width=..&height=..&model=flux&nologo=true&seed=..
   * Ücretsiz katman oran sınırlı: istekler arasında bekleme yapılır.
   */
  async pollinationsImage(prompt) {
    const [w, h] = String(this.size || '1024x1536').split('x').map((n) => parseInt(n, 10));
    const width = Number.isFinite(w) ? w : 1024;
    const height = Number.isFinite(h) ? h : 1536;
    const attempts = Number(process.env.IMAGE_429_RETRIES || 4);

    let lastError = null;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const seed = Math.floor(Math.random() * 1e6);
      const url =
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 1400))}` +
        `?width=${width}&height=${height}&model=${this.model || 'flux'}&nologo=true&seed=${seed}`;

      const res = await fetchWithTimeout(url, { headers: { Accept: 'image/jpeg,image/png' } }, 120_000);

      // Oran sınırı / geçici sunucu hatası: bekle ve aynı isteği tekrarla
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers?.get?.('retry-after') || 0) * 1000;
        const wait = retryAfter || Math.min(60_000, 5000 * 2 ** attempt);
        this.penaltyMs = Math.max(this.penaltyMs, wait);
        log(
          'ImageAgent',
          `Pollinations ${res.status}; ${Math.round(wait / 1000)} sn bekleyip tekrar denenecek ` +
          `(${attempt + 1}/${attempts}). Sonraki isteklerde de bu kadar beklenecek.`,
          'WARN'
        );
        await new Promise((resolve) => setTimeout(resolve, wait));
        lastError = new Error(`Pollinations hatası (${res.status})`);
        continue;
      }

      if (!res.ok) {
        throw new Error(`Pollinations hatası (${res.status}): ${(await res.text()).slice(0, 160)}`);
      }
      const type = res.headers?.get?.('content-type') || '';
      if (!type.startsWith('image/')) {
        throw new Error(`Pollinations görsel döndürmedi (content-type: ${type || 'bilinmiyor'})`);
      }
      // Başarılı istek: cezayı yavaşça azalt
      this.penaltyMs = Math.floor(this.penaltyMs * 0.6);
      return Buffer.from(await res.arrayBuffer());
    }
    throw lastError || new Error('Pollinations görseli üretilemedi');
  }

  async openaiImage(prompt) {
    const res = await fetchWithTimeout('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.keyFor('openai')}`
      },
      body: JSON.stringify({
        model: this.model || 'gpt-image-1',
        prompt,
        n: 1,
        size: this.size || '1024x1536'
      })
    });
    if (!res.ok) throw new Error(`OpenAI görsel hatası (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const b64 = data?.data?.[0]?.b64_json;
    if (!b64) throw new Error('OpenAI yanıtında görsel yok');
    return Buffer.from(b64, 'base64');
  }

  async geminiImage(prompt) {
    const model = this.model || 'imagen-3.0-generate-002';
    const key = this.keyFor('gemini');
    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio: this.size || '3:4' }
        })
      }
    );
    if (!res.ok) throw new Error(`Gemini görsel hatası (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const b64 = data?.predictions?.[0]?.bytesBase64Encoded
      || data?.predictions?.[0]?.image?.bytesBase64Encoded;
    if (!b64) throw new Error('Gemini yanıtında görsel yok');
    return Buffer.from(b64, 'base64');
  }

  /** Kendi ucuz görsel API'niz: POST {prompt} -> {image|b64|url}. */
  async customImage(prompt) {
    const res = await fetchWithTimeout(this.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.keyFor('custom')}`
      },
      body: JSON.stringify({ prompt, size: this.size || '1024x1536' })
    });
    if (!res.ok) throw new Error(`Görsel API hatası (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const b64 = data?.image || data?.b64 || data?.data?.[0]?.b64_json;
    if (b64) return Buffer.from(b64, 'base64');
    const url = data?.url || data?.data?.[0]?.url;
    if (url) {
      const image = await fetchWithTimeout(url);
      if (!image.ok) throw new Error(`Görsel indirilemedi (${image.status})`);
      return Buffer.from(await image.arrayBuffer());
    }
    throw new Error('Görsel API yanıtı anlaşılmadı');
  }

  /**
   * Sahneler için görsel üretir. Vision ajanı verilirse kalite kapısı uygulanır.
   * @param {Array<{description?:string,narration?:string,objects?:string[]}>} jobs
   * @param {string} workDir
   * @param {{vision?: import('./VisionAgent.js').VisionAgent}} options
   * @returns {Promise<Array<string|null>>}
   */
  async generateForScenes(jobs, workDir, { vision = null } = {}) {
    if (!this.isEnabled()) return jobs.map(() => null);

    const imageDir = path.join(workDir, 'images');
    await fs.mkdir(imageDir, { recursive: true });

    const results = [];
    const previousPrompts = [];
    const seenHashes = new Set();
    const scores = [];
    let produced = 0;
    let failed = 0;
    let retried = 0;
    let duplicates = 0;

    for (const [index, job] of jobs.entries()) {
      const filePath = path.join(imageDir, `scene_${String(index + 1).padStart(2, '0')}.png`);
      const existing = await fs.stat(filePath).catch(() => null);
      if (existing && existing.size > 2000) {
        results.push(filePath);
        produced += 1;
        previousPrompts.push(this.buildPrompt(job));
        continue;
      }

      const startedAt = Date.now();
      const similar = previousPrompts
        .filter((prompt) => similarity(prompt, this.buildPrompt(job)) >= PROMPT_SIMILARITY_LIMIT)
        .map((prompt) => prompt.slice(-80));
      const avoid = similar.slice(0, 2);

      let best = null;
      let bestScore = -1;
      let extraObjects = [];
      let attempt = 0;

      while (attempt < MAX_ATTEMPTS) {
        const prompt = this.buildPrompt(job, { extraObjects, avoid });
        if (this.provider === 'pollinations') {
          // Ücretsiz katman: istekler arasında kısa bekleme (varsayılan 1.5 sn)
          const delay = Math.max(this.requestDelayMs, this.penaltyMs);
          if (index > 0 && delay > 0) await new Promise((r) => setTimeout(r, delay));
        }
        try {
          const buffer = await this.requestImage(prompt);
          const hash = crypto.createHash('sha1').update(buffer).digest('hex');
          if (seenHashes.has(hash) && attempt + 1 < MAX_ATTEMPTS) {
            duplicates += 1;
            attempt += 1;
            retried += 1;
            extraObjects = [...new Set([...extraObjects, 'a clearly different angle and different background objects'])];
            log('ImageAgent', `Sahne ${index + 1}: görsel öncekiyle aynı çıktı, yeni kompozisyon isteniyor.`, 'WARN');
            continue;
          }
          seenHashes.add(hash);

          let verdict = null;
          if (vision?.isEnabled()) {
            verdict = await vision.check(buffer, job.narration || job.description || '', job.objects || []);
          }
          const score = verdict?.score ?? null;
          if (score !== null) {
            scores[index] = score;
            log('ImageAgent', `Sahne ${index + 1}: görsel puanı ${score}/10${verdict.missing.length ? `, eksik: ${verdict.missing.join(', ')}` : ''}.`);
          }

          if (best === null || (score !== null && score > bestScore)) {
            best = buffer;
            bestScore = score === null ? 0 : score;
          }

          if (score === null || score >= VISION_PASS_SCORE) break;

          // Puan düşük: eksik nesneleri prompt'a ekleyip yeniden dene
          if (verdict?.missing?.length) extraObjects = [...new Set([...extraObjects, ...verdict.missing])];
          else extraObjects = [...new Set([...extraObjects, 'the main subject larger and clearer, fewer details'])];
          attempt += 1;
          retried += 1;
          if (attempt < MAX_ATTEMPTS) {
            log('ImageAgent', `Sahne ${index + 1}: puan ${score}/10 < ${VISION_PASS_SCORE}, yeniden üretiliyor.`, 'WARN');
          }
        } catch (err) {
          attempt += 1;
          if (attempt >= MAX_ATTEMPTS) {
            failed += 1;
            results.push(null);
            log('ImageAgent', `Sahne ${index + 1} görseli üretilemedi: ${err.message}`, 'WARN');
            break;
          }
          log('ImageAgent', `Sahne ${index + 1} denemesi başarısız (${err.message}), tekrar deneniyor.`, 'WARN');
        }
      }

      if (best) {
        await fs.writeFile(filePath, best);
        results.push(filePath);
        produced += 1;
        previousPrompts.push(this.buildPrompt(job));
        log(
          'ImageAgent',
          `Sahne ${index + 1} görseli hazır (${(best.length / 1024).toFixed(0)} KB, ` +
          `${((Date.now() - startedAt) / 1000).toFixed(1)} sn).`
        );
      } else if (results.length <= index) {
        results.push(null);
      }
    }

    this.lastRun = { scores, attempts: jobs.length, retried, duplicates };
    log(
      'ImageAgent',
      `Görseller: ${produced}/${jobs.length} üretildi` +
      (failed ? `, ${failed} başarısız` : '') +
      (retried ? `, ${retried} yeniden deneme` : '')
    );
    return results;
  }
}
````

## File: src/llm/provider.js
````javascript
/**
   * Tek bir "LLM sağlayıcı" arayüzü.
   * LLM_PROVIDER=ollama | gemini | anthropic
   *
   * Hepsinde imza aynı: { system, prompt, json, temperature, numPredict } -> nesne veya metin.
   *
   * Davranış kuralları:
   *  - Birincil sağlayıcı hata verirse Ollama'ya düşülür (akış durmasın).
   *  - `LLM_NO_FALLBACK=1` ise düşülmez, hata hemen yukarı çıkar: yavaş yerel
   *    modelle 10 dakika beklemek yerine sorunu görmek daha iyi.
   *  - Aynı çalıştırmada bağlantı üst üste `LLM_BREAKER_FAILURES` kez koparsa
   *    sağlayıcı "devre dışı" sayılır; sonraki çağrılar boşuna 3×60 sn beklemez.
   */

  import { config } from '../config.js';
  import { fingerprintSecret } from '../utils/envCheck.js';
  import { askOllama } from './ollamaClient.js';
  import {
    geminiGenerate,
    geminiOutputTokens,
    isGeminiConfigured,
    parseJsonContent,
    resolveGeminiModel
  } from './gemini.js';

  const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
  const ANTHROPIC_VERSION = '2023-06-01';

  /**
   * OpenAI uyumlu ücretsiz/ucuz sağlayıcılar. Hepsi `LLM_API_KEY` + `LLM_MODEL` ile
   * çalışır; URL otomatik gelir. (Groq ve OpenRouter'ın ücretsiz katmanı var,
   * Cerebras ücretsiz kota veriyor, LM Studio/Ollama tamamen yerel.)
   */
  const CUSTOM_PRESETS = {
    groq: 'https://api.groq.com/openai/v1',
    openrouter: 'https://openrouter.ai/api/v1',
    cerebras: 'https://api.cerebras.ai/v1',
    together: 'https://api.together.xyz/v1',
    lmstudio: 'http://127.0.0.1:1234/v1',
    llamacpp: 'http://127.0.0.1:8080/v1'
  };
  const BREAKER_FAILURES = Number(process.env.LLM_BREAKER_FAILURES || 2);

  // Çalıştırma boyunca sağlayıcı sağlığı (dosya ömrü = tek video üretimi)
  const failures = new Map();

  function breakerOpen(provider) {
    return (failures.get(provider) || 0) >= BREAKER_FAILURES;
  }

  function noteFailure(provider) {
    failures.set(provider, (failures.get(provider) || 0) + 1);
  }

  function resetFailures(provider) {
    failures.delete(provider);
  }

  async function askGemini({ system, prompt, json, temperature, numPredict }) {
    const { content, finishReason } = await geminiGenerate({
      body: {
        systemInstruction: { parts: [{ text: system || '' }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          // Düşünme token'ları da bu limite sayılır: 900 gibi düşük değer JSON'u kesiyordu
          maxOutputTokens: geminiOutputTokens(numPredict),
          ...(json ? { responseMimeType: 'application/json' } : {})
        }
      },
      label: 'gemini'
    });

    if (!json) return content;

    try {
      return parseJsonContent(content);
    } catch (err) {
      // MAX_TOKENS ile kesildiyse içerik yarım kalmıştır; yukarıda onarım denendi
      throw new Error(
        `${err.message}${finishReason === 'MAX_TOKENS' ? ' (yanıt MAX_TOKENS ile kesildi)' : ''}`
      );
    }
  }

  /**
   * OpenAI uyumlu sohbet ucu (Groq, OpenRouter, Cerebras, LM Studio, llama.cpp…).
   * Model `response_format` desteklemiyorsa (400) JSON modu olmadan tekrar denenir.
   */
  /**
   * OpenAI uyumlu sağlayıcının taban URL'i (…/v1). `/chat/completions` eklenmiş
   * LLM_API_URL de kabul edilir.
   */
  function customBaseUrl(provider) {
    const base = (process.env.LLM_API_URL || CUSTOM_PRESETS[provider] || '').replace(/\/$/, '');
    return base.replace(/\/chat\/completions$/, '');
  }

  /**
   * Sağlayıcının gerçek model listesi (`GET /models`).
   * Model adları sürekli değişiyor: `llama-3.3-70b-versatile` bir gün 404
   * "does not exist" dönüyor. Tahmin etmek yerine listeyi okuyoruz.
   */
  export async function listProviderModels(provider = activeProvider()) {
    const base = customBaseUrl(provider);
    if (!base) throw new Error('LLM_API_URL tanımlı değil');
    const key = process.env.LLM_API_KEY || '';
    const res = await fetch(`${base}/models`, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(20_000)
    });
    if (!res.ok) {
      throw new Error(`Model listesi alınamadı (${res.status}) — LLM_MODEL'i elle yazın`);
    }
    const data = await res.json();
    const list = data?.data || data?.models || [];
    return list
      .map((item) => (typeof item === 'string' ? item : item?.id || item?.name))
      .filter(Boolean)
      .sort();
  }

  // Metin/JSON üretimine uygun olmayanlar (ses, gömme, görsel, moderasyon…)
  const MODEL_BLOCK = /whisper|tts|guard|embed|rerank|vision|audio|moderation|distil|clip/i;
  // Türkçe + JSON için sırayla tercih: güçlüden hızlıya
  const MODEL_HINTS = [
    /gpt-oss-120b/i,
    /llama-3\.3-70b/i,
    /llama-3\.1-70b/i,
    /qwen3?[^/]*32b/i,
    /kimi-k2/i,
    /llama-4[^/]*maverick/i,
    /mixtral/i,
    /llama-3\.1-8b-instant/i,
    /gemma/i
  ];

  /** Model listesinden sohbet için en uygun olanı seçer. */
  export function pickModel(models = []) {
    const usable = models.filter((id) => !MODEL_BLOCK.test(id));
    for (const hint of MODEL_HINTS) {
      const hit = usable.find((id) => hint.test(id));
      if (hit) return hit;
    }
    return usable[0] || null;
  }

  // 404 sonrası bulunan model bu çalıştırma boyunca hatırlanır
  const resolvedModels = new Map();

  /** Gerçekten kullanılan model (otomatik çözüldüyse o). */
  export function currentModel(provider = activeProvider()) {
    return resolvedModels.get(provider) || process.env.LLM_MODEL || '';
  }

  async function askCustom({ system, prompt, json, temperature, numPredict }) {
    const provider = activeProvider();
    const base = (process.env.LLM_API_URL || CUSTOM_PRESETS[provider] || '').replace(/\/$/, '');
    if (!base) {
      throw new Error(
        `LLM_API_URL tanımlı değil. Örnek: LLM_PROVIDER=groq + LLM_API_KEY=... + LLM_MODEL=llama-3.3-70b-versatile`
      );
    }
    const endpoint = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
    // LLM_MODEL boşsa da çalışır: modeli sağlayıcının listesinden seçeriz.
    let model = process.env.LLM_MODEL || resolvedModels.get(provider) || '';
    if (!model) {
      const models = await listProviderModels(provider).catch((err) => {
        throw new Error(
          `LLM_MODEL tanımlı değil ve model listesi alınamadı (${err.message}). ` +
          `Elle yazın: LLM_MODEL=<sağlayıcının model adı>`
        );
      });
      const pick = pickModel(models);
      if (!pick) throw new Error(`LLM_MODEL tanımlı değil; sağlayıcı ${models.length} model listeledi, uygun olan yok`);
      model = pick;
      resolvedModels.set(provider, model);
      console.warn(`[llm] ${provider}: LLM_MODEL boştu — model listesinden "${model}" seçildi.`);
    }
    const key = process.env.LLM_API_KEY || '';
    const timeoutMs = Number(process.env.LLM_API_TIMEOUT_MS || 60_000);
    const attempts = Number(process.env.LLM_RETRIES || 2);
    const messages = [
      ...(system ? [{ role: 'system', content: system }] : []),
      { role: 'user', content: prompt }
    ];

    let lastError = null;
    let modelSwaps = 1; // model adı yanlışsa bir kez otomatik değiştir
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const body = {
        model,
        messages,
        temperature,
        max_tokens: Math.min(8192, Number(numPredict) || 1200),
        ...(json ? { response_format: { type: 'json_object' } } : {})
      };

      let res;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(key ? { Authorization: `Bearer ${key}` } : {})
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs)
        });
      } catch (err) {
        const cause = err?.cause?.code || err?.message || err?.name;
        lastError = new Error(`Bağlantı hatası (${endpoint}): ${cause}`);
        await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
        continue;
      }

      // Bazı sağlayıcılar response_format'ı desteklemez
      if (res.status === 400 && json) {
        try {
          const text = await res.text();
          if (/response_format|json_object/i.test(text)) {
            delete body.response_format;
            res = await fetch(endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(key ? { Authorization: `Bearer ${key}` } : {})
              },
              body: JSON.stringify(body),
              signal: AbortSignal.timeout(timeoutMs)
            });
          } else {
            throw new Error(`API hatası (400): ${text.slice(0, 200)}`);
          }
        } catch (err) {
          lastError = err;
          continue;
        }
      }

      if (!res.ok) {
        const text = (await res.text()).slice(0, 300);
        // 401 neredeyse her zaman anahtarın kendisi: yanlış/eski anahtar ya da
        // kopyalama kalıntısı. Değeri sızdırmadan parmak izini yaz.
        if (res.status === 401 || res.status === 403) {
          lastError = new Error(
            `API hatası (${res.status}): anahtar reddedildi — LLM_API_KEY: ` +
            `${key ? fingerprintSecret(key) : 'boş'}. ${text}`
          );
          throw lastError;
        }
        // Model adı sağlayıcıda yok (Groq: "does not exist or you do not have access")
        if (res.status === 404 && modelSwaps > 0) {
          modelSwaps -= 1;
          const models = await listProviderModels(provider).catch(() => []);
          const pick = pickModel(models);
          if (pick && pick !== model) {
            console.warn(
              `[llm] ${provider}: "${model}" bulunamadı (404) — canlı listeden "${pick}" seçildi` +
              ` (${models.length} model). .env'deki LLM_MODEL satırını da güncelleyin.`
            );
            model = pick;
            resolvedModels.set(provider, model);
            attempt -= 1;
            continue;
          }
          lastError = new Error(
            `API hatası (404): "${model}" sağlayıcıda yok.` +
            (models.length ? ` Mevcut modeller: ${models.slice(0, 12).join(', ')}` : ' Model listesi alınamadı.')
          );
          lastError.models = models;
          throw lastError;
        }
        lastError = new Error(`API hatası (${res.status}): ${text}`);
        if (res.status === 429 || res.status >= 500) {
          const retryAfter = Number(res.headers?.get?.('retry-after') || 0) * 1000;
          await new Promise((r) => setTimeout(r, retryAfter || Math.min(30_000, 2000 * 2 ** attempt)));
          continue;
        }
        throw lastError;
      }

      const data = await res.json();
      const content = String(data?.choices?.[0]?.message?.content || '').trim();
      if (!content) {
        lastError = new Error('Boş yanıt döndü');
        continue;
      }
      return json ? parseJsonContent(content) : content;
    }
    throw lastError || new Error('Model çağrısı başarısız');
  }

  async function askAnthropic({ system, prompt, json, temperature, numPredict }) {
    const key = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;
    if (!key) throw new Error('ANTHROPIC_API_KEY tanımlı değil');

    let res;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': ANTHROPIC_VERSION
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || ANTHROPIC_MODEL,
          max_tokens: Math.min(8192, Number(numPredict) || 1200),
          temperature,
          system,
          messages: [{ role: 'user', content: prompt }]
        }),
        signal: AbortSignal.timeout(Number(process.env.ANTHROPIC_TIMEOUT_MS || 90_000))
      });
    } catch (err) {
      const cause = err?.cause?.code || err?.message || err?.name;
      throw new Error(`Anthropic bağlantı hatası: ${cause}`);
    }

    if (!res.ok) {
      throw new Error(`Anthropic API hatası (${res.status}): ${(await res.text()).slice(0, 300)}`);
    }

    const data = await res.json();
    const content = (data?.content || [])
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('')
      .trim();

    if (!content) throw new Error('Anthropic boş yanıt döndürdü');
    return json ? parseJsonContent(content) : content;
  }

  export function isCustomProvider(provider = activeProvider()) {
    return provider === 'custom' || Boolean(CUSTOM_PRESETS[provider]);
  }

  export { CUSTOM_PRESETS };

  export function activeProvider() {
    return (process.env.LLM_PROVIDER || 'ollama').trim().toLowerCase();
  }

  /** Bir sağlayıcının bu çalıştırmada kullanılabilir olup olmadığını söyler (doctor/log için). */
  export function providerState(provider = activeProvider()) {
    if (provider === 'ollama') return { usable: true, reason: null };
    if (provider === 'gemini') {
      if (!isGeminiConfigured()) return { usable: false, reason: 'GEMINI_API_KEY yok' };
      if (breakerOpen('gemini')) return { usable: false, reason: 'üst üste bağlantı hatası' };
      return { usable: true, reason: null };
    }
    if (provider === 'anthropic') {
      if (!(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY)) {
        return { usable: false, reason: 'ANTHROPIC_API_KEY yok' };
      }
      if (breakerOpen('anthropic')) return { usable: false, reason: 'üst üste bağlantı hatası' };
      return { usable: true, reason: null };
    }
    if (provider === 'custom' || CUSTOM_PRESETS[provider]) {
      const base = process.env.LLM_API_URL || CUSTOM_PRESETS[provider];
      if (!base) return { usable: false, reason: 'LLM_API_URL yok' };
      if (!process.env.LLM_MODEL) return { usable: false, reason: 'LLM_MODEL yok' };
      if (breakerOpen(provider)) return { usable: false, reason: 'üst üste bağlantı hatası' };
      return { usable: true, reason: null };
    }
    return { usable: false, reason: `bilinmeyen sağlayıcı: ${provider}` };
  }

  export async function askLLM(options) {
    const provider = activeProvider();
    const noFallback = process.env.LLM_NO_FALLBACK === '1';

    if (provider === 'ollama') return askOllama(options);

    if (breakerOpen(provider)) {
      const why = `${provider} bu çalıştırmada ${BREAKER_FAILURES} kez üst üste başarısız oldu`;
      if (noFallback) throw new Error(`${why}; LLM_NO_FALLBACK=1 olduğu için durduruldu.`);
      console.warn(`[llm] ${why}; kalan adımlar Ollama ile yazılacak (yavaş olacak).`);
      return askOllama(options);
    }

    try {
      const result = provider === 'gemini'
        ? await askGemini(options)
        : (provider === 'anthropic' ? await askAnthropic(options) : await askCustom(options));
      resetFailures(provider);
      return result;
    } catch (err) {
      noteFailure(provider);
      if (noFallback) {
        throw new Error(
          `${provider} başarısız: ${err.message} — LLM_NO_FALLBACK=1 olduğu için Ollama'ya düşülmedi.`
        );
      }
      const rest = BREAKER_FAILURES - (failures.get(provider) || 0);
      console.warn(
        `[llm] ${provider} başarısız (${err.message}); Ollama'ya geçiliyor. ` +
        `Bu, yavaş yerel modelle 3-10 dakika sürebilir` +
        `${rest > 0 ? `; ${rest} hatadan sonra bu çalıştırmada tekrar denenmeyecek.` : '.'}`
      );
      return askOllama(options);
    }
  }

  /** Doktor/testler için: bilinen modelleri listeler. */
  export async function listGeminiModels() {
    const model = await resolveGeminiModel();
    return model;
  }

  export { config as llmConfig };
````

## File: src/scripts/whiteboardDemo.js
````javascript
/**
 * Beyaz tahta stilini tek başına denemek için küçük CLI.
 *
 * Örnekler:
 *   node src/scripts/whiteboardDemo.js
 *   node src/scripts/whiteboardDemo.js --text "Bal neden bozulmaz? ..." --srt data/demo.srt
 *   node src/scripts/whiteboardDemo.js --audio output/voice.mp3 --srt output/subs.srt --text "..."
 *
 * Ses dosyası verilmezse video sessiz üretilir (altyazılar yine gömülür).
 */

import '../utils/envBootstrap.js';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { WhiteboardVideoAgent } from '../agents/WhiteboardVideoAgent.js';
import { resolveBinaries } from '../utils/ffmpeg.js';

/** Gerekli araçları (Python + Pillow + ffmpeg) erkenden kontrol eder. */
async function preflight(agent) {
  let python;
  try {
    python = await agent.resolvePython();
  } catch {
    throw new Error(
      'Python 3 bulunamadı. https://www.python.org/downloads/ adresinden kurun ' +
      've kurulumda "Add python.exe to PATH" seçeneğini işaretleyin.'
    );
  }

  try {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    await promisify(execFile)(python, ['-c', 'import PIL']);
  } catch {
    throw new Error(
      `Pillow kurulu değil. Şunu çalıştırın: ${python} -m pip install Pillow`
    );
  }

  try {
    const { ffmpeg } = await resolveBinaries();
    console.log(`ffmpeg: ${ffmpeg}`);
  } catch {
    throw new Error(
      'ffmpeg bulunamadı. Şunu çalıştırın: ' +
      `${python} -m pip install imageio-ffmpeg ` +
      '(veya FFMPEG_PATH ortam değişkenine ffmpeg.exe yolunu yazın).'
    );
  }
}

// Demo metinleri: her çalıştırmada rastgele biri seçilir (hep aynı video çıkmasın).
// Gerçek akış için `npm run auto-video` kullan: trend konusunu kendi bulur.
const SAMPLE_NARRATIONS = [
  // ~137 kelime ≈ 45-50 saniye
  "Mısır'daki bir mezarda üç bin yıllık bal bulundu ve hâlâ yenebilir durumdaydı. " +
  'Bu, balın neden asla bozulmadığını merak ettiriyor. ' +
  'Normalde süt birkaç günde ekşir, ekmek ise küflenir. ' +
  'Balın sırrı, içindeki su miktarının çok az olmasında saklı. ' +
  'Bakteriler su olmadan çoğalamaz, bu yüzden bal onlar için kuru bir çöl gibidir. ' +
  'İkinci sebep ise balın asidik yapısı. ' +
  'Balın pH değeri çoğu bakterinin yaşayamayacağı kadar düşük. ' +
  'Üçüncü sebep, arıların bala eklediği doğal enzimler. ' +
  'Bu enzimler hidrojen peroksit üretir ve mikropları etkisiz hale getirir. ' +
  'Peki bal her koşulda bozulmaz mı? ' +
  'Hayır, bal suya temas ederse fermente olabilir. ' +
  'Bu yüzden balı kuru ve kapalı saklamak gerekir. ' +
  'Kristalleşen bal bozulmuş değildir, sadece şekeri çökelmiştir. ' +
  'Ilık suda bekletmek onu tekrar akıcı hale getirir. ' +
  'Bu sayede bal, yüzyıllar boyunca tazeliğini koruyabilir. ' +
  'Sence mutfağında en uzun dayanan yiyecek hangisi?',

  // ~139 kelime ≈ 45-50 saniye
  'Gökyüzü neden mavidir, hiç merak ettin mi? ' +
  'Güneş ışığı aslında bütün renkleri birlikte taşır. ' +
  'Atmosferdeki moleküller mavi ışığı diğerlerinden çok saçar. ' +
  'Bu saçılma yüzünden gökyüzüne baktığımızda maviyi görürüz. ' +
  'Gün batımında ışık atmosferde daha uzun bir yol alır. ' +
  'Mavi ışık yolda dağılıp gider, geriye kırmızı ve turuncu kalır. ' +
  'Bu yüzden ufuk akşamları kızıl bir renge bürünür. ' +
  'Uzayda ise atmosfer yoktur. ' +
  'Bu yüzden astronotlar gökyüzünü gündüz bile simsiyah görür. ' +
  "Mars'ta atmosfer ince olduğu için gökyüzü kahverengimsi görünür. " +
  "Güneş battığında ise Mars'ta mavi bir parıltı oluşur. " +
  'Gökyüzünün rengi, atmosferin kalınlığına ve tozuna bağlıdır. ' +
  'Bu yüzden her gezegenin gökyüzü farklı bir renktedir. ' +
  'Bilim insanları uzak gezegenlerin rengini simüle edebiliyor. ' +
  'Bu bilgi, teleskoplarla yapılan ölçümlerle doğrulanıyor. ' +
  'Yani gökyüzü dediğimiz şey aslında bir ışık oyunudur. ' +
  'Atmosfer olmasaydı gökyüzü her yerde karanlık olurdu. ' +
  'Sence hangi gezegenin gökyüzünü görmek isterdin?',

  // ~131 kelime ≈ 45 saniye
  'Buz neden bu kadar kaygandır, hiç düşündün mü? ' +
  'Aslında buzu kaygan yapan şey buzun kendisi değildir. ' +
  'Yüzeyinde oluşan çok ince bir su tabakası vardır. ' +
  'Ayak bastığında basınç buzu anında biraz eritir. ' +
  'Bu ince su filmi, ayağınla zemin arasında kaygan bir yastık oluşturur. ' +
  'Kayakçılar bu yüzden buz üzerinde neredeyse sürtünmesiz kayar. ' +
  'Peki hava çok soğuk olduğunda neden daha az kayarız? ' +
  'Çünkü eksi otuz derecede o su tabakası zar zor oluşur. ' +
  'Bilim insanları bu konuyu yüz yıldır tartışıyor. ' +
  'Bazı ölçümler yüzeyde gerçekten sıvı bir katman buluyor. ' +
  'Bu katman, buzun kristal yapısından kaynaklanıyor. ' +
  'Yani buz, göründüğü kadar basit bir madde değildir. ' +
  'Kışın arabanın kapısı da bu yüzden donar. ' +
  'Donmuş kapıyı zorlamak yerine biraz beklemek gerekir. ' +
  'Buz üzerinde yürürken küçük adımlar düşmeyi zorlaştırır. ' +
  'Yola tuz dökmek ise buzu daha da hızlı eritir. ' +
  'Sence en kaygan zemin doğal olarak hangisi?',

  // ~131 kelime ≈ 45 saniye
  "Kahve dünyayı nasıl değiştirdi, hiç düşündün mü? " +
  "Kahve ilk olarak Etiyopya'da keşfedildi. " +
  'Bir çoban, keçilerinin bu meyveyi yedikten sonra hareketlendiğini fark etti. ' +
  "Yemen üzerinden Ortadoğu'ya, oradan da Avrupa'ya yayıldı. " +
  'Kahve çekirdeği aslında bir meyvenin çekirdeğidir. ' +
  "Avrupa'da ilk kahvehaneler hızla buluşma noktası oldu. " +
  'Tüccarlar haberleri, sanatçılar fikirlerini burada paylaştı. ' +
  'Bazı hükümdarlar bu sohbetlerden korkup kahveyi yasakladı. ' +
  'Ama yasaklar işe yaramadı, kahve daha da yayıldı. ' +
  'Kavurma sıcaklığı tadı tamamen değiştirir. ' +
  'Uzmanlar bu yüzden her çekirdek için farklı profil kullanır. ' +
  'Bugün dünyada günde iki milyardan fazla fincan kahve içiliyor. ' +
  'Kahve, sabah rutininin yanında küçük bir ekonomi yarattı. ' +
  'Bir fincan kahvenin arkasında yetiştiriciden baristaya uzun bir yol var. ' +
  'Tek bir fincan için yaklaşık elli çekirdek kullanılıyor. ' +
  'Soğuk demleme yöntemi daha yumuşak bir tat bırakıyor. ' +
  'Kahvenin kokusu bile uyanıklığı bir miktar artırabiliyor. ' +
  'Peki sabah kahven olmasa günün nasıl başlardı?'
];


// Örnekler sırayla döner: her demo bir öncekinden farklı bir konu çıkarır.
// (Son seçim `output/whiteboard-demo/.last-sample` dosyasında tutulur.)
function pickSample(previousIndex = -1) {
  const total = SAMPLE_NARRATIONS.length;
  const index = previousIndex < 0
    ? Math.floor(Math.random() * total)
    : (previousIndex + 1) % total;
  return { index, text: SAMPLE_NARRATIONS[index] };
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-` +
    `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function argValue(name, fallback = null) {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1];
  }
  return fallback;
}

/** Altyazı yoksa cümleleri eşit süreyle bölen basit bir SRT üretir. */
function buildSrt(narration, totalDuration) {
  const sentences = narration
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?…])\s+/)
    .filter(Boolean);

  const totalChars = sentences.reduce((sum, s) => sum + s.length, 0) || 1;
  const fmt = (sec) => {
    const ms = Math.round(sec * 1000);
    const h = String(Math.floor(ms / 3_600_000)).padStart(2, '0');
    const m = String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, '0');
    const s = String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0');
    const r = String(ms % 1000).padStart(3, '0');
    return `${h}:${m}:${s},${r}`;
  };

  let cursor = 0;
  return sentences
    .map((sentence, i) => {
      const duration = Math.max(1.2, (sentence.length / totalChars) * totalDuration);
      const block = `${i + 1}\n${fmt(cursor)} --> ${fmt(cursor + duration)}\n${sentence}\n`;
      cursor += duration;
      return block;
    })
    .join('\n');
}

const LAST_SAMPLE_FILE = '.last-sample';

async function readLastSample(outDir) {
  try {
    const raw = await fs.readFile(path.join(outDir, LAST_SAMPLE_FILE), 'utf8');
    const index = Number.parseInt(raw.trim(), 10);
    return Number.isInteger(index) ? index : -1;
  } catch {
    return -1;
  }
}

async function main() {
  const audioArg = argValue('audio');
  const srtArg = argValue('srt');
  const outDir = path.resolve(argValue('out', path.join(config.paths.outputDir, 'whiteboard-demo')));

  await fs.mkdir(outDir, { recursive: true });

  const textArg = argValue('text');
  let narration = textArg;
  let sampleIndex = -1;
  if (!narration) {
    const previous = await readLastSample(outDir);
    const picked = pickSample(previous);
    narration = picked.text;
    sampleIndex = picked.index;
    await fs.writeFile(path.join(outDir, LAST_SAMPLE_FILE), String(sampleIndex), 'utf8');
    console.log(
      `ℹ️  Rastgele örnek metin #${sampleIndex + 1} kullanıldı ` +
      `(${narration.split(/\s+/).filter(Boolean).length} kelime, ~` +
      `${(narration.split(/\s+/).filter(Boolean).length / 2.9).toFixed(1)} sn).\n` +
      '   Trend konusundan kendi senaryosunu üretmesi için: npm run auto-video\n'
    );
  }
  narration = narration.replace(/\s+/g, ' ').trim();

  console.log(`Çalışma klasörü: ${outDir}`);

  let srtPath = null;
  if (srtArg) {
    srtPath = path.resolve(srtArg);
  } else {
    // edge-tts tr-TR ~2.9 kelime/saniye (TTS_WORDS_PER_SECOND ile uyumlu)
    const estimated = Math.max(6, narration.split(/\s+/).length / 2.9);
    srtPath = path.join(outDir, 'demo.srt');
    await fs.writeFile(srtPath, buildSrt(narration, estimated), 'utf8');
    console.log(`Altyazı üretildi: ${srtPath} (~${estimated.toFixed(1)}s)`);
  }

  const agent = new WhiteboardVideoAgent();
  await preflight(agent);

  if (audioArg) {
    const audioPath = path.resolve(audioArg);
    const exists = await fs.stat(audioPath).then(() => true).catch(() => false);
    if (!exists) throw new Error(`Ses dosyası bulunamadı: ${audioPath}`);
  }

  const fileName = `shorts_whiteboard_${stamp()}.mp4`;
  const { videoPath, duration, frameCount, previewPath, scenes } = await agent.renderShorts({
    audioPath: audioArg ? path.resolve(audioArg) : null,
    srtPath,
    narration,
    // Konu sahnesi (eşleşmeyen cümlelerde kullanılır): metnin ilk cümlesi
    topic: narration.split(/(?<=[.!?…])\s+/)[0] || narration,
    workDir: outDir,
    fileName
  });

  const stat = await fs.stat(videoPath);
  const hash = crypto.createHash('sha1').update(await fs.readFile(videoPath))
    .digest('hex').slice(0, 12);

  console.log(`\n✅ Video hazır: ${videoPath}`);
  console.log(`   Süre: ${duration.toFixed(1)}s | 1080x1920 | ${audioArg ? 'sesli' : 'sessiz'}`);
  console.log(`   Kare: ${frameCount} | Boyut: ${(stat.size / 1024 / 1024).toFixed(1)} MB`);
  console.log(`   SHA1: ${hash}  (her çalıştırmada farklı olur)`);
  console.log(`   Sahneler: ${(scenes || []).join(' → ')}`);
  if (previewPath) console.log(`   Önizleme: ${previewPath}`);
}

main().catch((err) => {
  console.error('❌', err.message);
  process.exit(1);
});
````

## File: src/agents/ManagerAgent.js
````javascript
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { log } from '../logger.js';
import { storage } from '../storage.js';
import { generateShort } from '../pipeline/shortPipeline.js';
import { DeveloperAgent } from './DeveloperAgent.js';
import { QualityAgent } from './QualityAgent.js';
import { TelegramAgent } from './TelegramAgent.js';
import { YouTubeAgent } from './YouTubeAgent.js';

export class ManagerAgent {
  constructor() {
    this.developer = new DeveloperAgent();
    this.quality = new QualityAgent();
    this.telegram = new TelegramAgent();
    this.youtube = new YouTubeAgent();
    this.pendingJob = null;
    this.isPublishing = false;
  }

  startBot() {
    this.telegram.init(async () => {
      await this.publishPendingVideo();
    });
  }

  async prepareDailyVideo() {
    this.telegram.resetDecision();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const workDir = path.join(config.paths.outputDir, dateStamp);
    await fs.mkdir(workDir, { recursive: true });

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        log('ManagerAgent', `Günlük üretim başladı (Deneme ${attempt}/${maxAttempts})`);

        // CLI ile aynı hat: araştırma + çizilebilir senaryo + görsel + vision
        const run = await generateShort({ workDir });

        const qc = await this.quality.inspect(run.video.videoPath, run.voice.srtPath, run.video.duration);
        if (!qc.passed) {
          throw new Error(`Kalite kontrol geçemedi: ${qc.errors.join(', ')}`);
        }

        this.pendingJob = {
          topicObj: run.topicObj,
          scriptObj: run.script,
          videoPath: run.video.videoPath,
          workDir: run.workDir
        };
        log('ManagerAgent', 'Video hazır! Telegram gönderimini bekliyor.');
        return this.pendingJob;
      } catch (err) {
        log('ManagerAgent', `Deneme ${attempt} hatası: ${err.message}`, 'ERROR');
        if (attempt === maxAttempts) {
          const advice = await this.developer.analyzeError(err.message).catch(() => '');
          await this.telegram.notify(
            `❌ Video üretimi ${maxAttempts} denemede başarısız: ${err.message}\n\n🛠 Developer Notu: ${advice.slice(0, 400)}`
          );
        }
      }
    }
    return null;
  }

  async sendToTelegramForApproval() {
    if (!this.pendingJob) return;
    await this.telegram.sendPreview(this.pendingJob.videoPath, this.pendingJob.scriptObj);
  }

  async publishPendingVideo() {
    if (!this.pendingJob || this.isPublishing) return;

    if (this.telegram.decision === 'cancel' || this.telegram.decision === 'postpone') {
      log('ManagerAgent', `Yayın atlandı. Durum: ${this.telegram.decision}`);
      await storage.addRecord({
        topic: this.pendingJob.topicObj.topic,
        status: this.telegram.decision
      });
      this.pendingJob = null;
      return;
    }

    this.isPublishing = true;
    try {
      const { videoId, url } = await this.youtube.uploadVideo(
        this.pendingJob.videoPath,
        this.pendingJob.scriptObj
      );
      await storage.addRecord({
        topic: this.pendingJob.topicObj.topic,
        title: this.pendingJob.scriptObj.title,
        videoId,
        url,
        status: 'published'
      });
      await this.telegram.notify(`✅ Video YouTube'a yüklendi!\n${url}`);
      this.pendingJob = null;
    } catch (err) {
      log('ManagerAgent', `YouTube yükleme hatası: ${err.message}`, 'ERROR');
      await this.telegram.notify(`❌ YouTube yükleme hatası: ${err.message}`);
    } finally {
      this.isPublishing = false;
    }
  }
}
````

## File: src/scripts/doctor.js
````javascript
/**
 * Ortam kontrolü ("doktor").
 *
 * Kurulumdan sonra tek komutla her şeyin yerinde olup olmadığını söyler:
 * doğru klasörde miyiz, Node sürümü yeterli mi, Python paketleri kurulu mu,
 * ffmpeg bulundu mu, Ollama çalışıyor mu, .env var mı?
 *
 *   npm.cmd run doctor
 */

import '../utils/envBootstrap.js';
import { execFile } from 'node:child_process';
import { fingerprintSecret, keyFormatWarning, validateEnvFile } from '../utils/envCheck.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = process.cwd();
const results = [];

function record(ok, label, detail, fix, level) {
  results.push({ ok, label, detail, fix, level: level || (ok ? 'ok' : 'error') });
}

/** Uyarı: sorun değil ama sessizce yanlış çalışmasın diye görünmeli. */
function warn(label, detail, fix) {
  results.push({ ok: true, label, detail, fix, level: 'warn' });
}

async function exists(target) {
  return fs.stat(target).then(() => true).catch(() => false);
}

/** Python'da tek tek paket dener; eksikleri tek satırda toplar. */
async function checkPython(pythonBin) {
  const modules = [
    ['PIL', 'Pillow', 'kare çizimi + kapak'],
    ['edge_tts', 'edge-tts', 'Türkçe seslendirme'],
    ['imageio_ffmpeg', 'imageio-ffmpeg', 'ffmpeg ikilisi (PATH\'te yoksa)']
  ];
  const missing = [];
  let version = null;

  for (const [module, packageName, purpose] of modules) {
    try {
      const { stdout } = await execFileAsync(
        pythonBin,
        ['-c', `import ${module}; print(getattr(${module}, "__version__", "ok"))`],
        { timeout: 20000 }
      );
      if (module === 'PIL') version = `Pillow ${stdout.trim()}`;
    } catch {
      missing.push(`${packageName} (${purpose})`);
    }
  }

  if (missing.length) {
    record(false, 'Python paketleri', `eksik: ${missing.join(', ')}`,
      'python -m pip install -r requirements.txt');
  } else {
    record(true, 'Python paketleri', `tamam (${version || 'Pillow kurulu'})`);
  }
}

async function main() {
  console.log(`\n🩺 Ortam kontrolü — ${root}\n`);

  // 1) Doğru klasör / git deposu
  const isGit = await exists(path.join(root, '.git'));
  record(isGit, 'Git deposu',
    isGit ? 'bu klasör bir klon' : 'bu klasör git deposu değil (ZIP kopyası?)',
    'Doğru klasöre geç (-git ile biten klon) veya yeniden: git clone https://github.com/Selcukseker0/LocalAgentTeamyedek.git');

  // 2) Node sürümü
  const major = Number(process.versions.node.split('.')[0]);
  record(major >= 20, 'Node.js', `v${process.versions.node}`,
    'Node.js 20+ kur: https://nodejs.org');

  // 3) node_modules
  const hasModules = await exists(path.join(root, 'node_modules'));
  record(hasModules, 'npm paketleri',
    hasModules ? 'node_modules var' : 'node_modules yok',
    'npm.cmd install');

  // 4) .env
  const hasEnv = await exists(path.join(root, '.env'));
  record(hasEnv, '.env dosyası',
    hasEnv ? 'var' : 'yok (bot/YouTube anahtarları boş kalır, üretim yine çalışır)',
    'npm.cmd run env:init');

  // 4b) .env içeriği: bozuk sayı, tekrarlanan anahtar, tanınmayan sağlayıcı
  if (hasEnv) {
    const { issues, cleaned } = await validateEnvFile(path.join(root, '.env'));
    const errors = issues.filter((item) => item.level === 'error');
    const warns = issues.filter((item) => item.level !== 'error');
    const detail = issues.length
      ? issues.map((item) => item.message).join(' | ')
      : 'sayısal değerler ve anahtarlar tutarlı';
    if (!errors.length && !warns.length) {
      record(true, '.env içeriği', detail);
    } else if (!errors.length) {
      // Uyarı "✅" görünmesin: sessizce düzeltilmiş olsa da dosya hâlâ kirli.
      warn('.env içeriği', detail, 'Bozuk satırları düzeltin: `notepad .env`');
    } else {
      record(false, '.env içeriği', detail,
        'Bozuk satırları düzeltin: `notepad .env`. Örnek temiz dosya: .env.duzeltilmis');
    }
    // Anahtar biçimi: "gsk_..." beklenirken başka bir şey yapıştırılmış olabilir
    const keyWarn = keyFormatWarning(process.env.LLM_PROVIDER, process.env.LLM_API_KEY);
    if (keyWarn) {
      warn('LLM anahtarı', keyWarn, 'Anahtarı yeniden kopyalayın (başında/sonunda boşluk veya nokta olmasın)');
    }
    if (cleaned.length && !issues.some((item) => item.key && item.message.includes('düzeltildi'))) {
      warn('.env düzeltmesi',
        cleaned.map((item) => `${item.key} (${item.line}. satır): ${item.what}`).join(' | '),
        'Değerler okunurken temizlendi, üretim çalışır; dosyayı da düzeltin');
    }
  }

  // 5) Python + paketler
  const pythonBin = process.env.PYTHON_BIN || 'python';
  try {
    const { stdout } = await execFileAsync(pythonBin, ['--version'], { timeout: 20000 });
    record(true, 'Python', stdout.trim());
    await checkPython(pythonBin);
  } catch {
    record(false, 'Python', `"${pythonBin}" çalıştırılamadı`,
      'python --version çalışıyor mu? Değilse .env içine PYTHON_BIN=tam\\yol\\python.exe yaz.');
  }

  // 6) ffmpeg
  try {
    const { resolveBinaries } = await import('../utils/ffmpeg.js');
    const { ffmpeg } = await resolveBinaries();
    record(true, 'ffmpeg', ffmpeg);
  } catch (err) {
    record(false, 'ffmpeg', err.message, 'pip.cmd install imageio-ffmpeg veya FFMPEG_PATH ayarla');
  }

  // 7) Birincil LLM sağlayıcısı (video başlamadan önce gerçek istek)
  const provider = (process.env.LLM_PROVIDER || 'ollama').trim().toLowerCase();
  const { CUSTOM_PRESETS } = await import('../llm/provider.js');
  const isCustom = provider === 'custom' || Boolean(CUSTOM_PRESETS[provider]);

  if (isCustom) {
    const started = Date.now();
    try {
      const { askLLM, currentModel } = await import('../llm/provider.js');
      await askLLM({ prompt: 'Sadece "ok" yaz.', temperature: 0 });
      const endpoint = process.env.LLM_API_URL || CUSTOM_PRESETS[provider];
      const used = currentModel(provider);
      const note = used && used !== process.env.LLM_MODEL
        ? ` · otomatik seçildi (LLM_MODEL=${process.env.LLM_MODEL || 'boş'} çalışmadı)`
        : '';
      record(true, `LLM (${provider})`, `${used || '?'} · ${endpoint} · ${((Date.now() - started) / 1000).toFixed(1)} sn${note}`);
      if (note) {
        warn('LLM_MODEL satırı', `.env'deki LLM_MODEL (${process.env.LLM_MODEL}) sağlayıcıda yok`,
          `notepad .env → LLM_MODEL=${used}  (ya da boş bırakın, kod her seferinde listeyi okur)`);
      }
    } catch (err) {
      const status = Number((err.message.match(/API hatası \((\d{3})\)/) || [])[1] || 0);
      const keyInfo = `LLM_API_KEY: ${fingerprintSecret(process.env.LLM_API_KEY)} · LLM_MODEL: ${process.env.LLM_MODEL || 'boş'}`;
      let fix;
      if (status === 401 || status === 403) {
        fix = `${keyInfo}. 401 = anahtar geçersiz: console.groq.com/keys üzerinden yenisini al, ` +
          'satırın sonunda boşluk/nokta bırakma.';
      } else if (status === 404) {
        fix = `${keyInfo}. Model adı sağlayıcıda yok. Listeyi gör: npm.cmd run models · ` +
          'ya da LLM_MODEL satırını boş bırakın (kod canlı listeden seçer).';
      } else if (status === 429) {
        fix = `Kota/rate limit (429). Ücretsiz katman sınırı; biraz bekleyin veya başka sağlayıcı ` +
          '(openrouter/cerebras). Gemini kotası ayrı: aistudio.google.com/apikey';
      } else {
        fix = `${keyInfo}. Bağlantı/anahtar/model üçlüsünü kontrol edin. Groq: api.groq.com · ` +
          'OpenRouter: openrouter.ai · LM Studio yerelde: LLM_PROVIDER=lmstudio (anahtar gerekmez)';
      }
      record(false, `LLM (${provider})`, err.message, fix);
      if (err.models?.length) {
        console.log(`   ℹ️  ${provider} model listesi: ${err.models.slice(0, 12).join(', ')}`);
      }
    }
  } else if (provider === 'gemini' || provider === 'anthropic') {
    const started = Date.now();
    try {
      if (provider === 'gemini') {
        const { resolveGeminiModel, geminiGenerate } = await import('../llm/gemini.js');
        const model = await resolveGeminiModel();
        // Küçük ama gerçek istek: bağlantı + anahtar + model adı birlikte sınanır
        await geminiGenerate({
          model,
          body: {
            contents: [{ role: 'user', parts: [{ text: 'Sadece "ok" yaz.' }] }],
            generationConfig: { maxOutputTokens: 2048, temperature: 0 }
          },
          timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 30_000),
          retries: 1,
          label: 'doctor'
        });
        record(true, `Gemini (${provider})`, `${model} · ${((Date.now() - started) / 1000).toFixed(1)} sn`);
      } else {
        const { askLLM } = await import('../llm/provider.js');
        await askLLM({ prompt: 'Sadece "ok" yaz.', temperature: 0 });
        record(true, `Anthropic (${provider})`, `${((Date.now() - started) / 1000).toFixed(1)} sn`);
      }
    } catch (err) {
      const quota = /429|quota|exceeded/i.test(err.message);
      record(
        false,
        `${provider === 'gemini' ? 'Gemini' : 'Anthropic'} (birincil model)`,
        quota
          ? 'Kota doldu (429) — bağlantı çalışıyor, anahtarın ücretsiz kotası bitmiş.'
          : err.message,
        quota
          ? 'Yeni anahtar oluştur (aistudio.google.com/apikey — yeni proje = yeni kota) ya da bekle. ' +
            'Alternatif ücretsiz yol: LLM_PROVIDER=groq + LLM_API_KEY + LLM_MODEL, ' +
            'veya LLM_PROVIDER=ollama (yavaş).'
          : 'İnternet/VPN/güvenlik duvarı; GEMINI_MODEL boş bırakılırsa model otomatik seçilir. ' +
            'Bağlantı yoksa LLM_PROVIDER=ollama yap (yavaş olur) veya LLM_NO_FALLBACK=1 ile hızlı dur.'
      );
    }
  } else {
    record(true, 'LLM sağlayıcısı', 'ollama (yerel model, internet gerekmez)');
  }

  // 8) Ollama
  const ollamaUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  try {
    const started = Date.now();
    const res = await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(2500) });
    const data = await res.json();
    const latency = Date.now() - started;
    const models = (data.models || []).map((m) => m.name);
    const wanted = process.env.OLLAMA_MODEL || 'qwen2.5:7b';
    const hasModel = models.some((name) => name.startsWith(wanted.split(':')[0]));
    const gpuNote = process.env.OLLAMA_NUM_GPU === '0'
      ? ' ⚠️ OLLAMA_NUM_GPU=0 → CPU kilitli, yavaş olur'
      : '';
    record(
      hasModel,
      'Ollama',
      hasModel
        ? `çalışıyor (${latency} ms), ${wanted} bulundu${gpuNote}`
        : `çalışıyor ama "${wanted}" yok (mevcut: ${models.slice(0, 5).join(', ') || 'yok'})`,
      `ollama pull ${wanted}`
    );
    if (hasModel) {
      // Hız ölçümü: 7b CPU'da ~2 tok/s ise tek senaryo çağrısı dakikalar sürer
      const t0 = Date.now();
      try {
        await fetch(`${ollamaUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: wanted,
            stream: false,
            keep_alive: process.env.OLLAMA_KEEP_ALIVE || '30m',
            options: { num_predict: 12, temperature: 0 },
            messages: [{ role: 'user', content: 'Tek kelimeyle yanıtla: hazır' }]
          }),
          signal: AbortSignal.timeout(120_000)
        });
        const ms = Date.now() - t0;
        const perToken = ms / 12;
        const note = perToken > 400
          ? `⚠️ yavaş (~${(perToken / 1000).toFixed(1)} sn/kelime) — GPU kullanılmıyor olabilir`
          : 'hız makul';
        record(perToken <= 400, 'Ollama hızı', `${(ms / 1000).toFixed(1)} sn (12 kelime) · ${note}`,
          'Ekran kartı sürücüsü/Ollama sürümü güncel mi? OLLAMA_NUM_GPU satırını boşalt. ' +
          'Küçük model: ollama pull qwen2.5:3b + OLLAMA_MODEL=qwen2.5:3b');
      } catch {
        record(false, 'Ollama hızı', 'ölçülemedi (ilk yükleme uzun sürüyor olabilir)',
          'Bir kez elle deneyin: ollama run ' + wanted);
      }
    }
  } catch {
    record(false, 'Ollama', `ulaşılamadı (${ollamaUrl})`,
      'Ollama uygulamasını aç veya "ollama serve" çalıştır');
  }

  // Vision: gemini vision, çalışmayan bir anahtara bağlıysa sessizce devre dışı kalır
  if ((process.env.VISION_CHECK ?? '1') !== '0') {
    const visionProvider = (process.env.VISION_PROVIDER || 'gemini').toLowerCase();
    const llmProvider = (process.env.LLM_PROVIDER || 'ollama').toLowerCase();
    const visionKey = process.env.VISION_API_KEY
      || (visionProvider === 'gemini'
        ? (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)
        : (process.env.LLM_API_KEY || process.env.OPENAI_API_KEY));
    if (!visionKey && visionProvider !== 'custom') {
      record(false, 'Görsel doğrulama', `${visionProvider} için anahtar yok`,
        'VISION_CHECK=0 yapın veya VISION_API_KEY yazın');
    } else if (visionProvider === 'gemini' && llmProvider !== 'gemini') {
      record(false, 'Görsel doğrulama',
        'gemini vision seçili ama birincil model ' + llmProvider + ' (Gemini kotası ayrı)',
        'Gemini kotanız doluysa VISION_CHECK=0 yapın veya VISION_PROVIDER=groq + VISION_MODEL=<görsel modeli>');
    } else {
      record(true, 'Görsel doğrulama', `${visionProvider} açık`);
    }
  }

  // Rapor
  let critical = 0;
  let warned = 0;
  for (const item of results) {
    const mark = item.level === 'warn' ? '⚠️ ' : (item.ok ? '✅' : '❌');
    console.log(`${mark} ${item.label}: ${item.detail}`);
    if (item.level === 'warn') {
      warned += 1;
      if (item.fix) console.log(`   → ${item.fix}`);
    } else if (!item.ok) {
      critical += 1;
      if (item.fix) console.log(`   → ${item.fix}`);
    }
  }

  const warningsOnly = results.filter((r) => !r.ok && r.label === '.env dosyası').length;
  console.log('');
  if (critical === 0 && warned === 0) {
    console.log('✅ Her şey hazır. `npm.cmd run auto-video` ile video üretebilirsin.');
  } else if (critical === 0) {
    console.log(`⚠️  ${warned} uyarı var (üretim çalışır). "→" satırlarını düzeltmek iyi olur.`);
  } else if (critical === warningsOnly) {
    console.log('⚠️  Zorunlu bileşenler tamam; sadece .env eksik (bot/YouTube için gerekli).');
  } else {
    console.log(`❌ ${critical} sorun var. Yukarıdaki "→" satırlarını sırayla uygula.`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`\n❌ Kontrol çalıştırılamadı: ${err.message}`);
  process.exit(1);
});
````

## File: src/whiteboard/scenes.py
````python
"""Beyaz tahta (whiteboard) sahne çizim kütüphanesi.

Her sahne, sırayla çizilecek "stroke" (kalem darbesi) listesi döndürür.
Stroke = (noktalar, renk, kalınlık) demeti. Noktalar [(x, y), ...] listesidir.

Koordinatlar 1080x1920 dikey tuval içindir. Çizim alanı kabaca
x: 90-990, y: 250-1450 aralığındadır; alt kısım altyazıya ayrılmıştır.

Bu dosya bilerek basit geometri kullanır: elips, dikdörtgen, çokgen ve
örneklenmiş eğriler. Amaç, referans videodaki gibi "siyah keçeli kalemle
beyaz kâğıda hızlı çizim" hissini Pillow ile yakalamaktır.
"""

import math
import random

W, H = 1080, 1920

BLACK = (20, 20, 20)
HONEY = (232, 176, 32)
HONEY_DARK = (196, 138, 16)
MILK_BLUE = (66, 133, 199)
BREAD = (196, 138, 74)
BREAD_DARK = (120, 72, 32)
GRAY = (120, 120, 120)
GREEN = (76, 156, 96)
RED = (198, 74, 62)
ORANGE = (232, 142, 46)
SKY = (118, 176, 220)

# Sahne kimliği -> Türkçe anahtar kelimeler (ScriptAgent sahne veremezse yedek eşleme)
SCENE_KEYWORDS = {
    "egyptian_vase": ["mısır", "misir", "mezar", "vazo", "antik", "firavun", "tarih", "arkeolog"],
    "honey_pot": ["bal", "tatlı", "tatli", "şeker", "seker", "reçel", "rec el"],
    "coffee": ["kahve", "çekirdek", "cekirdek", "fincan", "bardak", "kafein", "barista", "koku"],
    "lightbulb": ["ampul", "fikir", "icat", "elektrik", "buluş", "bulus", "lamba", "ışık ver"],
    "battery": ["pil", "batarya", "şarj", "sarj", "enerji depolar", "tüken", "tuken"],
    "tree": ["ağaç", "agac", "orman", "oksijen", "yaprak", "doğa", "doga", "kök", "kok sal"],
    "car": ["araba", "otomobil", "trafik", "yol", "sürücü", "surucu", "park", "lastik"],
    "rocket": ["roket", "uzaya", "fırlat", "firlat", "hız", "hiz rekor", "keşif", "kesif"],
    "brain": ["beyin", "düşünce", "dusunce", "hafıza", "hafiza", "öğren", "ogren", "zeka", "unut"],
    "map": ["harita", "konum", "rota", "seyahat", "ülke", "ulke", "şehir", "sehir", "kıta", "kita"],
    "thermometer": ["termometre", "sıcaklık", "sicaklik", "derece", "ateş", "ates", "ısı", "isi", "soğuk", "soguk", "iklim"],
    "milk_bread_honey": ["süt", "sut", "ekmek", "bozul", "bozuk", "gıda", "gida"],
    "water_drop": ["su", "damla", "nem", "ıslak", "islak", "kuruma"],
    "bacteria_honey": ["bakteri", "mikrop", "kurut", "öldür", "oldur", "hastalık", "hastalik"],
    "question": ["neden", "nasıl", "nasil", "soru", "?", "merak"],
    "clock": ["saat", "zaman", "yıl", "yil", "süre", "sure", "dakika"],
    "sun": ["güneş", "gunes", "sıcak", "sicak", "yaz", "ışın", "isin", "parlak"],
    "sky": ["gökyüzü", "gokyuzu", "ufuk", "gündüz", "gunduz", "mavi", "hava"],
    "rainbow": ["gökkuşağı", "gokkusagi", "renk", "spektrum", "ışık", "isik", "tayf"],
    "planet": ["gezegen", "dünya", "dunya", "uzay", "mars", "ay ", "yıldız", "yildiz", "astronot"],
    "heart": ["kalp", "sevgi", "aşk", "ask", "mutlu"],
    "money": ["para", "dolar", "euro", "zengin", "fiyat", "ekonomi"],
    "house": ["ev", "yuva", "oda", "kapı", "kapi"],
    "book": ["kitap", "okul", "ders", "öğren", "ogren", "bilgi"],
    "check": ["doğru", "dogru", "evet", "onay", "başarı", "basari"],
    "cross": ["yanlış", "yanlis", "hayır", "hata", "dur"],
    "bee": ["arı", "ari", "bal", "petek", "doğa", "doga", "çiçek", "cicek"],
    "phone": ["telefon", "uygulama", "sosyal medya", "internet", "ekran", "yapay zeka"],
    "chart": ["grafik", "artış", "artis", "istatistik", "büyüme", "buyume", "oran", "ekonomi"],
    "shield": ["koruma", "güvenlik", "guvenlik", "sağlık", "saglik", "bağışıklık", "bagisiklik"],
    "flame": ["ateş", "ates", "sıcak", "sicak", "enerji", "yangın", "yangin", "ısı", "isi"],
    "factory": ["fabrika", "üretim", "uretim", "sanayi", "kirlilik", "ihracat"],
    "cloud_rain": ["yağmur", "yagmur", "hava", "iklim", "bulut", "kuraklık", "kuraklik"],
    "ice": ["buz", "don", "donma", "soğuk", "soguk", "kutup", "erime", "eriyor", "kar"],
    "salt": ["tuz", "tuzlu", "deniz suyu", "tat", "kristal"],
    "eye": ["göz", "goz", "bak", "gör", "gor", "görme", "gorme", "dikkat", "izle"],
    "ear": ["kulak", "ses", "duy", "gürültü", "gurultu", "müzik", "muzik", "dinle"],
    "key": ["anahtar", "kilit", "aç", "ac", "şifre", "sifre", "erişim", "erisim"],
    "ladder": ["merdiven", "yüksel", "yuksel", "tırman", "tirman", "adım", "adim", "hedef"],
    "bridge": ["köprü", "kopru", "bağla", "bagla", "geçiş", "gecis", "iki yaka"],
    "boat": ["gemi", "tekne", "yelken", "deniz", "okyanus", "liman", "yolculuk", "ticaret"],
    "airplane": ["uçak", "ucak", "uçuş", "ucus", "havayolu", "pilot", "seyahat", "havaalanı", "havaalani"],
    "calendar": ["takvim", "gün", "gun", "tarih", "ayın", "ayin", "hafta", "plan"],
    "moon": ["ay", "gece", "uyku", "döngü", "dongu", "gelgit", "dolunay"],
    "magnet": ["mıknatıs", "miknatis", "manyetik", "çekim", "cekim", "pusula"],
    "leaf": ["yaprak", "bitki", "çiçek", "cicek", "mevsim", "fotosentez", "yeşil", "yesil"],
    "road": ["yol", "patika", "yolculuk", "hedef", "süreç", "surec", "rota"],
    "person": ["insan", "kişi", "kisi", "biri", "kullanıcı", "kullanici", "çocuk", "cocuk"],
    "two_people": ["iki kişi", "iki kisi", "insanlar", "topluluk", "herkes", "konuşuyor", "konusuyor"],
    "arrow_up": ["artıyor", "artiyor", "yüksel", "yuksel", "çoğal", "cogal", "iyileş", "iyiles"],
    "arrow_down": ["azalıyor", "azaliyor", "düşüyor", "dusuyor", "eriyor", "tükeniyor", "tukeniyor"],
    "bubble": ["söylüyor", "soyluyor", "anlatıyor", "anlatiyor", "konuşma", "konusma", "söylenti"],
    "star": ["başarı", "basari", "hedef", "yıldız", "yildiz", "parlak", "ödül", "odul"],
    "magnifier": ["araştır", "arastir", "incele", "kanıt", "kanit", "detay", "gözlem", "gozlem"],
    "gear": ["sistem", "mekanizma", "makine", "ayar", "düzenek", "duzenek", "işleyiş", "isleyis"],
    "shopping": ["alışveriş", "alisveris", "fiyat", "indirim", "tüketim", "tuketim", "market"],
}


def _jitter(points, amount=2.0, seed=0):
    rnd = random.Random(seed)
    return [(x + rnd.uniform(-amount, amount), y + rnd.uniform(-amount, amount)) for x, y in points]


def _line(p1, p2, n=24):
    return [(p1[0] + (p2[0] - p1[0]) * i / n, p1[1] + (p2[1] - p1[1]) * i / n) for i in range(n + 1)]


def _ellipse(cx, cy, rx, ry, n=48, start=0.0, end=2 * math.pi):
    return [(cx + rx * math.cos(start + (end - start) * i / n),
             cy + ry * math.sin(start + (end - start) * i / n)) for i in range(n + 1)]


def _rect(x1, y1, x2, y2):
    return [(x1, y1), (x2, y1), (x2, y2), (x1, y2), (x1, y1)]


def _bezier(p0, p1, p2, p3, n=32):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = (1 - t) ** 3 * p0[0] + 3 * (1 - t) ** 2 * t * p1[0] + 3 * (1 - t) * t ** 2 * p2[0] + t ** 3 * p3[0]
        y = (1 - t) ** 3 * p0[1] + 3 * (1 - t) ** 2 * t * p1[1] + 3 * (1 - t) * t ** 2 * p2[1] + t ** 3 * p3[1]
        pts.append((x, y))
    return pts


def _poly(points):
    return list(points) + [points[0]]


def _drop(cx, cy, w, h):
    """Su damlası: üstte sivri, altta yuvarlak."""
    top = (cx, cy - h / 2)
    left = (cx - w / 2, cy + h * 0.05)
    right = (cx + w / 2, cy + h * 0.05)
    bottom = (cx, cy + h / 2)
    pts = []
    pts += _bezier(top, (cx - w * 0.42, cy - h * 0.18), (cx - w * 0.52, cy + h * 0.05), left, 16)
    pts += _bezier(left, (cx - w * 0.48, cy + h * 0.32), (cx - w * 0.28, bottom[1]), bottom, 16)
    pts += _bezier(bottom, (cx + w * 0.28, bottom[1]), (cx + w * 0.48, cy + h * 0.32), right, 16)
    pts += _bezier(right, (cx + w * 0.52, cy + h * 0.05), (cx + w * 0.42, cy - h * 0.18), top, 16)
    return pts


def _fill_poly(points, color, width=0):
    """Renk doldurma için kapalı çokgeni stroke olarak döndür (ince çizgiyle)."""
    return (_poly(points), color, width)


# ---------------------------------------------------------------- sahneler

def scene_egyptian_vase():
    """Hiyeroglifli Mısır vazosu (referans kare 1)."""
    s = []
    cx, top, bot = 540, 480, 1180
    # Gövde: iki yan eğri + ağız + kaide
    left = _bezier((cx - 95, top + 60), (cx - 230, top + 260), (cx - 240, bot - 320), (cx - 150, bot - 40), 24)
    right = _bezier((cx + 95, top + 60), (cx + 230, top + 260), (cx + 240, bot - 320), (cx + 150, bot - 40), 24)
    s.append((left, BLACK, 12))
    s.append((right, BLACK, 12))
    s.append((_ellipse(cx, top + 60, 105, 34), BLACK, 12))          # ağız
    s.append((_ellipse(cx, top + 60, 78, 22), BLACK, 8))             # ağız içi
    s.append((_line((cx - 95, top + 60), (cx - 95, top + 130)), BLACK, 12))
    s.append((_line((cx + 95, top + 60), (cx + 95, top + 130)), BLACK, 12))
    s.append((_line((cx - 150, bot - 40), (cx + 150, bot - 40)), BLACK, 12))
    s.append((_line((cx - 150, bot - 40), (cx - 150, bot - 90)), BLACK, 12))
    s.append((_line((cx + 150, bot - 40), (cx + 150, bot - 90)), BLACK, 12))
    # Boyun çizgileri
    for i, y in enumerate([top + 170, top + 210, top + 250]):
        s.append((_line((cx - 150 + i * 8, y), (cx + 150 - i * 8, y)), BLACK, 8))
    # Hiyeroglif bantları: 3 sıra küçük semboller
    for row, y in enumerate([top + 330, top + 450, top + 570]):
        s.append((_line((cx - 195, y - 45), (cx + 195, y - 45)), BLACK, 8))
        s.append((_line((cx - 195, y + 45), (cx + 195, y + 45)), BLACK, 8))
        for k in range(5):
            x = cx - 150 + k * 75
            kind = (row + k) % 4
            if kind == 0:      # dikdörtgen
                s.append((_rect(x - 22, y - 28, x + 22, y + 28), BLACK, 7))
            elif kind == 1:    # üçgen
                s.append((_poly([(x, y - 30), (x - 24, y + 26), (x + 24, y + 26)]), BLACK, 7))
            elif kind == 2:    # dalgalı çizgi
                s.append(([(x - 24 + i * 4, y + (8 if i % 2 == 0 else -8)) for i in range(13)], BLACK, 7))
            else:              # daire
                s.append((_ellipse(x, y, 20, 20), BLACK, 7))
    # Kaide çizgileri
    for y in [bot - 140, bot - 110]:
        s.append((_line((cx - 165, y), (cx + 165, y)), BLACK, 8))
    return s


def scene_honey_pot():
    """Bal küpü, ağzından taşan bal ve süzülen damla (referans kare 2)."""
    s = []
    # Küp gövdesi
    body = _bezier((330, 700), (300, 950), (330, 1150), (430, 1220), 20)
    body += _bezier((430, 1220), (560, 1260), (700, 1260), (800, 1220), 20)
    body += _bezier((800, 1220), (830, 1150), (800, 950), (770, 700), 20)
    s.append((body, BLACK, 12))
    s.append((_ellipse(550, 700, 220, 52), BLACK, 12))               # ağız
    s.append((_ellipse(550, 700, 172, 34), BLACK, 8))                # iç ağız

    # Bal yüzeyi (ağız içi)
    s.append((_ellipse(550, 706, 166, 30), HONEY, 0))

    # Ağızdan taşıp küpün ön yüzünden süzülen bal
    drip = _bezier((652, 706), (636, 800), (640, 900), (628, 946), 16)
    drip += _bezier((628, 946), (650, 1000), (738, 1000), (760, 946), 16)
    drip += _bezier((760, 946), (748, 900), (752, 800), (736, 706), 16)
    s.append((_poly(drip), HONEY, 0))
    s.append((_poly(drip), BLACK, 9))
    # Bal yüzeyindeki parlaklık
    s.append((_bezier((668, 760), (660, 830), (664, 880), (666, 906), 12), (255, 244, 214), 6))

    # Kopan damla
    s.append((_drop(700, 1200, 78, 136), HONEY, 0))
    s.append((_drop(700, 1200, 78, 136), BLACK, 9))

    # Küp üzerindeki çizgiler (dokuma hissi)
    s.append((_line((352, 1040), (748, 1040)), BLACK, 8))
    s.append((_line((362, 1104), (738, 1104)), BLACK, 8))
    return s


def scene_milk_bread_honey():
    """Süt kutusu + ekmek + bal kavanozu + soru işareti (referans kare 3)."""
    s = []
    # Süt kutusu (sol)
    s.append((_rect(120, 620, 380, 1180), BLACK, 12))
    s.append((_poly([(120, 620), (250, 500), (380, 620)]), BLACK, 12))
    s.append((_line((250, 500), (250, 620)), BLACK, 10))
    s.append((_rect(160, 820, 340, 1080), MILK_BLUE, 0))
    s.append((_rect(160, 820, 340, 1080), BLACK, 10))
    # Ekmek (alt sol)
    bread = _bezier((110, 1330), (110, 1200), (300, 1170), (430, 1240), 16)
    bread += _bezier((430, 1240), (560, 1310), (560, 1420), (430, 1460), 16)
    bread += _bezier((430, 1460), (250, 1500), (110, 1440), (110, 1330), 16)
    s.append((_poly(bread), BREAD, 0))
    s.append((_poly(bread), BLACK, 12))
    for x in [220, 320, 420]:
        s.append((_line((x, 1280), (x + 40, 1340)), BREAD_DARK, 8))
    # Bal kavanozu (sağ)
    s.append((_rect(680, 780, 980, 1330), BLACK, 12))
    s.append((_rect(660, 700, 1000, 790), BLACK, 12))
    s.append((_rect(700, 860, 960, 1250), HONEY, 0))
    s.append((_rect(700, 860, 960, 1250), BLACK, 10))
    # Petek (üst sağ)
    s.append((_ellipse(900, 560, 110, 80), BLACK, 10))
    s.append((_ellipse(900, 560, 70, 48), HONEY, 0))
    # Soru işareti (orta, kavanozdan sola kayık)
    q = _bezier((500, 700), (570, 640), (620, 750), (550, 840), 20)
    q += _bezier((550, 840), (495, 910), (495, 970), (495, 1010), 16)
    s.append((q, BLACK, 16))
    s.append((_ellipse(495, 1110, 26, 26), BLACK, 16))
    return s


def scene_water_drop():
    """Boş su damlası + üstü çizili bal damlası (referans kare 4)."""
    s = []
    s.append((_drop(420, 880, 420, 720), BLACK, 14))
    s.append((_ellipse(420, 1230, 150, 46), BLACK, 10))              # damla içi taban
    s.append((_bezier((300, 800), (330, 700), (380, 640), (420, 600), 12), GRAY, 8))
    # Küçük bal damlası + çarpı
    small = _drop(850, 760, 200, 300)
    s.append((_poly(small), HONEY, 0))
    s.append((_poly(small), BLACK, 12))
    s.append((_line((760, 640), (940, 880)), BLACK, 16))
    return s


def scene_bacteria_honey():
    """Bal havuzu içinde bakteriler (referans kare 5)."""
    s = []
    # Bal havuzu (dalgalı blob)
    blob = _bezier((200, 900), (180, 700), (420, 620), (600, 700), 20)
    blob += _bezier((600, 700), (820, 620), (950, 780), (880, 950), 20)
    blob += _bezier((880, 950), (820, 1150), (600, 1220), (420, 1150), 20)
    blob += _bezier((420, 1150), (220, 1120), (180, 1020), (200, 900), 20)
    s.append((_poly(blob), HONEY, 0))
    s.append((_poly(blob), BLACK, 12))
    # Bakteriler: dikenli ovaler
    for (cx, cy, r) in [(420, 860, 46), (600, 800, 40), (740, 900, 44),
                        (500, 1020, 42), (680, 1060, 40), (330, 1000, 36)]:
        s.append((_ellipse(cx, cy, r, r * 0.72), BLACK, 9))
        for a in range(0, 360, 45):
            rad = math.radians(a)
            x1, y1 = cx + r * 0.72 * math.cos(rad), cy + r * 0.72 * math.sin(rad)
            x2, y2 = cx + (r + 22) * 0.72 * math.cos(rad), cy + (r + 22) * 0.72 * math.sin(rad)
            s.append((_line((x1, y1), (x2, y2)), BLACK, 7))
        s.append((_ellipse(cx, cy, 8, 8), BLACK, 6))
    return s


def scene_question():
    s = []
    q = _bezier((470, 620), (620, 540), (740, 680), (640, 800), 24)
    q += _bezier((640, 800), (540, 920), (540, 1000), (540, 1060), 18)
    s.append((q, BLACK, 22))
    s.append((_ellipse(540, 1180, 36, 36), BLACK, 22))
    return s


def scene_clock():
    s = [(_ellipse(540, 900, 260, 260), BLACK, 14)]
    s.append((_line((540, 900), (540, 720)), BLACK, 14))
    s.append((_line((540, 900), (680, 980)), BLACK, 14))
    for a in range(0, 360, 30):
        rad = math.radians(a)
        s.append((_line((540 + 210 * math.cos(rad), 900 + 210 * math.sin(rad)),
                        (540 + 240 * math.cos(rad), 900 + 240 * math.sin(rad))), BLACK, 8))
    return s


def scene_sun():
    s = [(_ellipse(540, 900, 170, 170), HONEY, 0),
         (_ellipse(540, 900, 170, 170), BLACK, 14)]
    for a in range(0, 360, 30):
        rad = math.radians(a)
        s.append((_line((540 + 210 * math.cos(rad), 900 + 210 * math.sin(rad)),
                        (540 + 300 * math.cos(rad), 900 + 300 * math.sin(rad))), BLACK, 12))
    return s


def scene_heart():
    s = []
    left = _bezier((540, 1150), (300, 950), (280, 700), (430, 620), 20)
    left += _bezier((430, 620), (500, 580), (540, 640), (540, 700), 16)
    right = _bezier((540, 700), (540, 640), (580, 580), (650, 620), 16)
    right += _bezier((650, 620), (800, 700), (780, 950), (540, 1150), 20)
    s.append((left + right, BLACK, 14))
    return s


def scene_money():
    s = [(_rect(300, 700, 780, 1100), BLACK, 14),
         (_rect(340, 740, 740, 1060), BLACK, 8),
         (_ellipse(540, 900, 110, 110), BLACK, 12),
         (_line((540, 820), (540, 980)), BLACK, 10)]
    return s


def scene_house():
    s = [(_rect(320, 850, 760, 1250), BLACK, 14),
         (_poly([(280, 850), (540, 600), (800, 850)]), BLACK, 14),
         (_rect(480, 1020, 600, 1250), BLACK, 12),
         (_rect(380, 920, 470, 1010), BLACK, 10),
         (_rect(610, 920, 700, 1010), BLACK, 10)]
    return s


def scene_book():
    s = [(_rect(300, 650, 780, 1150), BLACK, 14),
         (_line((540, 650), (540, 1150)), BLACK, 10)]
    for y in [760, 860, 960]:
        s.append((_line((360, y), (480, y)), BLACK, 8))
        s.append((_line((600, y), (720, y)), BLACK, 8))
    return s


def scene_check():
    return [(_poly([(320, 900), (480, 1080), (780, 700)]), BLACK, 24)]


def scene_cross():
    return [(_line((380, 700), (700, 1020)), BLACK, 24),
            (_line((700, 700), (380, 1020)), BLACK, 24)]


def scene_generic():
    """Bilinmeyen konu için nötr sahne: soru işareti + yıldız."""
    s = scene_question()
    cx, cy = 540, 1350
    star = []
    for i in range(10):
        r = 90 if i % 2 == 0 else 40
        a = math.radians(-90 + i * 36)
        star.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    s.append((_poly(star), BLACK, 10))
    return s



def scene_bee():
    """Petek + arı (bal, doğa, arıcılık)."""
    s = []
    # Petek
    cx, cy, r = 430, 620, 90
    hexes = [(0, 0), (1, 0), (0.5, 0.85), (-0.5, 0.85), (1.5, 0.85), (0.5, -0.85), (-0.5, -0.85)]
    for hx, hy in hexes:
        px, py = cx + hx * r * 1.5, cy + hy * r * 1.6
        pts = [(px + r * math.cos(math.radians(60 * i + 30)),
                py + r * math.sin(math.radians(60 * i + 30))) for i in range(6)]
        s.append((_poly(pts), BLACK, 8))
        s.append((_poly(pts), HONEY, 0))
    # Arı gövdesi
    s.append((_ellipse(760, 980, 150, 100), HONEY, 0))
    s.append((_ellipse(760, 980, 150, 100), BLACK, 12))
    for x in (700, 748, 796):
        s.append((_bezier((x, 890), (x + 12, 940), (x + 12, 1020), (x, 1070), 10), BLACK, 12))
    s.append((_ellipse(620, 960, 55, 55), BLACK, 10))          # baş
    s.append((_line((600, 910), (560, 860)), BLACK, 9))        # anten
    s.append((_line((640, 906), (660, 850)), BLACK, 9))
    # Kanatlar
    s.append((_ellipse(750, 870, 95, 45), SKY, 0))
    s.append((_ellipse(750, 870, 95, 45), BLACK, 9))
    s.append((_ellipse(850, 890, 80, 38), SKY, 0))
    s.append((_ellipse(850, 890, 80, 38), BLACK, 9))
    # Uçuş izi
    s.append((_bezier((150, 1100), (300, 1000), (420, 1120), (560, 1010), 24), GRAY, 7))
    return s


def scene_phone():
    """Telefon / uygulama (teknoloji, sosyal medya)."""
    s = []
    s.append((_rect(370, 420, 710, 1240), BLACK, 14))
    s.append((_rect(400, 470, 680, 1180), BLACK, 9))
    s.append((_line((500, 445), (580, 445)), BLACK, 9))
    # Sohbet balonları
    s.append((_rect(430, 540, 640, 660), SKY, 0))
    s.append((_rect(430, 540, 640, 660), BLACK, 9))
    s.append((_rect(470, 720, 650, 840), GRAY, 0))
    s.append((_rect(470, 720, 650, 840), BLACK, 9))
    s.append((_rect(430, 900, 610, 1020), GREEN, 0))
    s.append((_rect(430, 900, 610, 1020), BLACK, 9))
    # Ana ekran tuşu
    s.append((_line((500, 1140), (580, 1140)), BLACK, 10))
    return s


def scene_chart():
    """Yükselen grafik (ekonomi, büyüme, istatistik)."""
    s = []
    s.append((_line((200, 1250), (880, 1250)), BLACK, 12))       # x ekseni
    s.append((_line((200, 1250), (200, 560)), BLACK, 12))        # y ekseni
    for i, (x, h) in enumerate([(280, 220), (400, 380), (520, 300), (640, 520), (760, 680)]):
        top = 1250 - h
        s.append((_rect(x, top, x + 80, 1250), GREEN if i % 2 == 0 else HONEY, 0))
        s.append((_rect(x, top, x + 80, 1250), BLACK, 9))
    # Trend oku
    s.append((_bezier((250, 900), (420, 860), (600, 720), (800, 600), 22), BLACK, 10))
    s.append((_poly([(800, 600), (760, 590), (786, 640)]), BLACK, 0))
    return s


def scene_shield():
    """Kalkan (koruma, güvenlik, sağlık)."""
    s = []
    outline = _line((390, 570), (690, 570), 14)
    outline += _bezier((690, 570), (752, 800), (664, 1100), (540, 1245), 22)
    outline += _bezier((540, 1245), (416, 1100), (328, 800), (390, 570), 22)
    outline.append((390, 570))
    s.append((outline, SKY, 0))
    s.append((outline, BLACK, 13))
    s.append((_line((432, 900), (508, 986), 14), BLACK, 17))
    s.append((_line((508, 986), (676, 778), 18), BLACK, 17))
    return s


def scene_flame():
    """Alev (enerji, sıcaklık, yangın)."""
    s = []
    outer = _bezier((540, 520), (700, 640), (760, 860), (700, 1080), 20)
    outer += _bezier((700, 1080), (660, 1240), (600, 1300), (540, 1300), 16)
    outer += _bezier((540, 1300), (470, 1300), (420, 1240), (400, 1080), 16)
    outer += _bezier((400, 1080), (380, 900), (450, 700), (540, 520), 20)
    s.append((_poly(outer), ORANGE, 0))
    s.append((_poly(outer), BLACK, 13))
    inner = _bezier((540, 780), (620, 880), (640, 1000), (600, 1120), 16)
    inner += _bezier((600, 1120), (570, 1180), (510, 1180), (480, 1120), 12)
    inner += _bezier((480, 1120), (440, 1010), (470, 870), (540, 780), 16)
    s.append((_poly(inner), HONEY, 0))
    s.append((_poly(inner), BLACK, 9))
    return s


def scene_factory():
    """Fabrika (üretim, sanayi, kirlilik)."""
    s = []
    s.append((_rect(220, 900, 860, 1300), BLACK, 13))
    for x in (300, 430, 560):
        s.append((_rect(x, 620, x + 90, 900), BLACK, 12))
        s.append((_ellipse(x + 45, 600, 60, 24), GRAY, 0))
        s.append((_ellipse(x + 45, 600, 60, 24), BLACK, 8))
    # Duman
    for cx, cy, r in [(360, 500, 55), (470, 430, 45), (600, 480, 60), (700, 400, 40)]:
        s.append((_ellipse(cx, cy, r, r * 0.8), (200, 200, 198), 0))
        s.append((_ellipse(cx, cy, r, r * 0.8), BLACK, 8))
    # Kapı ve pencereler
    s.append((_rect(480, 1080, 600, 1300), BLACK, 11))
    for x in (290, 700):
        s.append((_rect(x, 980, x + 90, 1070), SKY, 0))
        s.append((_rect(x, 980, x + 90, 1070), BLACK, 9))
    return s


def scene_cloud_rain():
    """Bulut ve yağmur (hava durumu, iklim)."""
    s = []
    cloud = _bezier((330, 800), (296, 700), (356, 618), (440, 644), 14)
    cloud += _bezier((440, 644), (452, 512), (602, 496), (654, 604), 14)
    cloud += _bezier((654, 604), (724, 556), (792, 620), (770, 704), 12)
    cloud += _bezier((770, 704), (818, 762), (786, 812), (716, 800), 10)
    cloud += _line((716, 800), (330, 800), 6)
    s.append((cloud, (228, 233, 236), 0))
    s.append((cloud, BLACK, 12))
    # Yağmur damlaları
    for i, x in enumerate((400, 500, 600, 700)):
        y = 900 if i % 2 == 0 else 960
        s.append((_drop(x, y, 46, 96), SKY, 0))
        s.append((_drop(x, y, 46, 96), BLACK, 8))
        s.append((_drop(x + 18, y + 170, 40, 84), SKY, 0))
        s.append((_drop(x + 18, y + 170, 40, 84), BLACK, 8))
    return s


def scene_shopping():
    """Alışveriş çantası + madeni para (fiyat, tüketim)."""
    s = []
    s.append((_rect(360, 720, 760, 1260), HONEY, 0))
    s.append((_rect(360, 720, 760, 1260), BLACK, 13))
    # Sap
    s.append((_bezier((470, 720), (470, 600), (650, 600), (650, 720), 18), BLACK, 12))
    # Etiket
    s.append((_rect(470, 900, 650, 1080), (255, 255, 255), 0))
    s.append((_rect(470, 900, 650, 1080), BLACK, 10))
    s.append((_line((510, 960), (610, 960)), BLACK, 8))
    s.append((_line((510, 1010), (580, 1010)), BLACK, 8))
    # Para
    s.append((_ellipse(800, 1140, 90, 90), HONEY, 0))
    s.append((_ellipse(800, 1140, 90, 90), BLACK, 11))
    s.append((_line((800, 1090), (800, 1190)), BLACK, 9))
    return s



def scene_sky():
    """Ufuk + güneş + bulutlar (gökyüzü, gündüz, ufuk)."""
    s = [(_line((90, 1120), (990, 1120), 20), BLACK, 11)]
    s.append((_ellipse(760, 720, 130, 130), HONEY, 0))
    s.append((_ellipse(760, 720, 130, 130), BLACK, 12))
    for a in range(0, 360, 45):
        rad = math.radians(a)
        s.append((_line((760 + 165 * math.cos(rad), 720 + 165 * math.sin(rad)),
                        (760 + 225 * math.cos(rad), 720 + 225 * math.sin(rad))), BLACK, 9))
    for cx, cy, r in [(280, 780, 70), (370, 720, 90), (470, 780, 65),
                      (330, 900, 60), (520, 880, 55)]:
        s.append((_ellipse(cx, cy, r, r * 0.65), (235, 238, 240), 0))
        s.append((_ellipse(cx, cy, r, r * 0.65), BLACK, 9))
    return s


def scene_rainbow():
    """Gökkuşağı (renkler, ışık, spektrum)."""
    s = []
    colors = [(214, 74, 70), (226, 146, 52), (232, 196, 66), (92, 168, 96), (74, 126, 200)]
    for i, color in enumerate(colors):
        r = 400 - i * 34
        arc = [(540 + r * math.cos(math.radians(a)), 1180 - r * math.sin(math.radians(a)))
               for a in range(0, 181, 4)]
        s.append((arc, color, 0))
        s.append((arc, BLACK, 7))
    s.append((_ellipse(200, 1180, 80, 55), (235, 238, 240), 0))
    s.append((_ellipse(200, 1180, 80, 55), BLACK, 9))
    s.append((_ellipse(880, 1180, 80, 55), (235, 238, 240), 0))
    s.append((_ellipse(880, 1180, 80, 55), BLACK, 9))
    return s


def scene_planet():
    """Gezegen (dünya, uzay, astronomi)."""
    s = []
    s.append((_ellipse(520, 900, 230, 230), SKY, 0))
    s.append((_ellipse(520, 900, 230, 230), BLACK, 13))
    for cx, cy, r in [(450, 830, 46), (610, 960, 38), (470, 1010, 30), (600, 800, 26)]:
        s.append((_ellipse(cx, cy, r, r * 0.9), (150, 196, 228), 0))
        s.append((_ellipse(cx, cy, r, r * 0.9), BLACK, 8))
    # Yörünge ve küçük uydu
    orbit = [(520 + 330 * math.cos(math.radians(a)), 900 + 120 * math.sin(math.radians(a)))
             for a in range(0, 360, 6)]
    s.append((orbit + [orbit[0]], BLACK, 8))
    s.append((_ellipse(820, 830, 42, 42), GRAY, 0))
    s.append((_ellipse(820, 830, 42, 42), BLACK, 9))
    return s



def scene_coffee():
    """Kahve fincanı (kahve, çekirdek, kafein, sabah rutini)."""
    s = []
    # Fincan gövdesi (U biçimli)
    body = [(320, 900)]
    body += _bezier((320, 900), (300, 1080), (400, 1180), (540, 1180), 16)
    body += _bezier((540, 1180), (680, 1180), (780, 1080), (760, 900), 16)
    s.append((body + [(320, 900)], BLACK, 14))
    # Ağız (elips) ve kahve yüzeyi
    s.append((_ellipse(540, 900, 220, 52), BLACK, 13))
    s.append((_ellipse(540, 905, 186, 36), BREAD_DARK, 0))
    # Kulp
    handle = []
    for a in range(-70, 71, 6):
        rad = math.radians(a)
        handle.append((740 + 120 * math.cos(rad), 1010 + 110 * math.sin(rad)))
    s.append((handle, BLACK, 12))
    # Buhar
    for dx in (-90, 0, 90):
        steam = [(540 + dx + 16 * math.sin(i / 3.0), 820 - i * 9) for i in range(0, 14)]
        s.append((steam, BLACK, 8))
    # Çekirdekler
    for cx, cy, rot in [(250, 1280, 20), (360, 1330, -15), (830, 1270, 10)]:
        bean = _ellipse(cx, cy, 52, 40)
        bean = [((x - cx) * math.cos(math.radians(rot)) - (y - cy) * math.sin(math.radians(rot)) + cx,
                 (x - cx) * math.sin(math.radians(rot)) + (y - cy) * math.cos(math.radians(rot)) + cy)
                for x, y in bean]
        s.append((bean, BREAD_DARK, 0))
        s.append((bean, BLACK, 10))
        s.append((_line((cx - 22, cy), (cx + 22, cy)), BLACK, 8))
    return s



def scene_lightbulb():
    """Ampul (fikir, elektrik, icat)."""
    s = []
    s.append((_ellipse(540, 820, 170, 170), HONEY, 0))
    s.append((_ellipse(540, 820, 170, 170), BLACK, 13))
    # duy (base)
    s.append((_poly([(470, 980), (610, 980), (600, 1090), (480, 1090)]), BLACK, 12))
    for y in (1020, 1060):
        s.append((_line((482, y), (598, y), 12), BLACK, 8))
    # filament
    s.append(([(430, 850), (480, 780), (520, 860), (560, 780), (610, 850)], BLACK, 8))
    s.append((_line((480, 780), (480, 950), 8), BLACK, 6))
    s.append((_line((600, 780), (600, 950), 8), BLACK, 6))
    # ışınlar
    for a in range(-70, 71, 20):
        rad = math.radians(a - 90)
        s.append((_line((540 + 215 * math.cos(rad), 820 + 215 * math.sin(rad)),
                        (540 + 300 * math.cos(rad), 820 + 300 * math.sin(rad)), 10), BLACK, 10))
    return s


def scene_battery():
    """Pil / şarj (enerji, batarya, tükenme)."""
    s = []
    # Yatay pil gövdesi + artı kutup
    s.append((_rect(220, 780, 820, 1140), BLACK, 14))
    s.append((_rect(820, 880, 900, 1040), BLACK, 12))
    # iç dolgu (enerji seviyesi)
    s.append((_rect(250, 810, 760, 1110), GREEN, 0))
    # " + " ve " - " işaretleri
    s.append((_line((300, 700), (360, 700), 12), BLACK, 10))
    s.append((_line((330, 670), (330, 730), 12), BLACK, 10))
    s.append((_line((300, 1210), (360, 1210), 12), BLACK, 10))
    # şimşek (şarj)
    bolt = [(560, 800), (470, 970), (545, 970), (505, 1120), (650, 930), (570, 930)]
    s.append((_poly(bolt), HONEY, 0))
    s.append((_poly(bolt), BLACK, 10))
    return s


def scene_tree():
    """Ağaç (doğa, orman, oksijen, çevre)."""
    s = [(_poly([(500, 1400), (520, 1080), (560, 1080), (580, 1400)]), BREAD_DARK, 0),
         (_poly([(500, 1400), (520, 1080), (560, 1080), (580, 1400)]), BLACK, 12)]
    for cx, cy, r in [(430, 900, 150), (650, 900, 150), (540, 760, 170), (540, 980, 130)]:
        s.append((_ellipse(cx, cy, r, r * 0.85), GREEN, 0))
        s.append((_ellipse(cx, cy, r, r * 0.85), BLACK, 11))
    s.append((_line((360, 1430), (720, 1430), 20), BLACK, 12))
    return s


def scene_car():
    """Araba (ulaşım, kış, yol, trafik)."""
    s = [(_poly([(220, 1080), (260, 940), (380, 920), (450, 820), (700, 820),
                 (790, 920), (880, 940), (900, 1080)]), SKY, 0),
         (_poly([(220, 1080), (260, 940), (380, 920), (450, 820), (700, 820),
                 (790, 920), (880, 940), (900, 1080)]), BLACK, 13),
         (_ellipse(400, 1090, 80, 80), BLACK, 12),
         (_ellipse(760, 1090, 80, 80), BLACK, 12),
         (_ellipse(400, 1090, 34, 34), GRAY, 0),
         (_ellipse(760, 1090, 34, 34), GRAY, 0),
         (_poly([(470, 900), (520, 840), (640, 840), (640, 900)]), (235, 238, 240), 0),
         (_poly([(470, 900), (520, 840), (640, 840), (640, 900)]), BLACK, 9),
         (_line((200, 1150), (920, 1150), 30), BLACK, 10)]
    return s


def scene_rocket():
    """Roket (uzay, hız, teknoloji, keşif)."""
    s = [(_poly([(540, 520), (620, 700), (620, 1120), (460, 1120), (460, 700)]), (235, 238, 240), 0),
         (_poly([(540, 520), (620, 700), (620, 1120), (460, 1120), (460, 700)]), BLACK, 13)]
    s.append((_ellipse(540, 820, 60, 60), SKY, 0))
    s.append((_ellipse(540, 820, 60, 60), BLACK, 10))
    s.append((_poly([(460, 960), (360, 1120), (460, 1100)]), RED, 0))
    s.append((_poly([(460, 960), (360, 1120), (460, 1100)]), BLACK, 11))
    s.append((_poly([(620, 960), (720, 1120), (620, 1100)]), RED, 0))
    s.append((_poly([(620, 960), (720, 1120), (620, 1100)]), BLACK, 11))
    flame = [(500, 1120), (540, 1300), (580, 1120)]
    s.append((flame, HONEY, 0))
    s.append((flame, BLACK, 10))
    return s


def scene_brain():
    """Beyin (düşünce, öğrenme, hafıza)."""
    s = []
    left = _bezier((540, 640), (380, 600), (300, 800), (400, 900), 20)
    left += _bezier((400, 900), (320, 1000), (420, 1180), (540, 1120), 20)
    right = _bezier((540, 640), (700, 600), (780, 800), (680, 900), 20)
    right += _bezier((680, 900), (760, 1000), (660, 1180), (540, 1120), 20)
    s.append((left, (238, 206, 208), 0))
    s.append((right, (238, 206, 208), 0))
    s.append((left + right, BLACK, 14))
    s.append((_line((540, 650), (540, 1110), 26), BLACK, 10))
    squiggle = []
    for i in range(0, 40):
        squiggle.append((420 + 8 * i, 820 + 55 * math.sin(i / 2.4)))
    s.append((squiggle, BLACK, 8))
    squiggle2 = [(x + 20, y + 150) for x, y in squiggle]
    s.append(([(x - 40, y) for x, y in squiggle2], BLACK, 8))
    return s


def scene_map():
    """Harita (yol, konum, seyahat, keşif)."""
    s = [(_poly([(180, 760), (420, 690), (660, 770), (900, 700), (900, 1220),
                 (660, 1290), (420, 1210), (180, 1280)]), (243, 240, 232), 0),
         (_poly([(180, 760), (420, 690), (660, 770), (900, 700), (900, 1220),
                 (660, 1290), (420, 1210), (180, 1280)]), BLACK, 13),
         (_line((420, 700), (420, 1205), 20), BLACK, 9),
         (_line((660, 775), (660, 1285), 20), BLACK, 9)]
    # rota: yumuşak bir eğri
    route = _bezier((250, 1180), (380, 1120), (420, 1000), (540, 980), 18)
    route += _bezier((540, 980), (660, 960), (700, 900), (800, 870), 18)
    s.append((route, RED, 0))
    s.append((route, BLACK, 8))
    # konum iğnesi (damla biçimi) + iç nokta
    pin = _bezier((800, 700), (720, 700), (700, 790), (760, 840), 16)
    pin += _bezier((760, 840), (810, 800), (860, 760), (800, 700), 16)
    s.append((pin, RED, 0))
    s.append((pin, BLACK, 10))
    s.append((_ellipse(795, 760, 22, 22), (243, 240, 232), 0))
    s.append((_ellipse(795, 760, 22, 22), BLACK, 8))
    return s


def scene_thermometer():
    """Termometre (sıcaklık, ateş, iklim)."""
    s = [(_ellipse(540, 1180, 90, 90), RED, 0),
         (_ellipse(540, 1180, 90, 90), BLACK, 12),
         (_poly([(490, 1120), (490, 640), (590, 640), (590, 1120)]), (240, 240, 240), 0),
         (_poly([(490, 1120), (490, 640), (590, 640), (590, 1120)]), BLACK, 12),
         (_poly([(515, 1100), (515, 700), (565, 700), (565, 1100)]), RED, 0)]
    for i in range(6):
        y = 700 + i * 78
        s.append((_line((600, y), (650, y), 8), BLACK, 7))
    return s



def scene_person():
    """Tek figür: çizgi film insanı (anlatan, bakan, düşünen)."""
    head = _ellipse(0, -120, 46, 52, 28)
    body = [(0, -68), (0, 45)]
    arms = [(-62, 0), (0, -28), (62, 0)]
    return [(head, BLACK, 13),
            (body, BLACK, 14),
            (arms, BLACK, 12),
            ([(-52, 155), (0, 45)], BLACK, 13),
            ([(0, 45), (52, 155)], BLACK, 13),
            (_ellipse(-16, -128, 6, 6, 10), BLACK, 0),
            (_ellipse(16, -128, 6, 6, 10), BLACK, 0),
            (_bezier((-18, -104), (-6, -96), (6, -96), (18, -104), 10), BLACK, 6)]


def scene_two_people():
    """İki figür: konuşan/karşılaştıran iki insan."""
    a_head = _ellipse(-70, -110, 40, 46, 26)
    b_head = _ellipse(78, -96, 40, 46, 26)
    return [(a_head, BLACK, 12),
            ([( -70, -64), (-70, 50)], BLACK, 13),
            ([(-118, -16), (10, -16)], BLACK, 11),
            ([(-112, 168), (-70, 50)], BLACK, 12),
            ([(-70, 50), (-28, 168)], BLACK, 12),
            (b_head, BLACK, 12),
            ([(78, -50), (78, 60)], BLACK, 13),
            ([(26, 4), (150, 4)], BLACK, 11),
            ([(38, 178), (78, 60)], BLACK, 12),
            ([(78, 60), (118, 178)], BLACK, 12)]


def scene_arrow_up():
    """Yukarı ok (artış, yükselme, iyileşme)."""
    return [(_line((0, 180), (0, -170), 26), BLACK, 16),
            ([(-95, -70), (0, -185), (95, -70)], BLACK, 16)]


def scene_arrow_down():
    """Aşağı ok (azalma, düşüş, kayıp)."""
    return [(_line((0, -180), (0, 170), 26), BLACK, 16),
            ([(-95, 70), (0, 185), (95, 70)], BLACK, 16)]


def scene_bubble():
    """Konuşma balonu (söylenti, açıklama, iletişim)."""
    body = _bezier((-190, -140), (-60, -210), (80, -210), (190, -140), 26) + \
        _bezier((190, -140), (250, -40), (200, 120), (60, 150), 20) + \
        _bezier((60, 150), (-40, 168), (-150, 140), (-190, 40), 20) + \
        _bezier((-190, 40), (-230, -50), (-260, -90), (-190, -140), 14)
    tail = [(-70, 140), (-110, 240), (0, 160)]
    return [(body, BLACK, 13),
            (_poly(tail), BLACK, 12),
            (_line((-110, -60), (110, -60), 14), BLACK, 9),
            (_line((-110, -10), (80, -10), 12), BLACK, 9),
            (_line((-110, 40), (30, 40), 10), BLACK, 9)]


def scene_star():
    """Yıldız (parlaklık, hedef, başarı)."""
    pts = []
    for i in range(10):
        angle = math.pi / 2 + i * math.pi / 5
        r = 210 if i % 2 == 0 else 88
        pts.append((r * math.cos(angle), -r * math.sin(angle)))
    return [(_poly(pts), (240, 200, 70), 10),
            (_poly(pts), BLACK, 12)]


def scene_magnifier():
    """Büyüteç (inceleme, arama, kanıt)."""
    lens = _ellipse(-40, -80, 150, 150, 44)
    handle = [(-40 + 106, -80 + 106), (170, 230)]
    return [(lens, BLACK, 15),
            (handle, BLACK, 20),
            (_ellipse(-90, -130, 44, 44, 26), (200, 230, 250), 0),
            (_bezier((-160, -150), (-120, -200), (-40, -210), (10, -190), 16), (200, 230, 250), 10)]


def scene_gear():
    """Dişli çark (sistem, ayar, mekanizma)."""
    ring = _ellipse(0, 0, 150, 150, 48)
    inner = _ellipse(0, 0, 58, 58, 24)
    s = [(ring, BLACK, 14), (inner, BLACK, 12)]
    for i in range(8):
        angle = i * math.pi / 4
        x1, y1 = 150 * math.cos(angle), 150 * math.sin(angle)
        x2, y2 = 205 * math.cos(angle), 205 * math.sin(angle)
        s.append((_line((x1, y1), (x2, y2), 10), BLACK, 16))
    return s


def scene_ice():
    """Buz küpü (soğuk, donma, buz)."""
    top = [(420, 700), (660, 640), (820, 720), (580, 790)]
    left = [(420, 700), (580, 790), (580, 1080), (420, 990)]
    right = [(580, 790), (820, 720), (820, 1010), (580, 1080)]
    s = [_fill_poly(top, (214, 238, 248)),
         _fill_poly(left, (188, 222, 240)),
         _fill_poly(right, (232, 246, 252)),
         (_poly(top), BLACK, 12),
         (_poly(left), BLACK, 12),
         (_poly(right), BLACK, 12),
         (_poly([(470, 760), (520, 800), (505, 870)]), BLACK, 7)]
    for i in range(3):
        x = 340 + i * 26
        s.append((_line((x, 1160 + i * 18), (x + 120, 1120 + i * 18), 10), SKY, 7))
    return s


def scene_salt():
    """Tuzluk ve dökülen tuz (tuz, deniz, tat)."""
    body = [(430, 760), (650, 760), (690, 1180), (390, 1180)]
    cap = [(410, 660), (670, 660), (660, 760), (420, 760)]
    s = [_fill_poly(body, (245, 245, 245)),
         (_poly(body), BLACK, 13),
         (_poly(cap), GRAY, 0),
         (_poly(cap), BLACK, 13)]
    for i in range(3):
        x = 485 + i * 55
        s.append((_ellipse(x, 700, 16, 16, 16), BLACK, 8))
    for i, (x, y) in enumerate([(470, 560), (540, 520), (610, 570), (500, 470), (580, 450)]):
        s.append((_ellipse(x, y, 9, 9, 12), BLACK, 0))
    return s


def scene_eye():
    """Göz (bakış, görme, dikkat)."""
    upper = _bezier((300, 900), (420, 740), (660, 740), (780, 900), 32)
    lower = _bezier((780, 900), (660, 1060), (420, 1060), (300, 900), 32)
    return [(upper, BLACK, 14),
            (lower, BLACK, 14),
            (_ellipse(540, 900, 105, 105, 40), (120, 170, 220), 0),
            (_ellipse(540, 900, 105, 105, 40), BLACK, 12),
            (_ellipse(540, 900, 44, 44, 24), BLACK, 0),
            (_line((300, 900), (200, 860), 10), BLACK, 8),
            (_line((780, 900), (880, 860), 10), BLACK, 8),
            (_line((470, 720), (450, 640), 8), BLACK, 7),
            (_line((540, 715), (540, 630), 8), BLACK, 7),
            (_line((610, 720), (630, 640), 8), BLACK, 7)]


def scene_ear():
    """Kulak ve ses dalgaları (duyma, ses, gürültü)."""
    outer = _bezier((470, 700), (760, 700), (800, 1080), (600, 1150), 28) + \
        _bezier((600, 1150), (470, 1200), (400, 1060), (470, 960), 20)
    inner = _bezier((500, 830), (640, 820), (640, 960), (545, 985), 18)
    s = [(outer, BLACK, 14),
         (inner, BLACK, 11),
         (_ellipse(520, 930, 32, 46, 20), BLACK, 0)]
    for i in range(3):
        r = 130 + i * 62
        arc = _ellipse(760, 900, r, r, 30, start=-0.65, end=0.65)
        s.append((arc, BLACK, 8))
    return s


def scene_key():
    """Anahtar (kilit, çözüm, erişim)."""
    s = [(_ellipse(420, 880, 130, 130, 40), BLACK, 14),
         (_ellipse(420, 880, 58, 58, 24), BLACK, 11),
         (_line((548, 880), (900, 880), 30), BLACK, 16)]
    for dx in (740, 820):
        s.append((_line((dx, 880), (dx, 990), 10), BLACK, 14))
    s.append((_line((900, 880), (900, 960), 10), BLACK, 14))
    return s


def scene_ladder():
    """Merdiven (yükselme, hedef, adım)."""
    s = [(_line((380, 1250), (480, 620), 30), BLACK, 15),
         (_line((700, 1250), (800, 620), 30), BLACK, 15)]
    for i in range(5):
        y = 700 + i * 130
        s.append((_line((372 + i * 20, y + 40), (692 + i * 20, y + 40), 20), BLACK, 12))
    return s


def scene_bridge():
    """Köprü (bağlantı, geçiş, iki yakayı birleştirme)."""
    deck = _bezier((250, 980), (450, 830), (630, 830), (830, 980), 30)
    s = [(deck, BLACK, 16),
         (_line((250, 980), (250, 1080), 12), BLACK, 12),
         (_line((830, 980), (830, 1080), 12), BLACK, 12),
         (_line((380, 902), (380, 1050), 12), BLACK, 12),
         (_line((700, 902), (700, 1050), 12), BLACK, 12)]
    for i in range(4):
        x = 380 + i * 106
        s.append((_line((x, 880 if i in (1, 2) else 900), (x, 830), 8), BLACK, 7))
    for i in range(3):
        y = 1120 + i * 30
        s.append((_line((250, y), (420, y), 12), SKY, 7))
        s.append((_line((660, y), (830, y), 12), SKY, 7))
    return s


def scene_boat():
    """Tekne/yelkenli (deniz, yolculuk, ticaret)."""
    hull = [(330, 1050), (750, 1050), (690, 1170), (390, 1170)]
    sail = [(560, 720), (560, 1010), (760, 1010)]
    return [_fill_poly(hull, (208, 168, 120)),
            (_poly(hull), BLACK, 13),
            (_line((560, 690), (560, 1030), 14), BLACK, 13),
            _fill_poly(sail, (240, 240, 240)),
            (_poly(sail), BLACK, 12),
            (_bezier((250, 1220), (420, 1180), (560, 1260), (720, 1210), 20), SKY, 9),
            (_bezier((300, 1270), (460, 1230), (600, 1300), (760, 1250), 20), SKY, 9)]


def scene_airplane():
    """Uçak (uçuş, seyahat, hız)."""
    body = _bezier((250, 900), (420, 820), (700, 840), (850, 900), 26) + \
        _bezier((850, 900), (700, 960), (420, 980), (250, 900), 26)
    wing = [(470, 930), (330, 1120), (470, 1120), (600, 950)]
    tail = [(760, 880), (880, 730), (890, 890)]
    s = [(body, BLACK, 14),
         _fill_poly(wing, (214, 232, 248)),
         (_poly(wing), BLACK, 12),
         _fill_poly(tail, (214, 232, 248)),
         (_poly(tail), BLACK, 12),
         (_ellipse(330, 890, 34, 26, 18), SKY, 0),
         (_line((250, 890), (200, 890), 8), BLACK, 8)]
    for i in range(3):
        s.append((_bezier((180 - i * 40, 1010), (300 - i * 40, 980),
                          (420 - i * 40, 1040), (560 - i * 40, 1010), 18), GRAY, 6))
    return s


def scene_calendar():
    """Takvim (gün, tarih, plan)."""
    s = [(_rect(300, 640, 780, 1180), BLACK, 14),
         (_line((300, 780), (780, 780), 12), BLACK, 12),
         (_line((300, 640), (780, 640), 12), BLACK, 14)]
    for x in (400, 680):
        s.append((_line((x, 600), (x, 700), 12), BLACK, 10))
    for row in range(3):
        for col in range(4):
            cx = 370 + col * 120
            cy = 840 + row * 110
            s.append((_ellipse(cx, cy, 16, 16, 14), BLACK, 0))
    s.append((_ellipse(490, 950, 78, 78, 30), RED, 9))
    return s


def scene_moon():
    """Ay ve yıldızlar (gece, uyku, döngü)."""
    crescent = _ellipse(520, 900, 190, 190, 44, start=0.6, end=5.7)
    s = [(crescent, (236, 210, 122), 22),
         (_ellipse(300, 760, 26, 26, 16), BLACK, 8),
         (_ellipse(740, 1050, 20, 20, 14), BLACK, 8)]
    for (x, y, r) in ((760, 720, 34), (330, 1080, 26), (860, 940, 22)):
        s.append(([(x - r, y), (x + r, y)], BLACK, 7))
        s.append(([(x, y - r), (x, y + r)], BLACK, 7))
    return s


def scene_magnet():
    """Mıknatıs (çekim, manyetizma, etki)."""
    outer = ((420, 700), (420, 980), (660, 980), (660, 700))
    s = [(_line(outer[0], outer[1], 24), BLACK, 16),
         (_bezier(outer[1], (420, 1100), (660, 1100), outer[2], 26), BLACK, 16),
         (_line(outer[2], outer[3], 24), BLACK, 16),
         (_line((430, 700), (430, 830), 12), RED, 13),
         (_line((650, 700), (650, 830), 12), (66, 133, 199), 13)]
    for i in range(3):
        r = 210 + i * 70
        s.append((_ellipse(540, 900, r, r, 34, start=-0.5, end=0.5), GRAY, 6))
    return s


def scene_leaf():
    """Yaprak (bitki, doğa, mevsim)."""
    leaf = _bezier((420, 1180), (300, 900), (520, 660), (780, 620), 28) + \
        _bezier((780, 620), (760, 880), (600, 1130), (420, 1180), 28)
    s = [(leaf, GREEN, 13),
         (_line((420, 1180), (770, 630), 24), BLACK, 10)]
    for i in range(4):
        t = 0.22 + i * 0.16
        x = 420 + (770 - 420) * t
        y = 1180 - (1180 - 630) * t
        s.append((_line((x, y), (x + 110, y - 40), 10), BLACK, 6))
        s.append((_line((x, y), (x + 60, y + 70), 10), BLACK, 6))
    return s


def scene_road():
    """Yol (hedef, süreç, yolculuk): çapraz uzanan yol ve kesik şerit."""
    # Yol, sol-alt köşeden sağ-üst köşeye uzanan bir bant olarak çizilir
    ux, uy = 0.7071, -0.7071          # yol yönü
    nx, ny = -uy, ux                  # yola dik yön
    half = 120.0
    start_pt = (-360.0, 300.0)
    end_pt = (330.0, -300.0)

    def edge(offset):
        p1 = (start_pt[0] + nx * offset, start_pt[1] + ny * offset)
        p2 = (end_pt[0] + nx * offset, end_pt[1] + ny * offset)
        return _line(p1, p2, 28)

    s = [(edge(half), BLACK, 15), (edge(-half), BLACK, 15)]

    # Orta şerit: 4 kesik çizgi
    for i in range(4):
        t = 0.12 + i * 0.24
        cx = start_pt[0] + (end_pt[0] - start_pt[0]) * t
        cy = start_pt[1] + (end_pt[1] - start_pt[1]) * t
        length = 90.0
        p1 = (cx - ux * length / 2, cy - uy * length / 2)
        p2 = (cx + ux * length / 2, cy + uy * length / 2)
        s.append((_line(p1, p2, 10), BLACK, 13))
    return s


SCENES = {
    "egyptian_vase": scene_egyptian_vase,
    "honey_pot": scene_honey_pot,
    "milk_bread_honey": scene_milk_bread_honey,
    "water_drop": scene_water_drop,
    "bacteria_honey": scene_bacteria_honey,
    "question": scene_question,
    "clock": scene_clock,
    "sun": scene_sun,
    "heart": scene_heart,
    "money": scene_money,
    "house": scene_house,
    "book": scene_book,
    "check": scene_check,
    "cross": scene_cross,
    "bee": scene_bee,
    "phone": scene_phone,
    "chart": scene_chart,
    "shield": scene_shield,
    "flame": scene_flame,
    "factory": scene_factory,
    "cloud_rain": scene_cloud_rain,
    "shopping": scene_shopping,
    "sky": scene_sky,
    "rainbow": scene_rainbow,
    "planet": scene_planet,
    "coffee": scene_coffee,
    "lightbulb": scene_lightbulb,
    "battery": scene_battery,
    "tree": scene_tree,
    "car": scene_car,
    "rocket": scene_rocket,
    "brain": scene_brain,
    "map": scene_map,
    "thermometer": scene_thermometer,
    "ice": scene_ice,
    "salt": scene_salt,
    "eye": scene_eye,
    "ear": scene_ear,
    "key": scene_key,
    "ladder": scene_ladder,
    "bridge": scene_bridge,
    "boat": scene_boat,
    "airplane": scene_airplane,
    "calendar": scene_calendar,
    "moon": scene_moon,
    "magnet": scene_magnet,
    "leaf": scene_leaf,
    "road": scene_road,
    "person": scene_person,
    "two_people": scene_two_people,
    "arrow_up": scene_arrow_up,
    "arrow_down": scene_arrow_down,
    "bubble": scene_bubble,
    "star": scene_star,
    "magnifier": scene_magnifier,
    "gear": scene_gear,
    "generic": scene_generic,
}


def pick_scene_for_text(text):
    """Türkçe metinden sahne seç (ScriptAgent sahne veremezse yedek)."""
    t = (text or "").lower()
    best, best_score = "generic", 0
    for scene_id, keywords in SCENE_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in t)
        if score > best_score:
            best, best_score = scene_id, score
    return best


# Çizim alanı: üstte boşluk, altta altyazı payı bırakılır
DRAW_BOX = (80.0, 340.0, 1000.0, 1590.0)


def _fit_scene(strokes, box=DRAW_BOX, max_scale=1.45):
    """Sahneyi çizim alanına oranlı biçimde sığdırır ve ortalar.

    Bu sayede her sahne kareyi benzer şekilde doldurur; hiçbir çizim
    kenardan taşmaz.
    """
    xs = [x for pts, _c, _w in strokes for x, y in pts]
    ys = [y for pts, _c, _w in strokes for x, y in pts]
    if not xs:
        return strokes

    min_x, max_x, min_y, max_y = min(xs), max(xs), min(ys), max(ys)
    bw = max(1.0, max_x - min_x)
    bh = max(1.0, max_y - min_y)

    box_w = box[2] - box[0]
    box_h = box[3] - box[1]
    scale = min(box_w / bw, box_h / bh, max_scale)

    cx_src = (min_x + max_x) / 2
    cy_src = (min_y + max_y) / 2
    cx_dst = (box[0] + box[2]) / 2
    cy_dst = (box[1] + box[3]) / 2

    def transform(pt):
        return (cx_dst + (pt[0] - cx_src) * scale, cy_dst + (pt[1] - cy_src) * scale)

    # Çizgi kalınlığı ölçekle birlikte artsın: büyük nesnede ince çizgi kayboluyordu.
    width_scale = max(0.9, min(1.8, scale))
    out = []
    for pts, color, width in strokes:
        out.append(([transform(pt) for pt in pts], color, width * width_scale))
    return out


def render_object(object_id, box, seed=0):
    """Tek nesneyi verilen kutuya sığdırarak çizer (kompozisyon için)."""
    fn = SCENES.get(object_id)
    if fn is None:
        return []
    strokes = fn()
    jittered = [
        (_jitter(pts, amount=1.6, seed=seed * 13 + i * 7), color, width)
        for i, (pts, color, width) in enumerate(strokes)
    ]
    return _fit_scene(jittered, box, max_scale=6.0)


def compose(objects, box=DRAW_BOX):
    """Sahneyi 1-3 nesneden kurar.

    objects: [{"type": "person", "x": 0.3, "y": 0.6, "size": 0.45}, ...]
    x/y çizim alanına göre 0-1 oranı, size alanın ne kadarını kaplayacağı.
    """
    strokes = []
    for index, obj in enumerate(objects or []):
        object_id = (obj or {}).get("type")
        if object_id not in SCENES:
            continue
        cx = float(obj.get("x", 0.5))
        cy = float(obj.get("y", 0.5))
        size = float(obj.get("size", 0.66))
        # Küçük nesneler sayfayı boş bırakıyordu: alt sınır 0.40.
        size = max(0.40, min(0.98, size))
        # Kenara yapışmasın
        cx = max(0.16, min(0.84, cx))
        cy = max(0.18, min(0.82, cy))
        box_w = (box[2] - box[0]) * size
        box_h = (box[3] - box[1]) * size
        center_x = box[0] + (box[2] - box[0]) * max(0.0, min(1.0, cx))
        center_y = box[1] + (box[3] - box[1]) * max(0.0, min(1.0, cy))
        sub = (center_x - box_w / 2, center_y - box_h / 2,
               center_x + box_w / 2, center_y + box_h / 2)
        strokes.extend(render_object(object_id, sub, seed=index + 1))
    return strokes


def get_scene(scene_id):
    fn = SCENES.get(scene_id) or scene_generic
    strokes = fn()
    # Hafif el titremesi hissi (deterministik)
    jittered = [
        (_jitter(pts, amount=1.8, seed=i * 7 + 3), color, width)
        for i, (pts, color, width) in enumerate(strokes)
    ]
    return _fit_scene(jittered)
````

## File: package.json
````json
{
  "name": "local-agent-team-shorts",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node src/index.js",
    "run-now": "node src/index.js --run-now",
    "youtube-auth": "node src/scripts/youtubeAuth.js",
    "whiteboard-demo": "node src/scripts/whiteboardDemo.js",
    "auto-video": "node src/scripts/autoVideo.js",
    "env:init": "node src/scripts/initEnv.js",
    "doctor": "node src/scripts/doctor.js",
    "test": "node --test",
    "models": "node src/scripts/listModels.js"
  },
  "dependencies": {
    "dotenv": "^16.4.5",
    "fast-xml-parser": "^4.4.1",
    "googleapis": "^144.0.0",
    "node-cron": "^3.0.3",
    "node-telegram-bot-api": "^0.66.0"
  }
}
````

## File: docs/denetim.md
````markdown
# Proje denetimi (v6)

Tüm depo baştan sona gezildi: her dosya, her ajan, her env değişkeni ve her script.
Aşağıda **ne silindi**, **ne düzeltildi**, **neyin kalması gerektiği** ve **sıradaki
iyileştirmeler** var. Bu turda yapılanlar bu dalda; yapılmayanlar "öneri" olarak işaretli.

Özet: **19 dosya, +529 / −893 satır** (net −364). 5 ölü dosya silindi, iki giriş noktası
tek hatta bağlandı, ilk kez otomatik test altyapısı geldi (14 test, `npm test`).

---

## 1. Silinenler (ve neden)

| Dosya / blok | Satır | Neden silindi |
|---|---|---|
| `src/agents/BaseAgent.js` | 0 | Boş dosya, hiçbir yerden import edilmiyordu. |
| `src/agents/VideoAgent.js` | 227 | Pixabay stok klibi döneminden kalma, `@deprecated`. Hiçbir yerden import edilmiyordu (beyaz tahta onun yerini aldı). |
| `src/llm/geminiClient.js` | 69 | `llm/provider.js` kendi Gemini çağrısını yapıyor; bu dosya hiç kullanılmıyordu. |
| `src/utils/DockerRunner.ts` + `tsconfig.json` | 115 | JS projesinde TS kalıntısı; sadece bu dosya için vardı, kullanılmıyordu. |
| `WhiteboardVideoAgent.planSceneChain()` + `planScenes()` + `normalizeSceneId()` | 187 | `planCompositions()` bunların yerini aldı; ikisi de ölü koddu. |
| `config.pixabayApiKey`, `.env` içindeki `PEXELS_API_KEY` | — | Stok klip yolu kalktı, anahtar işlevsizdi. |
| `autoVideo.js` içindeki kopya hat kodu | ~120 | `src/pipeline/shortPipeline.js`'e taşındı. |

## 2. Düzeltilenler

1. **Tek üretim hattı** — `src/pipeline/shortPipeline.js`.
   `npm run auto-video` ve `npm start` (Telegram/YouTube botu) artık **aynı** hattan geçiyor.
   Önceden bot yolu araştırma, görsel üretimi ve vision doğrulaması olmadan çalışıyordu;
   yani bottan çıkan video CLI'den çıkandan belirgin şekilde kötüydü. Fark kapandı.
2. **Metin yardımcıları tek yerde** — `src/utils/text.js` (`cleanText`, `countWords`,
   `splitSentences`, `tokenSet`, `similarity`). Bu fonksiyonlar 3 ayrı dosyada kopyaydı;
   `splitSentences` sürümlerinden biri Türkçe kısaltmaları (`vb.`, `Dr.`) yanlış bölüyordu.
   Artık tek, doğru sürüm kullanılıyor.
3. **`TTS_RATE` ortam değişkeni** — ses hızı koda gömülü `+20%` yerine `.env`'den geliyor.
   `TTS_WORDS_PER_SECOND` ile birlikte süre hesabı tutarlı kalıyor.
4. **Test altyapısı** — `npm test` (`node --test`), 14 test: soyut kelime yakalama,
   kaynak dışı sayı reddi, tekrar tespiti, etiket/yarım cümle temizliği, kelime
   zamanlarından sahne süresi, etiket üretimi.
5. **README gerçeklerle hizalandı** — içinde hâlâ "TypeScript ile yazılmış", "45-60 saniye",
   "131-171 kelime", `visual_prompt`, `--no-review`, "115 kelime" gibi v5 öncesi bilgiler vardı.
   Ayrıca var olmayan bir "TypeScript kod üretme/derleme" akışı anlatılıyordu; kaldırıldı.
6. **Küçük temizlik** — `config.js` girintisi, `scene.visualPrompt` yazım hatası (sahne
   dökümünde çizim tarifi hep `-` görünüyordu), `docs/cizim-mantigi.md` içindeki eski satır
   numaraları.

## 3. Ajan yapısı: kalsın mı?

Kısa cevap: **yapı sorun değildi, görev çakışmasıydı — o da bitti.** Ajan sayısı fazla
görünüyor ama çoğu ince ve tek iş yapıyor.

| Ajan | Satır | Rol | Karar |
|---|---|---|---|
| `TrendAgent` | 261 | Google Trends TR + RSS + yedek liste, `history.json` ile tekrar engeli | **kalır** (çekirdek) |
| `ResearchAgent` | 251 | Wikipedia TR+EN → kaynak metin → doğrulanmış olgular | **kalır** |
| `ScriptAgent` | ~780 | Plan → sahne sahne senaryo → doğrulama → editör geçişi | **kalır**, bölünebilir (aşağıda) |
| `ImageAgent` | 309 | Sahne başına illüstrasyon + vision onarım döngüsü | **kalır** |
| `VisionAgent` | 190 | Görsel ↔ cümle puanı | **kalır** |
| `VoiceAgent` | 135 | edge-tts + kelime zamanları + SRT | **kalır** |
| `WhiteboardVideoAgent` | ~770 | Zaman çizelgesi, kare render orkestrasyonu, ffmpeg | **kalır** (en şişkin dosya) |
| `QualityAgent` | 70 | ffprobe ile süre/ses kontrolü | **kalır** (ucuz, işe yarıyor) |
| `ManagerAgent` | ~100 | Telegram onayı + YouTube yükleme akışı | **opsiyonel** (aşağıdaki karar) |
| `TelegramAgent` / `YouTubeAgent` | 68 / 57 | Bot + OAuth yükleme | **opsiyonel** (anahtarsız pasif) |
| `ReviewerAgent` | 28 | `--review` turu | kalır |
| `DeveloperAgent` | 9 | 3 başarısız denemeden sonra hata yorumu | kalır |

**Sadeleştirme önerisi (istersen):** Telegram/YouTube akışını tamamen çıkarırsak
`ManagerAgent`, `TelegramAgent`, `YouTubeAgent`, `storage.js`, `index.js` ve üç npm
bağımlılığı (`node-telegram-bot-api`, `googleapis`, `node-cron`) düşer: ~350 satır + 3
bağımlılık. Otomasyonu `npm run auto-video` + Windows Görev Zamanlayıcı ile yaparsın.
Karşılığında "telefondan onaylayıp YouTube'a atma" yeteneğini kaybedersin.

**Ayrıca ayrılması iyi olur (yapılmadı):** `ScriptAgent` 780 satır. İçindeki doğrulama
fonksiyonları (`validateScript`, `checkGrounding`, `findAbstractWords`, `dedupeScenes`)
`src/agents/scriptRules.js` dosyasına taşınırsa üretim promptları ile kurallar ayrışır —
bakımı kolaylaşır. Aynı şey `WhiteboardVideoAgent` (zaman çizelgesi yardımcıları
`src/whiteboard/timeline.js`'e) için de geçerli.

## 4. Öncelikli iyileştirmeler (etki / emek)

| # | İş | Etki | Emek |
|---|---|---|---|
| 1 | **Görsel sağlayıcıyı açmak** (`IMAGE_PROVIDER=gemini` ya da yerel Flux) | Çok yüksek: videonun görünümü tamamen değişir | 5 dk (kod hazır) |
| 2 | Vision eşiğini 7 → 8 çekip `IMAGE_MAX_ATTEMPTS=4` | Orta: daha az alakasız görsel, +maliyet | 1 dk (`env`) |
| 3 | **Kapak karesi (thumbnail)**: ilk kareye büyük başlık + 1 görsel | Yüksek: Shorts'ta tıklanma | 2-3 saat |
| 4 | Görsel tutarlılık: sabit palet + 2× upscale + unsharp | Orta-yüksek: profesyonel görünüm | 1 saat |
| 5 | Altyazıda **aktif kelime vurgusu** (karaoke) | Orta: izlenme süresi | 3 saat |
| 6 | Telifsiz arka plan müziği + `sidechaincompress` (ses ducking) | Orta: video "boş" hissini bitirir | 2 saat + ses dosyası |
| 7 | Trend kalite filtresi (başlık uzunluğu, tıklanabilirlik, İngilizce→TR çeviri) | Orta: konu isabeti | 2 saat |
| 8 | Render hızlandırma: kareleri paralel üretmek, `FRAME_FORMAT=jpg` kalite ayarı | Orta: 30-40 sn kazanç | 2 saat |
| 9 | A/B: aynı senaryodan iki görsel stil (marker / bold flat) | Deneysel | 1 saat |
| 10 | `scenes.py` (1223 satır) emekliliği — **yalnızca görsel üretimi kalıcı açılırsa** | Kod tabanı küçülür | 30 dk |

> Not: 10. maddeyi şimdi yapmadım. `IMAGE_PROVIDER` boşken tek çalışan yol o; silmek
> anahtarsız kullanımı komple bozar.

## 5. Görsel menüsü (paylaşmak istediğin kısım)

### Sağlayıcı seçenekleri

| Seçenek | Kalite | Maliyet | Not |
|---|---|---|---|
| **Google Imagen 3** (`imagen-3.0-generate-002`) | Yüksek, çizgi sanatında temiz | ~$0.03/görsel → video ~$0.4 | Aynı anahtar vision doğrulaması için de çalışır (tek anahtar) |
| **OpenAI gpt-image-1** | En yüksek detay | ~$0.04-0.08/görsel | Türkçe metin yazma eğilimi var; `no text` şart |
| **fal.ai Flux.1-schnell** | Yüksek, hızlı (~1 sn) | ~$0.003/görsel → video ~$0.05 | Custom sağlayıcı ile bağlanır (`IMAGE_API_URL`) |
| **Yerel Flux.1-schnell (mflux / ComfyUI)** | Yüksek | Ücretsiz | 8-12 GB VRAM; CPU'da sahne başına dakikalar |
| **Yerel SDXL-Turbo** | Orta | Ücretsiz | Daha düşük VRAM, stil tutarlılığı zor |

Benim önerim: **Imagen 3** ile başla (tek anahtar, vision dahil), kalite/maliyet dengesi
tutarsa kal; hacim artarsa fal'a geç (20 kat ucuz, aynı kod).

### Prompt iyileştirmeleri (denenmeye hazır)

1. **Tek konu kuralı**: `"one single subject, one action"` — çok nesneli sahnelerde model
   dağıtıyor. `image_prompt`'u 6-16 kelimede tutup nesne sayısını 2-3 ile sınırlamak
   (şu an öyle) korunmalı.
2. **Palet kilidi**: `"only black outline + yellow (#F2B705), blue (#3F7FBF), orange
   (#E07B39)"` — video boyunca renk tutarlılığı sağlar. Şu an stil metninde renk adları var,
   hex eklemek marka hissi verir.
3. **Çizgi kalınlığı**: `"uniform thick 8px black marker outline, no thin hatching"` —
   upscale edilince ince taramalar bulanıklaşıyor.
4. **Kağıt dokusu**: görseli üretirken düz beyaz istemek (şu an öyle), dokuyu render'da
   eklemek (`ink.py` zaten grain ekliyor). Modelin kendi dokusuyla çakışmıyor.
5. **Varyant**: `IMAGE_STYLE_PROMPT` ile iki stil dene:
   - `marker-doodle` (mevcut),
   - `bold-flat`: `"bold flat vector style, 6px black outline, no shading, poster-like"`.

### Ücretsiz kalite artışı: 2× upscale

Üretilen görseller 1024×1536 geliyor, videoda ~930 px genişliğe oturuyor. `render.py`
içinde LANCZOS ile 1.5-2× büyütüp hafif `unsharp` uygulamak çizgileri belirginleştirir
(maliyet: sahne başına ~20 ms). İstersen bunu bu turda ekleyebilirim.

## 6. Bu turda uygulananlar (görsel cila + ücretsiz sağlayıcı)

Kararların: bot akışı **kalıyor**, bütçe **yok**, odak **görsel cila**. Buna göre:

| İş | Durum | Nerede |
|---|---|---|
| Ücretsiz görsel sağlayıcı (`IMAGE_PROVIDER=pollinations`) | **eklendi** | `ImageAgent.pollinationsImage()` — anahtarsız, Flux tabanlı, `IMAGE_REQUEST_DELAY_MS` ile oran sınırına saygı |
| Kontur keskinleştirme | **eklendi** | `render.py`: resize sonrası `UnsharpMask`, `IMAGE_SHARPEN` (0-2) |
| Kontur kalınlaştırma (marker hissi) | **eklendi** | `render.py`: `_thicken_line_layer()` `MaxFilter`, `IMAGE_LINE_BOOST` (0-2) |
| Sabit palet + kalın çizgi promptu | **eklendi** | `ImageAgent.DEFAULT_STYLE`: sarı `#F2B705`, mavi `#3F7FBF`, turuncu `#E07B39`, "uniform thick marker outlines, no thin hatching" |
| YouTube kapak karesi | **eklendi** | `src/whiteboard/cover.py` + `WhiteboardVideoAgent.makeCover()` → `cover.jpg` (1080x1920) |
| Yedek (anahtarsız) yolda sayfa doluluğu | **eklendi** | `scenes.py`: `compose` nesne boyutu alt sınırı 0.34→0.40, varsayılan 0.62→0.66, kenar clamp 0.16-0.84 |
| Ölçekle birlikte çizgi kalınlığı | **eklendi** | `scenes.py`: `_fit_scene` `width_scale = 0.9-1.8` |
| Planlayıcı promptunda boyut aralığı | **güncellendi** | `planCompositions`: `size` 0.45-0.75 («sayfa boş kalmasın») |

Doğrulama: `npm test` 14/14; paylaşılan hat sahte Pollinations yanıtıyla uçtan uca
çalıştırıldı (12 sahne, 30 görsel isteği, `cover.jpg` üretildi, 29.9 s video).
Kareler ve kapak gözle kontrol edildi: çizgiler v5'e göre belirgin kalın,
kapakta başlık sarı bantta okunur.

## 7. Karar bekleyen 3 şey

1. ~~Bot akışı kalsın mı?~~ → **kalıyor** (pipeline'a bağlı, kalitesi CLI ile aynı).
2. ~~Görsel sağlayıcı hangisi?~~ → **şimdilik ücretsiz yol**: `pollinations`. Kalite yetmezse
   fal (~$0.05/video) veya yerel Flux; kod ikisine de hazır (`custom` sağlayıcı).
3. **Sıradaki iş**: kapak/altyazı/müzik cilası mı, yoksa hız + sağlamlık mı?

Bu üçüne cevap verirsen sıradaki turu ona göre planlarım: 1 numaralı iyileştirme
(görsel sağlayıcı) + kapak karesi + upscale'i tek turda bitirebiliriz.

## 8. Bu turda uygulananlar ("her şeyi yap", bütçe yok)

Önceki turun açık listesi tek turda kapatıldı. Hepsi **ücretsiz ve anahtarsız**
varsayılanla çalışır.

| İş | Durum | Nerede |
|---|---|---|
| Karaoke altyazı (konuşulan kelime sarı vurgulu) | **eklendi** | `subtitles.py`: `attach_word_timings()` + `SubtitleRenderer(words=...)`; eşleşme oranı <0.6 olan cümle otomatik düz altyazıya döner, `SUBTITLE_KARAOKE=0` kapatır |
| Kelime zamanlarının render'a taşınması | **eklendi** | `WhiteboardVideoAgent` → `voice_words.json` → `renderFrames(..., wordsPath)` → `render.py --words` |
| Arka plan müziği + otomatik kısma (ducking) | **eklendi** | `WhiteboardVideoAgent.encodeVideo()`: `sidechaincompress` ile konuşurken müzik ~%84 kısılır, giriş/çıkış fade'i; `MUSIC_PATH` / `assets/music/` / `MUSIC_VOLUME` |
| Ücretsiz varsayılan müzik | **eklendi** | `src/whiteboard/assets/music/paper_plucks.mp3` (12 s, kendi üretimimiz, telifsiz, 142 KB) |
| Paralel kare çizimi | **eklendi** | `render.py`: `RENDER_WORKERS` / `--workers`, sahne sınırlarından bölme, tohumlar sahne numarasına bağlı → çıktı aynı; hata olursa seri çizime döner |
| Trend adaylarını puanlama + zayıf konuyu reddetme | **eklendi** | `TrendAgent.scoreTopic()` (somutluk/soru/sayı + ceza: soyut, magazin, aşırı uzun); adaylar puana göre sıralanıp modele öyle verilir |
| Süre kontrolünün 30-45 sn'ye çekilmesi | **düzeltildi** | `QualityAgent`: eski 35-62 sn bandı 25-55 sn'ye, uyarı bandı 28-48 sn'ye alındı; altyazı parça sayısı kontrolü eklendi |

Doğrulama: `npm test` **18/18** (4 yeni trend puanlama testi). Sahte ses ajanıyla
uçtan uca çalıştırıldı: 12 sahne / 29.9 s / 898 kare, `cover.jpg` üretildi, müzik
logda `paper_plucks.mp3, ses 16%` olarak göründü, çıktı videosunda tek AAC ses
akışı (konuşma + müzik karışımı) var. Karelerden alınan altyazı bandında aktif
kelimenin sarı bant + koyu yazıyla vurgulandığı gözle doğrulandı.
Paralel render testi (6 sahne, 360 kare): seri 4.07 s → 3 işçi 3.32 s (başlatma
dahil); seri/paralel kareler arasındaki en büyük fark 3/255 (JPEG yuvarlaması,
gözle ayırt edilemez).

Kalan (bilinçli olarak yapılmadı): A/B stil denemeleri (tek stil oturdu, veri
toplamadan bölmek riskli) ve `scenes.py` kataloğunun emekliye ayrılması (anahtarsız
yedek yol olarak değerli). `ScriptAgent` / `WhiteboardVideoAgent` dosya bölünmesi
de davranış değiştirmediği için ertelendi.

## 9. Gerçek çalıştırma hatası sonrası düzeltmeler (Windows, qwen2.5:7b)

Kullanıcının ilk gerçek denemesi **20 dakika sonra hata** verdi:
`Senaryo üretilemedi (7 cümle, 78 kelime)`. Kök nedenler ve yapılanlar:

| # | Kök neden | Düzeltme |
|---|---|---|
| 1 | **Araştırma yanlış maddeye gitti**: "Buzun sırrı ne?" → Wikipedia "Mehmed Selim **Sırrı** Paşa" maddesi. Üç "olgu" bir Osmanlı paşası hakkındaydı, senaryo ise buzdan yazılmaya çalışıldı | `ResearchAgent`: `buildSearchQuery()` (soru/süs kelimeleri + Türkçe ekler atılır), `pickBestArticle()` (ilk sonucu körlemesine almaz; ana kelime madde/özet içinde geçmeli), `relevanceScore()` (gövde karşılaştırması: **bal ≠ balık**). Örtüşme `RESEARCH_MIN_MATCH` altındaysa araştırma atlanır |
| 2 | **Uzun cümleler atılıyordu**: model 17-38 kelime yazıyor, `checkSentence` 16 kelime üstünü "çok uzun" diye siliyordu ("çok uzun (26)×1, (28)×1, (31)×1" satırları) | `splitLongSentence()`: virgül/bağlaç sınırından bölme, bağlaç korunur (`… oluşur, bu yapı sayesinde …`). `sanitizeScenes()` artık bölüyor, atmıyor |
| 3 | **Kısa cümleler de atılıyordu** ("çok kısa (4)×4") | Kısa cümle önceki cümleye virgülle eklenir; sonda kalan parça tek cümle olarak tutulur |
| 4 | **Sonsuz/uzun yeniden üretim**: 3 deneme × (plan + 2 bölüm + 3 ek tur) ≈ 20 dk, sonunda hata | `SCRIPT_BUDGET_SEC` (varsayılan 600 s), ek tur 3→2, "ilerleme yoksa dur" kontrolü |
| 5 | **Hatada çıktı yok**: 7 cümle/78 kelime elde varken akış hata verdi | `SCRIPT_FALLBACK_SCENES`/`SCRIPT_FALLBACK_WORDS` (6/55): kusurlu ama izlenebilir senaryo kabul edilir, uyarı basılır |
| 6 | **Grounding aşırı katı**: "1. sahne (0)" gibi 0-99 sayılar da halüsinasyon sayılıyor, `3.000` ile `3000` eşleşmiyordu | `canonicalNumber()` (binlik/ondalık normalizasyonu) + yalnızca `GROUNDING_MIN_NUMBER` (100) ve üzeri denetlenir |
| 7 | **Trend puanı "piramitleri" içindeki "mit"i magazin sayıyordu** | `\p{L}` sınırı: `mit` artık yalnızca tam kelimeyken ceza alır. "sır/sırrı/bilmece/hikayesi" başlıkları -2; kabul eşiği 2 → 3 |

Doğrulama (Ollama olmadan, sahte LLM ile gerçek akış):
- Aynı senaryo (7b'nin uzun cümleleri) artık **1. denemede** geçiyor: 8 sahne, 88 kelime, ~30 sn, **3 LLM çağrısı** (önce 12).
- Bütçe dolduğunda/denemeler tükendiğinde hata yerine uyarıyla video üretiliyor (7 sahne, 83 kelime, ~29 sn).
- Araştırma testleri gerçek olayı kapsıyor: "Buzun sırrı ne?" + "Sırrı Paşa" → **null**; "Buz" → seçilir; "bal" ≠ "balık".
- `npm test` → **27/27** (9 yeni test: `test/research.test.js`, `test/scriptSplit.test.js`).
- `npm run whiteboard-demo` → 46.2 s / 1386 kare / 8.4 MB video, render yolu bozulmadı.

## 10. "10 dakika bekliyorum, aynı hata" turu (Gemini + yavaşlık)

Kullanıcının logu: Gemini her çağrıda `TimeoutError` / `fetch failed` → Ollama'ya
düşüyor → 7b CPU'da araştırma 338 sn, plan 554 sn → video hiç çıkmıyor.

| Sorun | Düzeltme |
|---|---|
| Model adı emekliye ayrıldı (`gemini-2.0-flash` → 404 "use models/X") | `src/llm/gemini.js`: 404 gövdesindeki öneri otomatik benimsenir; yoksa model listesinden en yeni flash seçilir. `GEMINI_MODEL` boş bırakılabilir |
| Bağlantı hatasında istek asılı kalıyordu | `GEMINI_TIMEOUT_MS` (45 sn) + `AbortSignal.timeout`, ağ hatasında üstel bekleme ile `LLM_RETRIES` (2) tekrar |
| `fetch failed` nedeni görünmüyordu | Gerçek kod yazılıyor (ECONNRESET/ENOTFOUND/TimerError); Windows IPv6 takılmasına karşı `dns.setDefaultResultOrder('ipv4first')` |
| Gemini hatası → sessizce 10 dk yavaş model | `LLM_NO_FALLBACK` (0/1) + devre kesici (`LLM_BREAKER_FAILURES=2`): iki hatadan sonra kalan adımlar boşuna beklemez |
| Ollama çağrısı sonsuza kadar sürebiliyordu | `OLLAMA_TIMEOUT_MS` (5 dk) + `OLLAMA_SLOW_WARN_MS` (90 sn) yavaşlık uyarısı + 404'te "ollama pull …" mesajı |
| Senaryo için 5-6 LLM çağrısı (CPU'da ~20 dk) | `SCRIPT_SINGLE_PASS=auto`: ollama ile senaryo **tek çağrıda** yazılır (plan+bölüm+ek turlar yok) → ~5-7 dk |
| Yarım JSON | `parseJsonContent` kapanmamış `{`/`[` onarımı; `finishReason` loglanır |
| Vision modeli de eski adsız/300 token | `geminiVision` ortak istemciyi kullanır (model otomatik), `maxOutputTokens` 2048, JPEG/PNG/WebP mime sniffing |
| Uydurma "doğrulanmış bilgi" ("toz şeker yedirmek kanunen yasaldır") | `RESEARCH_FACT_OVERLAP` 0.30 → 0.45 + olgudaki sayı/tarihler kaynakta olmalı |
| `doctor` Gemini'yi hiç denemiyordu | Gerçek istek: modeli çözer, 1 cümle üretir, süreyi yazar; Ollama için 12 kelimelik hız ölçümü ve GPU ipucu |

Doğrulama: sahte `fetch` ile 7 senaryo (`test/provider.test.js`):
404 model önerisi → yeni adla devam; 503 → tekrar; ağ kopması → denemeler
tükenince Ollama; `LLM_NO_FALLBACK=1` → hata; devre kesici → Gemini hiç
denenmez; yarım JSON onarımı; model adı önerisi/model seçimi.
`npm test` → **34/34**. Tek geçiş simülasyonu: 13 cümlelik girdi → **1 LLM
çağrısı**, 11 sahne, 86 kelime, ~30 sn senaryo.

## 11. Gemini kotası dolduğunda (429) yeni yol

Kullanıcının anahtarı ücretsiz kota sınırına dayandı: `429 exceeded your current quota`.
Bağlantı ve model adı artık sorunsuz; engel yalnızca kota.

| İş | Durum | Nerede |
|---|---|---|
| Kota hatasını ayırt etme | **eklendi** | `doctor`: 429'da "Kota doldu (429) — bağlantı çalışıyor" + yeni anahtar/alternatif önerisi (internet/VPN önerisi kaldırıldı) |
| OpenAI uyumlu ücretsiz sağlayıcılar | **eklendi** | `provider.js`: `groq`, `openrouter`, `cerebras`, `together`, `lmstudio`, `llamacpp`, `custom` (`LLM_API_URL`). `LLM_API_KEY` + `LLM_MODEL` yeterli |
| `response_format` desteklemeyen sağlayıcı | **eklendi** | 400 alınca JSON modu olmadan tekrar dener |
| 429/5xx/ağ hatası | **eklendi** | `Retry-After`/üstel bekleme ile tekrar, `LLM_NO_FALLBACK` ve devre kesici aynı şekilde geçerli |
| Yavaş Ollama'da sessizlik | **eklendi** | `ollamaClient` artık `stream: true`; 5 sn'de bir `Ollama yazıyor… N karakter, X sn` satırı, sonunda parça/süre özeti |
| doctor'da özel sağlayıcı | **eklendi** | gerçek istek + model + URL + süre |

Doğrulama: `test/customProvider.test.js` (5 test) — hazır URL, `response_format`
400 → tekrar, 429 → tekrar, `LLM_MODEL` boş hatası, NDJSON akış birleştirme.
`npm test` → **39/39**.

Not: Groq/OpenRouter/Cerebras'ın gerçek uçlarına sandbox'tan erişilemiyor;
istek biçimi (OpenAI `/chat/completions`) sahte fetch ile doğrulandı, canlı
doğrulama kullanıcı makinesinde `npm run doctor` ile yapılacak.

## 12. ".env'i tamamen düzelt" turu

Kullanıcı `.env` dosyasının tamamını yapıştırdı ve "bunu tamamen düzelt" dedi.
Dosyada üretimi sessizce bozan satırlar vardı:

| Satır | Sorun | Sonuç |
|---|---|---|
| `GROUNDING_MIN_NUMBER=10cls` | `Number('10cls')` = `NaN` | uydurma-sayı kontrolü sessizce kapandı → "kaynakta olmayan sayı" videoya girdi |
| `GROUNDING_MIN_NUMBER=1` (ikinci kez) | tekrarlanan anahtar | son satır kazandı, eşik 1'e düştü (kontrol fiilen kapalı) |
| `LLM_PROVIDER=gemini` + sonra `=groq` | tekrarlanan anahtar | hangisinin geçerli olduğu belirsiz |
| `LLM_API_KEY=gsk_…X.  ` | sonda nokta + boşluk | 401; anahtar geçersiz |
| `LLM_MODEL=…   ` | sonda boşluk | model adı bulunamaz |
| `VISION_MODEL=gemini-3.8-flash` | uydurma model adı | 404 / vision sessizce atlanır |
| `SCRIPT_SINGLE_PASS`, `IMAGE_429_RETRIES`, `LLM_API_TIMEOUT_MS`, `RESEARCH_FACT_OVERLAP` | hiç yok | tek geçiş kapalı (yavaş), 429'da tekrar yok |

| İş | Durum | Nerede |
|---|---|---|
| `.env` doğrulayıcı | **eklendi** | `src/utils/envCheck.js` — `validateEnvFile()` / `summarizeIssues()`; sayı biçimi + aralık, tekrarlanan anahtar, sonda boşluk/nokta, bilinmeyen sağlayıcı |
| doctor | **eklendi** | `.env içeriği` satırı: temizse ✅, hata varsa ❌ + düzeltme önerisi |
| doctor | **eklendi** | `Görsel doğrulama` satırı: vision anahtarı yok ya da vision=gemini + birincil≠gemini ise uyarı (kota ayrı) |
| üretim öncesi denetim | **eklendi** | `autoVideo` `.env` hatalıysa **hiç başlamaz** (hızlı başarısız), uyarıları yazdırır |
| temiz dosya | **eklendi** | `.env.duzeltilmis`: tek geçiş, Groq birincil, `VISION_CHECK=0`, `GROUNDING_MIN_NUMBER=10`, sonda boşluk yok |
| testler | **eklendi** | `test/envCheck.test.js` (7 test) — `10cls`, tekrarlanan anahtar + satır numarası, sonda nokta/boşluk, bilinmeyen sağlayıcı, aralık dışı sayı, yorum/boş satır |

`npm test` → **46/46**. Doğrulama: bozuk `.env` ile `auto-video` çalıştırıldı →
4 sorun yazdırıp üretime girmeden çıktı; `.env.duzeltilmis` → `0 sorun`.

Güvenlik: iki anahtar sohbete düz metin yapıştırıldı → **iptal edilip
yenilenmeli** (console.groq.com/keys, aistudio.google.com/apikey).

## 13. "Anahtar 401 veriyor" — değer okunurken düzeltiliyor

`.env.duzeltilmis` yüklendikten sonra kullanıcı yeni Groq anahtarını sohbetten
satıra yapıştırdı; `doctor` ve `auto-video` **401 `invalid_api_key`** verdi.
Sebep: değerin sonunda kalan **nokta** (`LLM_API_KEY=gsk_...0mb6X.`). Dosya
"geçerli" görünüyordu, uyarı üretim akışını durdurmuyordu.

| İş | Durum | Nerede |
|---|---|---|
| Ayrıştırıcı (paylaşılan) | **eklendi** | `envCheck.js`: `parseEnvContent()`, `sanitizeEnvValue()` — tırnak, `# yorum`, boşluk, `_KEY/_TOKEN/_SECRET/_ID/_MODEL/_URL` alanlarında sondaki nokta |
| `.env` yükleyici | **eklendi** | `envLoad.js`: değerleri temizleyerek `process.env`'e yazar, `cleaned` raporu üretir, kabuk değerini ezmez, tek kez okur |
| Yükleme sırası | **eklendi** | `envBootstrap.js` giriş betiklerinin **ilk** import'u (`autoVideo`, `doctor`, `index`, `whiteboardDemo`, `youtubeAuth`, `initEnv`) — modül seviyesindeki `GROUNDING_MIN_NUMBER` gibi sabitler artık temiz değeri görür; `config.js` de yedek olarak çağırır |
| 401 hata mesajı | **eklendi** | `provider.js`: `anahtar reddedildi — LLM_API_KEY: 56 karakter · gsk_…b6X` (tam anahtar asla yazılmaz), 401/403 tekrar denenmez |
| `doctor` uyarı seviyesi | **eklendi** | uyarı artık ❌/✅ değil **⚠️ ** olarak basılır ve "sorun" sayılmaz; sonda `⚠️ N uyarı var (üretim çalışır)` |
| `doctor` anahtar biçimi | **eklendi** | `keyFormatWarning()`: groq `^gsk_[A-Za-z0-9]{40,}$`, openrouter `sk-or-v1-…`, gemini, anthropic |

Doğrulama: `.env`'e `LLM_API_KEY=gsk_TESTKEY0mb6X.   ` yazıldı →
`process.env.LLM_API_KEY === "gsk_TESTKEY0mb6X"`, `doctor` iki ⚠️ satırı yazdı
(`.env içeriği`, `LLM anahtarı`), `auto-video` uyarıyla **devam etti** (hata yok).
`npm test` → **54/54** (`test/envLoad.test.js` 7 test + 401 parmak izi testi).

## 14. Model adı 404 — "llama-3.3-70b-versatile does not exist"

Anahtar düzeldikten sonra (56 karakter, nokta temizlendi) sıradaki hata model adıydı:
Groq bu modeli kaldırmış, `404 code:"model_not_found"`. Sabit model adı yazmak
kırılgan: adlar aylar içinde değişiyor.

| İş | Durum | Nerede |
|---|---|---|
| 404 model → canlı liste | **eklendi** | `provider.js`: `GET {base}/models`, `pickModel()` ile sohbet modeli seçimi, istek **bir kez** yeni modelle tekrar (sonsuz döngü koruması: `modelSwaps`) |
| `LLM_MODEL` boş | **değişti** | Artık hata değil: model listeden seçilir (eski davranış: `LLM_MODEL tanımlı değil` hatası) |
| Model seçim kuralları | **eklendi** | ses/gömme/görsel/moderasyon modelleri elenir (`MODEL_BLOCK`); tercih sırası `gpt-oss-120b → llama-3.3-70b → llama-3.1-70b → qwen3-32b → kimi-k2 → llama-4-maverick → mixtral → llama-3.1-8b-instant → gemma` |
| Seçilen modeli hatırlama | **eklendi** | `currentModel()` — doctor gerçekten kullanılan modeli yazar |
| `doctor` mesajları | **düzeltti** | eskiden 404'te de "401 = anahtar geçersiz" yazıyordu; artık 401/403 → anahtar, 404 → model, 429 → kota ayrı öneri. Hata varsa sağlayıcının model listesi de basılır |
| Model listesi komutu | **eklendi** | `npm run models [-- groq]` → `src/scripts/listModels.js`, önerilen model `→` ile işaretli |
| `.env` örnekleri | **güncellendi** | `.env.duzeltilmis` + `.env.example`: `LLM_MODEL=` boş bırakılabilir (açıklamalı) |

Doğrulama: sahte Groq ucuyla (404 → `/models` → başarı) uçtan uca denendi:

```
❌ LLM (groq): API hatası (404): The model `llama-3.3-70b-versatile` does not exist…
✅ LLM (groq): openai/gpt-oss-120b · https://api.groq.com/openai/v1 · otomatik seçildi
⚠️  LLM_MODEL satırı: .env'deki LLM_MODEL sağlayıcıda yok → notepad .env → LLM_MODEL=openai/gpt-oss-120b
```

`npm test` → **55/55** (yeni: model boş → otomatik seçim, 404 → listeden değiştir).
````

## File: src/agents/TrendAgent.js
````javascript
import { XMLParser } from 'fast-xml-parser';
import { askLLM } from '../llm/provider.js';
import { storage } from '../storage.js';
import { log } from '../logger.js';

const RSS_SOURCES = [
  {
    category: 'gündem',
    url: 'https://trends.google.com/trending/rss?geo=TR'
  },
  {
    category: 'bilim-teknoloji',
    url: 'https://feeds.bbci.co.uk/turkce/rss.xml'
  },
  {
    category: 'ilginç bilgiler',
    url: 'https://www.reddit.com/r/todayilearned/top/.rss?t=day'
  }
];

// Ollama/RSS olmadığında da tekrar etmeyen, çizilebilir "ilginç bilgi" konuları
const EVERGREEN_TOPICS = [
  { topic: 'Uzayda neden ses duyulmaz?', category: 'bilim' },
  { topic: 'Karıncalar kendi ağırlıklarının kaç katını taşır?', category: 'ilginç bilgiler' },
  { topic: 'Neden esneriz ve esnemek bulaşıcı mıdır?', category: 'bilim' },
  { topic: 'Osmanlı ordusu neden Mehter marşıyla yürürdü?', category: 'tarih' },
  { topic: 'Kahve dünyayı nasıl değiştirdi?', category: 'tarih' },
  { topic: 'Buz neden kaygandır?', category: 'bilim' },
  { topic: 'İnsan beyni günde kaç düşünce üretir?', category: 'bilim' },
  { topic: 'Neden uçağımızın penceresi yuvarlak?', category: 'teknoloji' },
  { topic: 'Deniz suyu neden tuzludur?', category: 'bilim' },
  { topic: 'Gökyüzü neden mavidir?', category: 'bilim' },
  { topic: 'Mısır piramitleri nasıl inşa edildi?', category: 'tarih' },
  { topic: 'Neden bazı insanlar sivrisinekleri çeker?', category: 'ilginç bilgiler' },
  { topic: 'Bir gün gerçekten 24 saat mi?', category: 'bilim' },
  { topic: 'Neden rüya görürüz?', category: 'bilim' },
  { topic: 'Dünyanın en derin çukuru nerede?', category: 'gizem' },
  { topic: 'Neden yaşlanırız?', category: 'bilim' },
  { topic: 'Elektrikli araç bataryası neden yavaş şarj olur?', category: 'teknoloji' },
  { topic: 'Neden bazı yemekler acıdır?', category: 'ilginç bilgiler' },
  { topic: 'İstanbul fethinde hangi teknoloji kullanıldı?', category: 'tarih' },
  { topic: 'Neden aynada kendimizi tanırız?', category: 'bilim' },
  { topic: 'Deniz fenerleri gemilere nasıl yol gösterir?', category: 'teknoloji' },
  { topic: 'Neden kediler kutulara girer?', category: 'ilginç bilgiler' },
  { topic: 'Atlantik Okyanusu neden genişliyor?', category: 'bilim' },
  { topic: 'Neden limon suyu yaraya acıtır?', category: 'ilginç bilgiler' },
  { topic: 'Para nasıl icat edildi?', category: 'tarih' },
  { topic: 'Neden bazı geceler yıldızlar daha parlak?', category: 'gizem' }
];

// İngilizce başlıklar (Reddit/TIL) olduğu gibi konu seçilmesin
const ENGLISH_HINTS = /\b(the|that|this|was|were|and|with|from|people|about|when|they|which|after|before|over|into|his|her|their|until|ended|secret|story|stories|world|life|lives|king|queen|famous|history|hidden|truth|reason|power|money|game|night|party|hotel|death|murder|gold|war|love|best|worst|weird|strange|city|food|water|sleep|dream|man|woman|body|brain|human|science|space|earth|animal|stone|ship|plane|car|house|school|doctor|music|movie|film|singer|actor|president|army|soldier|balloon|jumping|lethal|accidents|trend|fad|popular|ancient|roman|greek|daily|first|last|great)\b/i;

// Türkçe soru/kip işaretleri: konu Türkçe yazılmamışsa burada da eşleşmez
const TURKISH_MARKERS = /\b(neden|nasıl|niçin|hangi|kaç|kim|nerede|midir|mıdır|mudur|müdür|gerçek|sır|sırrı|hikaye|hikayesi|tarihi|aslında)\b/i;

const CATEGORIES = [
  'teknoloji',
  'tarih',
  'ilginç bilgiler',
  'gizem',
  'bilim',
  'eğlence',
  'gündem'
];

export class TrendAgent {

  async fetchCandidates() {
    const parser = new XMLParser({
      ignoreAttributes: false,
      processEntities: false
    });

    const items = [];

    for (const source of RSS_SOURCES) {
      try {
        const res = await fetch(source.url, {
          headers: { 'User-Agent': 'LocalAgentTeam/1.0' }
        });

        if (!res.ok) continue;

        const xml = await res.text();
        const parsed = parser.parse(xml);

        const feedItems =
          parsed?.rss?.channel?.item ||
          parsed?.feed?.entry ||
          [];

        const list = Array.isArray(feedItems) ? feedItems : [feedItems];

        for (const entry of list.slice(0, 8)) {
          const rawTitle = typeof entry.title === 'object'
            ? entry.title['#text']
            : entry.title;

          if (rawTitle) {
            items.push({
              sourceCategory: source.category,
              title: String(rawTitle).trim()
            });
          }
        }
      } catch (err) {
        log('TrendAgent', `RSS okunamadı (${source.url}): ${err.message}`, 'WARN');
      }
    }

    log('TrendAgent', `Toplam ${items.length} aday başlık toplandı.`);
    return items;
  }

  normalize(topic) {
    return String(topic || '')
      .toLocaleLowerCase('tr')
      .replace(/[^\p{L}\p{N}\s]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  isUsed(topic, usedTopics) {
    const target = this.normalize(topic);
    if (!target) return true;
    return usedTopics.some((used) => {
      const other = this.normalize(used);
      if (!other) return false;
      return other === target || other.includes(target) || target.includes(other);
    });
  }

  /**
   * Konu Türkçe ve kısa mı? (İngilizce TIL başlıkları, çok uzun cümleler reddedilir.)
   */
  isTurkishTopic(topic) {
    const text = String(topic || '').trim();
    if (text.length < 12 || text.length > 90) return false;
    if (text.split(/\s+/).length > 14) return false;

    const hasTurkishChars = /[ğüşıöç]/i.test(text);
    const hasTurkishMarker = TURKISH_MARKERS.test(text);
    const hasEnglish = ENGLISH_HINTS.test(text);

    // Hiç Türkçe karakter ve Türkçe kalıp yoksa ("Elvis'in Las Vegas secret") reddet
    if (!hasTurkishChars && !hasTurkishMarker) return false;
    // İngilizce kelime + Türkçe karakter yoksa reddet
    if (hasEnglish && !hasTurkishChars) return false;
    // İngilizce kelimeyle karışmış başlık ("... Las Vegas secret") reddet
    if (hasEnglish && hasTurkishChars) return false;

    return true;
  }

  /** Her durumda çalışan yedek: geçmişte işlenmemiş ilginç konu seçer. */
  pickEvergreen(usedTopics, recentCategories = []) {
    const fresh = EVERGREEN_TOPICS.filter((item) => !this.isUsed(item.topic, usedTopics));
    const pool = fresh.length ? fresh : EVERGREEN_TOPICS;
    const notRecent = pool.filter((item) => !recentCategories.includes(item.category));
    const choices = notRecent.length ? notRecent : pool;
    const picked = choices[Math.floor(Math.random() * choices.length)];
    return {
      topic: picked.topic,
      category: picked.category,
      popularityScore: 70,
      reason: 'Yedek konu listesinden seçildi (tekrar etmeyen ilginç bilgi).',
      source: 'evergreen'
    };
  }

  /**
   * Başlık kalitesini 0-10 arası puanlar: somut mu, soru mu, çizilebilir mi,
   * magazin/efsane mi? Aday listesini sıralamak ve zayıf konuyu reddetmek için.
   */
  scoreTopic(title) {
    const text = String(title || '').trim();
    if (!text) return -5;
    let score = 3;
    const words = text.split(/\s+/).filter(Boolean).length;
    if (/\d/.test(text)) score += 2;                                   // sayı = somutluk
    if (/(neden|nasıl|niçin|ne kadar|hangi|mi\?|mı\?)/i.test(text)) score += 2;
    if (/(bulundu|keşfedildi|icat|yapıldı|kullanılır|olur|bozulmaz|saklanır|üretilir)/i.test(text)) score += 1;
    if (words >= 3 && words <= 9) score += 1;
    if (words > 12) score -= 2;
    if (text.length > 80) score -= 2;
    // \p{L} sınırı şart: "piramitleri" içindeki "mit" ceza almamalı
    if (/(?<!\p{L})(gizem|gizemli|efsane|efsanevi|mit|söylenti|iddia|dedikodu|magazin|ünlü|skandal|komplo)(?!\p{L})/iu.test(text)) {
      score -= 5;
    }
    // "sırrı / bilmece / hikayesi" gibi başlıklar somut soru sormaz, çizilemez
    if (/(?<!\p{L})(sır|sırr[ıi]|sırlar|bilmece|bilmecesi|hikaye|hikayesi)(?!\p{L})/iu.test(text)) {
      score -= 2;
    }
    if (/(ilginç|inanılmaz|şaşırtıcı|harika|mükemmel|inanılmaz)/i.test(text)) score -= 2;
    return Math.max(-5, Math.min(10, score));
  }

  async pickDailyTopic() {
    const candidates = await this.fetchCandidates();
    const usedTopics = await storage.getUsedTopics();
    const recentCategories = await storage.getRecentCategories(6);

    // Başlıkları puana göre sırala: model en umut verici adayları önce görsün
    const scored = candidates
      .map((item) => ({ ...item, score: this.scoreTopic(item.title) }))
      .filter((item) => item.score > -2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);

    const candidateList = scored
      .map((item, idx) => `${idx + 1}. [${item.sourceCategory}] ${item.title} (uygunluk: ${item.score}/10)`)
      .join('\n');

    const usedList = usedTopics.slice(-60).join(', ') || 'Yok';

    const buildPrompt = (strict) => [
      `Kategorilerimiz: ${CATEGORIES.join(', ')}`,
      '',
      'Güncel aday başlıklar (bunlardan seçebilir veya bu kategorilerden çok ilgi çekici özgün bir konu belirleyebilirsin):',
      candidateList || '(kaynak bulunamadı)',
      '',
      'DAHA ÖNCE İŞLENEN KONULAR (BUNLARI KESİNLİKLE TEKRAR SEÇME, benzerini de seçme):',
      usedList,
      '',
      `SON KULLANILAN KATEGORİLER (mümkünse farklı bir kategori seç): ${recentCategories.join(', ') || 'Yok'}`,
      '',
      'Kurallar:',
      '- Konu ailede izlenebilir olsun: küfür, cinsellik, şiddet, siyaset, dedikodu veya ünlü magazini SEÇME.',
      '- Konu UYDURMA olmasın: gerçek, doğrulanabilir bir bilgi sorusu seç (ör. "Bal neden bozulmaz?").',
      '  Kurgu karakteri, çizgi film, efsane veya "gizemli hayat" tarzı belirsiz başlık seçme.',
      '- Konu tek bir somut cevabı olan bir soru olsun; "neden/nasıl/ne kadar" ile kurulabilsin.',
      '- En iyi konular: bilim, doğa, tarih, teknoloji, günlük hayat, sağlık, psikoloji, ekonomi.',
      '- "topic" alanı TÜRKÇE olacak. İngilizce başlığı olduğu gibi kopyalama; Türkçeye çevirip kısalt.',
      '- "topic" en fazla 8 kelime ve 70 karakter olsun; sonunda nokta olmasın.',
      '- Konu beyaz tahtaya keçeli kalemle somut nesneler çizilerek anlatılabilir olmalı.',
      '- Az bilinen, şaşırtıcı bir bilgi içermeli; "neden/nasıl" sorusuna cevap vermeli.',
      '- 30-45 saniyelik videoya sığacak tek bir odak konusu seç.',
      strict ? '- Önceki cevabın uygun değildi (tekrar/İngilizce/çok uzun). TAMAMEN farklı, TÜRKÇE, kısa bir konu seç.' : '',
      '',
      'Sadece şu JSON formatında yanıt ver:',
      '{',
      '  "topic": "Seçilen konu başlığı",',
      '  "category": "kategori adı",',
      '  "popularityScore": 1-100 arası sayı,',
      '  "reason": "Seçim nedeni"',
      '}'
    ].filter(Boolean).join('\n');

    const system = 'Sen viral YouTube Shorts içerik araştırmacısısın. Sadece JSON döndür.';

    let result = null;
    for (const strict of [false, true]) {
      try {
        const candidate = await askLLM({
          system,
          prompt: buildPrompt(strict),
          json: true,
          temperature: strict ? 1.0 : 0.85
        });
        if (!candidate?.topic) continue;
        if (!this.isTurkishTopic(candidate.topic)) {
          log('TrendAgent', `Konu Türkçe/kısa değil, reddedildi: "${candidate.topic}"`, 'WARN');
          continue;
        }
        if (this.isUsed(candidate.topic, usedTopics)) {
          log('TrendAgent', `Tekrar eden konu reddedildi: "${candidate.topic}"`, 'WARN');
          continue;
        }
        const quality = this.scoreTopic(candidate.topic);
        if (quality < 3) {
          log(
            'TrendAgent',
            `Zayıf konu reddedildi (${quality}/10, soyut/magazin/çok uzun): "${candidate.topic}"`,
            'WARN'
          );
          continue;
        }
        candidate.qualityScore = quality;
        result = candidate;
        break;
      } catch (err) {
        log('TrendAgent', `Ollama konu seçemedi: ${err.message}`, 'WARN');
        break;
      }
    }

    if (!result) {
      result = this.pickEvergreen(usedTopics, recentCategories);
      log('TrendAgent', 'Yedek konu listesi kullanıldı.', 'WARN');
    }

    result.source = result.source || 'ollama';
    await storage.reserveTopic(result.topic, result.category);

    log(
      'TrendAgent',
      `Konu seçildi: "${result.topic}" [${result.category}] ` +
      `Puan: ${result.popularityScore}` +
      (result.qualityScore !== undefined ? ` | çizilebilirlik: ${result.qualityScore}/10` : '') +
      ` (${result.source})`
    );

    return result;
  }
}
````

## File: src/whiteboard/render.py
````python
"""Beyaz tahta sahnelerini kare kare PNG'ye çevirir.

Kullanım:
    python render.py --manifest manifest.json --out frames_dir [--fps 30] [--size 1080x1920]

manifest.json biçimi:
    {"fps": 30, "width": 1080, "height": 1920,
     "scenes": [{"id": "egyptian_vase", "duration": 4.0, "text": "..."}, ...]}

Her sahne sıfırdan çizilir. Kalem darbeleri gerçek bir marker gibi:
değişken kalınlıkta, uç birikmeli, darbeler arasında kalem kalkıp yeni
konuma gider. Renk dolguları yarı saydam bantlarla, soldan sağa sürülerek
doldurulur. Çizim sahne süresinin ilk %82'sinde biter; sonra el kareyi
terk eder ve çizim kısa bir süre ekranda kalır.
"""

import argparse
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

try:
    from PIL import Image, ImageChops, ImageDraw, ImageFilter  # noqa: E402
except ImportError:  # pragma: no cover - kullanıcıya anlaşılır mesaj
    raise SystemExit(
        "Pillow kurulu değil. Kurulum: python -m pip install -r requirements.txt"
    ) from None

from ink import (  # noqa: E402
    draw_fill_reveal,
    draw_partial,
    draw_stroke,
    make_fill,
    make_paper,
    path_length,
    truncate,
)
from scenes import SCENES, compose, get_scene, pick_scene_for_text  # noqa: E402
from subtitles import SubtitleRenderer, parse_srt, find_font  # noqa: E402

DRAW_FRACTION = 0.88     # çizim, sahne süresinin bu kadarında tamamlanır
DRAW_SPEED = 1500.0      # çizim hızı (1080px tuvalde piksel/saniye)
TRAVEL_TIME = 0.15       # iki darbe arasında kalemin havada gidiş süresi
FILL_TIME = 0.75         # bir renk dolgusunun sürülme süresi
EXIT_TIME = 0.55         # sahne sonunda elin kareyi terk etme süresi

SKIN = (223, 176, 140)
SKIN_DARK = (188, 141, 108)
SKIN_LIGHT = (240, 199, 168)


def _rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def make_hand_sprite(scale=1.0):
    """Yedek (vektörel) el sprite'ı — gerçek görsel yoksa kullanılır."""
    sx = scale
    W, H = int(1000 * sx), int(900 * sx)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def P(x, y):
        return (x * sx, y * sx)

    def box(x1, y1, x2, y2):
        return [x1 * sx, y1 * sx, x2 * sx, y2 * sx]

    d.polygon([P(6, 6), P(120, 52), P(104, 132)], fill=(24, 24, 24, 255))
    d.polygon([P(6, 6), P(118, 96), P(104, 132)], fill=(52, 52, 52, 255))
    _rounded(d, box(112, 46, 430, 170), int(26 * sx), fill=(252, 252, 252, 255),
             outline=(30, 30, 30, 255), width=int(5 * sx))
    _rounded(d, box(380, 52, 470, 164), int(16 * sx), fill=(28, 28, 28, 255))
    _rounded(d, box(150, 118, 300, 236), int(48 * sx), fill=SKIN_LIGHT,
             outline=SKIN_DARK, width=int(4 * sx))
    d.ellipse(box(230, 140, 620, 470), fill=SKIN, outline=SKIN_DARK, width=int(4 * sx))
    for x, y, rr in [(300, 150, 70), (390, 165, 66), (470, 185, 60), (545, 215, 54)]:
        d.ellipse(box(x - rr, y - rr * 0.72, x + rr, y + rr * 0.72), fill=SKIN_LIGHT,
                  outline=SKIN_DARK, width=int(4 * sx))
    d.polygon([P(430, 330), P(760, 300), P(980, 860), P(520, 900)], fill=SKIN,
              outline=SKIN_DARK)

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse(box(180, 150, 700, 520), fill=(0, 0, 0, 55))
    shadow = shadow.filter(ImageFilter.GaussianBlur(int(26 * sx)))
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.alpha_composite(shadow)
    out.alpha_composite(img)
    return out


ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")
HAND_PNG = os.path.join(ASSETS, "hand_marker.png")
HAND_META = os.path.join(ASSETS, "hand_marker.json")


def load_hand(target_width):
    """Gerçekçi el sprite'ını yükler ve ölçekler."""
    if os.path.exists(HAND_PNG):
        sprite = Image.open(HAND_PNG).convert("RGBA")
        meta = {"tip_x": 6, "tip_y": 6}
        if os.path.exists(HAND_META):
            with open(HAND_META, encoding="utf-8") as f:
                meta.update(json.load(f))
        factor = target_width / sprite.width
        sprite = sprite.resize(
            (max(1, int(sprite.width * factor)), max(1, int(sprite.height * factor))),
            Image.LANCZOS
        )
        sprite = extend_arm(sprite)
        shadow = Image.new("RGBA", sprite.size, (0, 0, 0, 0))
        shadow.putalpha(sprite.getchannel("A").point(lambda a: int(a * 0.30)))
        shadow = shadow.filter(ImageFilter.GaussianBlur(max(2, int(14 * factor))))
        return {
            "image": sprite,
            "shadow": shadow,
            "shadow_offset": (int(18 * factor), int(26 * factor)),
            "tip_x": meta["tip_x"] * factor,
            "tip_y": meta["tip_y"] * factor,
        }
    img = make_hand_sprite(target_width / 1000.0)
    scale = target_width / 1000.0
    return {"image": img, "shadow": None, "tip_x": 6 * scale, "tip_y": 6 * scale}


def extend_arm(img, y_frac=0.52, extra_ratio=1.15):
    """El sprite'ının kolunu aşağı doğru yumuşakça uzatır.

    Alt bölge dikeyde esnetilir; böylece ek yeri (dikiş) oluşmaz ve kalem
    karenin ortasında çizerken kol kadrajın dışına taşar.
    """
    w, h = img.size
    y0 = int(h * y_frac)
    new_h = h + int(h * extra_ratio)
    if y0 >= h - 2:
        return img

    out = Image.new("RGBA", (w, new_h), (0, 0, 0, 0))
    out.paste(img.crop((0, 0, w, y0)), (0, 0))
    lower = img.crop((0, y0, w, h)).resize((w, new_h - y0), Image.BICUBIC)
    out.alpha_composite(lower, (0, y0))

    # Yeni alt kenarda çok hafif sönümleme
    fade = Image.linear_gradient("L").resize((w, new_h), Image.BILINEAR)
    ramp = fade.point(lambda v: 255 if v < 205 else int(max(0, 255 - (v - 205) * 5.1)))
    out.putalpha(Image.composite(out.getchannel("A"), Image.new("L", (w, new_h), 0), ramp))
    return out


def make_variants(sprite, angles=(-7.0, 0.0, 6.0), scales=(0.96, 1.0, 1.05)):
    """Aynı el sprite'ından küçük açı/ölçek varyantları üretir.

    Her sahne farklı bir varyant kullanır; böylece aynı el tekrar ediyormuş
    hissi azalır. Döndürme kalem ucu etrafında yapılır, uç noktası korunur.
    """
    base_img = sprite["image"]
    tip = (sprite["tip_x"], sprite["tip_y"])
    pad = int(max(base_img.width, base_img.height) * 0.35)

    variants = []
    for angle in angles:
        for scale in scales:
            canvas = Image.new("RGBA", (base_img.width + pad * 2, base_img.height + pad * 2),
                               (0, 0, 0, 0))
            canvas.alpha_composite(base_img, (pad, pad))
            tip_pos = (tip[0] + pad, tip[1] + pad)
            rotated = canvas.rotate(angle, center=tip_pos, resample=Image.BICUBIC)
            if scale != 1.0:
                rotated = rotated.resize(
                    (int(rotated.width * scale), int(rotated.height * scale)), Image.LANCZOS
                )
                tip_pos = (tip_pos[0] * scale, tip_pos[1] * scale)
            bbox = rotated.getbbox()
            if not bbox:
                continue
            cropped = rotated.crop(bbox)
            variants.append({
                "image": cropped,
                "tip_x": tip_pos[0] - bbox[0],
                "tip_y": tip_pos[1] - bbox[1],
                "shadow": None,
            })

    out = []
    for v in variants:
        shadow = Image.new("RGBA", v["image"].size, (0, 0, 0, 0))
        shadow.putalpha(v["image"].getchannel("A").point(lambda a: int(a * 0.28)))
        shadow = shadow.filter(ImageFilter.GaussianBlur(8))
        v["shadow"] = shadow
        v["shadow_offset"] = (10, 14)
        out.append(v)
    return out or [sprite]


def paste_hand(frame, sprite, anchor, offset=(0, 0)):
    """Sprite'ın kalem ucunu `anchor` noktasına getirerek yapıştırır."""
    x = int(anchor[0] + offset[0] - sprite["tip_x"])
    y = int(anchor[1] + offset[1] - sprite["tip_y"])
    if sprite.get("shadow") is not None:
        sx, sy = sprite["shadow_offset"]
        frame.alpha_composite(sprite["shadow"], (x + sx, y + sy))
    frame.alpha_composite(sprite["image"], (x, y))


def _ease_in_out(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)



def autocrop_white(img, padding=18):
    """Beyaz kenar boşluklarını kırpar (üretilen görsellerde sık görülür)."""
    rgb = img.convert("RGB")
    diff = ImageChops.difference(rgb, Image.new("RGB", rgb.size, (255, 255, 255)))
    bbox = diff.getbbox()
    if not bbox or bbox == (0, 0, rgb.width, rgb.height):
        return rgb
    left, top, right, bottom = bbox
    left = max(0, left - padding)
    top = max(0, top - padding)
    right = min(rgb.width, right + padding)
    bottom = min(rgb.height, bottom + padding)
    if right - left < 80 or bottom - top < 80:
        return rgb
    return rgb.crop((left, top, right, bottom))


def split_line_and_color(img):
    """Üretilmiş illüstrasyonu siyah kontur ve renk dolgusu katmanlarına ayırır.

    Beyaz zemin şeffaf olur; koyu pikseller çizgi katmanına, doygun (renkli)
    pikseller boya katmanına gider. Böylece görsel önce kontur gibi "çizilip"
    ardından renkleri boyanabilir.
    """
    rgb = img.convert("RGB")
    lum = rgb.convert("L")
    sat = rgb.convert("HSV").getchannel("S")

    dark = lum.point(lambda v: 255 if v < 115 else 0)
    not_white = lum.point(lambda v: 255 if v < 244 else 0)
    not_dark = dark.point(lambda v: 0 if v else 255)
    colorful = sat.point(lambda v: 255 if v > 30 else 0)

    # Kenar yumuşaklığı için çok koyu olmayan ama açık da olmayan pikseller
    # hafif saydam çizgi olarak alınır (bant etkisi vermesin diye dar aralık)
    line_mask = ImageChops.lighter(dark, lum.point(lambda v: 60 if v < 148 else 0))
    color_mask = ImageChops.multiply(ImageChops.multiply(not_white, colorful), not_dark)

    line = rgb.copy()
    line.putalpha(line_mask)
    color = rgb.copy()
    color.putalpha(color_mask)
    return line, color


# Görsel cila ayarları (env ile kapatılabilir)
SHARPEN = float(os.environ.get("IMAGE_SHARPEN", "1") or 0)      # 0 = kapalı, 1-2 arası
LINE_BOOST = int(float(os.environ.get("IMAGE_LINE_BOOST", "1") or 0))  # 0 = kapalı, 1-2


def _thicken_line_layer(layer, strength=1):
    """Kontur katmanının alfasını genişletir (MaxFilter): çizgi kalınlaşır.

    Küçük görsellerde 1 px'lik çizgiler videoda kayboluyordu; bu adım onları
    marker kalınlığına getirir. Renk katmanına dokunulmaz.
    """
    if layer is None:
        return layer
    alpha = layer.getchannel("A")
    for _ in range(max(1, int(strength))):
        alpha = alpha.filter(ImageFilter.MaxFilter(3))
    out = layer.copy()
    out.putalpha(alpha)
    return out


class ImageSceneRenderer:
    """Hazır bir illüstrasyonu maske ile çizip sonra renklerini boyar.

    - Sahne süresinin ilk %68'inde siyah konturlar yukarıdan aşağıya açılır,
      kalem ucu açılma sınırını takip eder.
    - Kalan sürede renk katmanı soldan sağa süpürülerek (fırça gibi) dolar.
    """

    LINE_PHASE = 0.68
    COLOR_PHASE = 0.24
    EXIT_TIME = 0.45
    MAX_WIDTH_RATIO = 0.86
    MAX_HEIGHT_RATIO = 0.56

    def __init__(self, image_path, duration, fps, width, height, hand, seed=0, has_label=False):
        self.width = width
        self.height = height
        self.fps = fps
        self.duration = max(0.8, float(duration))
        self.n_frames = max(1, int(round(self.duration * fps)))
        self.hand = hand
        self.paper = make_paper(width, height, seed=19 + seed * 5).convert("RGBA")

        source = Image.open(image_path).convert("RGB")
        # Beyaz kenar boşluklarını kırp: görsel alanı doldursun
        source = autocrop_white(source)
        max_w = width * self.MAX_WIDTH_RATIO
        # Üstte bant yazısı, altta altyazı için boşluk bırakılır
        top_limit = height * (0.215 if has_label else 0.125)
        bottom_limit = height * 0.70
        avail_h = max(120.0, bottom_limit - top_limit)

        ratio = min(max_w / source.width, avail_h / source.height)
        size = (max(1, int(source.width * ratio)), max(1, int(source.height * ratio)))
        resized = source.resize(size, Image.LANCZOS)

        # Görsel cila: küçültmede yumuşayan çizgileri geri keskinleştir,
        # konturu kalınlaştır (videoda "keçeli kalem" hissi daha güçlü olur).
        if SHARPEN:
            resized = resized.filter(ImageFilter.UnsharpMask(radius=1.6, percent=int(115 * SHARPEN), threshold=3))

        self.size = size
        self.line_layer, self.color_layer = split_line_and_color(resized)
        if LINE_BOOST:
            self.line_layer = _thicken_line_layer(self.line_layer, LINE_BOOST)
        self.pos = ((width - size[0]) // 2, int(top_limit + (avail_h - size[1]) / 2))
        self.line_end = self.duration * self.LINE_PHASE
        self.color_end = self.line_end + self.duration * self.COLOR_PHASE

    # ------------------------------------------------------------- yardımcı

    def _scan_mask(self, progress):
        """Üstten aşağıya açılan maske (kenarı yumuşak)."""
        mask = Image.new("L", self.size, 0)
        draw = ImageDraw.Draw(mask)
        frontier = progress * self.size[1]
        solid = int(max(0, frontier - 12))
        if solid > 0:
            draw.rectangle([0, 0, self.size[0], solid], fill=255)
        band = 24
        for i in range(band):
            y = solid + i
            if y >= self.size[1]:
                break
            value = int(255 * (i / band))
            draw.rectangle([0, y, self.size[0], y + 1], fill=value)
        return mask, frontier

    def _brush_mask(self, progress):
        """Soldan sağa süpüren boya maskesi (dikey yumuşak kenar)."""
        mask = Image.new("L", self.size, 0)
        draw = ImageDraw.Draw(mask)
        frontier = progress * self.size[0]
        solid = int(max(0, frontier - 20))
        if solid > 0:
            draw.rectangle([0, 0, solid, self.size[1]], fill=255)
        band = 40
        for i in range(band):
            x = solid + i
            if x >= self.size[0]:
                break
            value = int(255 * (i / band))
            draw.rectangle([x, 0, x + 1, self.size[1]], fill=value)
        return mask, frontier

    # ------------------------------------------------------------- kare

    def frame(self, t):
        frame = self.paper.copy()
        line_progress = min(1.0, t / self.line_end) if self.line_end else 1.0
        eased = _ease_in_out(line_progress)

        mask, frontier = self._scan_mask(eased)
        line = self.line_layer.copy()
        line.putalpha(ImageChops.multiply(self.line_layer.getchannel("A"), mask))
        frame.alpha_composite(line, self.pos)

        color_progress = 0.0
        if t > self.line_end:
            color_progress = min(1.0, (t - self.line_end) / max(0.01, self.color_end - self.line_end))
            brush, _fx = self._brush_mask(_ease_in_out(color_progress))
            color = self.color_layer.copy()
            color.putalpha(ImageChops.multiply(self.color_layer.getchannel("A"), brush))
            frame.alpha_composite(color, self.pos)

        tip = None
        if t <= self.line_end:
            tip = (self.pos[0] + self.size[0] * 0.5,
                   self.pos[1] + min(self.size[1] - 2, frontier))
        elif t <= self.color_end:
            tip = (self.pos[0] + self.size[0] * color_progress * 0.92,
                   self.pos[1] + self.size[1] * 0.62)
        if self.hand is not None:
            if tip is not None:
                wobble = math.sin(t * 8.0) * 2.4
                paste_hand(frame, self.hand, tip, offset=(wobble, wobble * 0.3))
            else:
                leave = (t - self.color_end) / self.EXIT_TIME if self.color_end else 1.0
                if leave < 1.0:
                    e = _ease_in_out(min(1.0, leave))
                    paste_hand(frame, self.hand,
                               (self.pos[0] + self.size[0] * 0.9, self.pos[1] + self.size[1] * 0.62),
                               offset=(e * 900 * (self.width / 1080), e * 820 * (self.height / 1920)))
        return frame


class SceneRenderer:
    """Bir sahnenin kare kare çizimini yönetir."""

    def __init__(self, scene_id, duration, fps, width, height, hand, seed=0, objects=None):
        self.width = width
        self.height = height
        self.fps = fps
        self.duration = duration
        self.n_frames = max(1, int(round(duration * fps)))
        self.scale_x = width / 1080.0
        self.scale_y = height / 1920.0
        self.hand = hand

        # Kompozisyon verilmişse sahne nesnelerden kurulur (cümlenin anlamına göre)
        composed = compose(objects) if objects else []
        raw = composed if composed else get_scene(scene_id)
        self.paper = make_paper(width, height, seed=13 + seed * 7).convert("RGBA")

        rnd = random.Random(seed * 31 + 5)
        self.items = []
        for idx, (pts, color, width_px) in enumerate(raw):
            scaled = [(x * self.scale_x, y * self.scale_y) for x, y in pts]
            if width_px == 0:
                xs = [p[0] for p in scaled]
                ys = [p[1] for p in scaled]
                pad = 10
                bbox = (min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad)
                fx, fy, sprite, axis = make_fill(bbox, scaled, color, seed=idx)
                self.items.append({
                    "kind": "fill",
                    "bbox": (fx, fy, fx + sprite.width, fy + sprite.height),
                    "sprite": (fx, fy, sprite, axis),
                    "start": scaled[0],
                    "end": scaled[0],
                    "draw_time": FILL_TIME,
                    "length": 0.0,
                })
            else:
                self.items.append({
                    "kind": "stroke",
                    "pts": scaled,
                    "color": tuple(color),
                    "width": width_px * self.scale_x * rnd.uniform(0.92, 1.08),
                    "seed": idx * 17 + 3,
                    "start": scaled[0],
                    "end": scaled[-1],
                    "length": path_length(scaled),
                    "draw_time": max(0.22, path_length(scaled) / (DRAW_SPEED * self.scale_x)),
                })

        # Zamanlama: kalem havada gezinme + çizim süreleri
        raw_total = 0.0
        for i, item in enumerate(self.items):
            travel = 0.0
            if i > 0:
                dist = math.hypot(item["start"][0] - self.items[i - 1]["end"][0],
                                  item["start"][1] - self.items[i - 1]["end"][1])
                travel = min(0.32, TRAVEL_TIME + dist / (4200.0 * self.scale_x))
            item["travel"] = travel
            raw_total += travel + item["draw_time"]

        budget = max(0.6, DRAW_FRACTION * duration)
        fit = budget / raw_total if raw_total > 0 else 1.0
        # Her sahne kendi süresi içinde bitmeli: alt sınır çok düşük tutulur
        fit = min(2.5, max(0.02, fit))

        # Sahne başında el kadraja girer
        self.entry_time = min(0.45, duration * 0.12) if hand is not None else 0.0
        t = self.entry_time
        for item in self.items:
            t += item["travel"] * fit
            item["t_start"] = t
            t += item["draw_time"] * fit
            item["t_end"] = t
        self.draw_end = t

        # Tamamlanan darbeler için katman
        self.done_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        self.done_upto = 0

    # ---------------------------------------------------------------- zaman

    def state_at(self, t):
        """(index, mod, oran) döndürür. mod: 'entry' | 'travel' | 'draw' | 'hold'."""
        if t < getattr(self, "entry_time", 0.0):
            return 0, "entry", t / self.entry_time if self.entry_time else 1.0
        for i, item in enumerate(self.items):
            if t < item["t_start"]:
                return i, "travel", 0.0 if item["travel"] <= 0 else 1.0
            if t < item["t_end"]:
                span = item["t_end"] - item["t_start"]
                return i, "draw", (t - item["t_start"]) / span if span > 0 else 1.0
        return len(self.items), "hold", 1.0

    def _complete_until(self, index):
        """`index`'e kadar olan darbeleri kalıcı katmana işler."""
        while self.done_upto < index and self.done_upto < len(self.items):
            item = self.items[self.done_upto]
            if item["kind"] == "fill":
                fx, fy, sprite = item["sprite"][:3]
                self.done_layer.alpha_composite(sprite, (fx, fy))
            else:
                draw_stroke(self.done_layer, item["pts"], item["color"],
                            item["width"], seed=item["seed"])
            self.done_upto += 1

    # ---------------------------------------------------------------- çizim

    def _tip_for(self, index, mode, frac):
        """Kalem ucunun o andaki konumu (ve elin havada olup olmadığı)."""
        if mode == "entry":
            target = self.items[0]["start"] if self.items else (self.width / 2, self.height / 2)
            start = (self.width * 0.82, self.height * 1.04)
            e = _ease_in_out(frac)
            return (start[0] + (target[0] - start[0]) * e,
                    start[1] + (target[1] - start[1]) * e)

        if index <= 0 and mode != "draw":
            return self.items[0]["start"] if self.items else (self.width / 2, self.height / 2)

        if mode == "draw":
            item = self.items[index]
            if item["kind"] == "fill":
                x0, y0, x1, y1 = item["bbox"]
                return (x0 + (x1 - x0) * min(1.0, frac), y0 + (y1 - y0) * 0.55)
            vis = truncate(item["pts"], frac)
            return vis[-1] if vis else item["start"]

        # travel: bir önceki darbenin bitişinden yenisinin başına
        if index >= len(self.items):
            return None
        prev_end = self.items[index - 1]["end"] if index > 0 else self.items[0]["start"]
        nxt = self.items[index]["start"]
        e = _ease_in_out(frac)
        lift = math.sin(math.pi * min(1.0, frac)) * 16 * self.scale_x  # kalem havada
        return (prev_end[0] + (nxt[0] - prev_end[0]) * e - lift * 0.5,
                prev_end[1] + (nxt[1] - prev_end[1]) * e - lift)

    def frame(self, t):
        self._complete_until(self.state_at(t)[0])

        frame = self.paper.copy()
        if self.done_upto > 0:
            frame.alpha_composite(self.done_layer)

        index, mode, frac = self.state_at(t)

        if mode == "draw" and index < len(self.items):
            item = self.items[index]
            if item["kind"] == "fill":
                draw_fill_reveal(frame, item["sprite"], frac)
            else:
                visible = truncate(item["pts"], frac)
                if visible:
                    xs = [p[0] for p in visible]
                    ys = [p[1] for p in visible]
                    m = int(item["width"] * 3 + 24)
                    bx, by = int(min(xs) - m), int(min(ys) - m)
                    tile = Image.new("RGBA",
                                     (int(max(xs) - min(xs) + 2 * m), int(max(ys) - min(ys) + 2 * m)),
                                     (0, 0, 0, 0))
                    draw_partial(tile, visible, item["color"], item["width"], 1.0,
                                 seed=item["seed"])
                    frame.alpha_composite(tile, (bx, by))

        if self.hand is not None:
            tip = self._tip_for(index, mode, frac)
            if mode == "hold":
                # Sahne sonu: el kareyi yumuşak bir hareketle terk eder
                leave = (t - self.draw_end) / EXIT_TIME if self.draw_end else 1.0
                if leave < 1.0 and self.items:
                    last = self.items[-1]["end"]
                    e = _ease_in_out(leave)
                    paste_hand(frame, self.hand, last,
                               offset=(e * 900 * self.scale_x, e * 780 * self.scale_y))
            elif tip is not None:
                wobble = math.sin(t * 9.0) * 2.2 * self.scale_x
                paste_hand(frame, self.hand, tip, offset=(wobble, wobble * 0.35))

        return frame


def make_sheet(frame_paths, out_path, thumb_w=432):
    """Karelerden 4'lük bir önizleme (contact sheet) üretir."""
    if not frame_paths:
        return None
    # İlk/son kareler boş kâğıt ya da bitmiş çizim olabilir; aralardan seç
    fractions = (0.15, 0.4, 0.65, 0.9)
    picks = [frame_paths[min(len(frame_paths) - 1, int(f * len(frame_paths)))]
             for f in fractions]
    thumbs = []
    for fp in picks:
        img = Image.open(fp)
        ratio = thumb_w / img.width
        thumbs.append(img.resize((thumb_w, int(img.height * ratio)), Image.LANCZOS))
    height = max(t.height for t in thumbs)
    sheet = Image.new("RGB", (thumb_w * len(thumbs), height), (255, 255, 255))
    for i, t in enumerate(thumbs):
        sheet.paste(t, (i * thumb_w, 0))
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    sheet.save(out_path, quality=88)
    return out_path



# --------------------------------------------------------------------- etiket
# Beyaz tahtaya yazılan kısa başlık ("3000 YIL", "SU YOK" gibi).
# Her sahne için bir kez üretilip önbelleğe alınır: kare başına maliyet ~0.
_LABEL_CACHE = {}


def board_label(text, width, height):
    """Sahne etiketini marker yazısı gibi hazırlar (saydam katman)."""
    key = (text, width, height)
    cached = _LABEL_CACHE.get(key)
    if cached is not None:
        return cached

    font = find_font(int(width * 0.072))
    probe = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
    bbox = probe.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]

    pad = int(width * 0.04)
    layer_w = min(width - pad * 2, max(int(text_w + pad * 2), int(width * 0.3)))
    layer_h = int(text_h + width * 0.09)
    layer = Image.new("RGBA", (layer_w, layer_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    x = (layer_w - text_w) // 2 - bbox[0]
    draw.text((x, -bbox[1]), text, font=font, fill=(22, 22, 22, 240))

    # Altına hafif el çizimi çizgi
    import random as _random
    rnd = _random.Random(len(text) * 7 + layer_w)
    y = layer_h - int(width * 0.045)
    pts = []
    for i in range(0, 41):
        px = int(pad + (text_w + pad * 0.2) * i / 40)
        pts.append((px, y + rnd.randint(-2, 2)))
    draw.line(pts, fill=(22, 22, 22, 200), width=max(3, int(width * 0.006)), joint="curve")

    layer = layer.rotate(-1.8, resample=Image.BICUBIC, expand=False)
    _LABEL_CACHE[key] = layer
    return layer


def _load_subtitles(srt_path, words_path, width, height):
    """SRT + (varsa) kelime zamanlarını okuyup SubtitleRenderer üretir."""
    if not srt_path or not os.path.exists(srt_path):
        return None
    with open(srt_path, encoding="utf-8") as f:
        cues = parse_srt(f.read())
    if not cues:
        return None

    words = None
    if words_path and os.path.exists(words_path) and os.environ.get("SUBTITLE_KARAOKE", "1") != "0":
        try:
            with open(words_path, encoding="utf-8") as wf:
                data = json.load(wf)
            words = data.get("words") if isinstance(data, dict) else data
            if not isinstance(words, list) or not words:
                words = None
        except (OSError, json.JSONDecodeError):
            words = None
    return SubtitleRenderer(cues, width, height, words=words)


def _ink_coverage(img):
    """Çizim alanındaki koyu piksel oranı (boş sayfa kontrolü için)."""
    area = img.crop((0, 0, img.width, int(img.height * 0.72))).convert("L")
    area = area.resize((96, 96), Image.BILINEAR)
    dark = sum(area.histogram()[:110])
    return dark / (96 * 96)


def _render_scenes(scenes, first_scene_no, start_time, start_frame, fps, width, height,
                   with_hand, subs, out_dir, frame_format):
    """Sahne listesini kare kare çizer; (yazılan kare sayısı, dosyalar) döner."""
    hand_variants = make_variants(load_hand(width * 0.56)) if with_hand else []
    frame_idx = start_frame
    elapsed = start_time
    written = []

    blank_scenes = []
    for offset, scene in enumerate(scenes):
        scene_no = first_scene_no + offset
        coverage = None
        scene_id = scene.get("id") or pick_scene_for_text(scene.get("text", ""))
        duration = float(scene.get("duration", 3.0))
        hand = hand_variants[scene_no % len(hand_variants)] if hand_variants else None
        image_path = scene.get("image")
        if image_path and os.path.exists(image_path):
            renderer = ImageSceneRenderer(image_path, duration, fps, width, height, hand,
                                          seed=scene_no, has_label=bool(scene.get("label")))
        else:
            renderer = SceneRenderer(scene_id, duration, fps, width, height, hand,
                                     seed=scene_no, objects=scene.get("objects"))

        label = scene.get("label") or ""
        label_layer = board_label(label, width, height) if label else None

        for i in range(renderer.n_frames):
            t = i / fps
            frame = renderer.frame(t)
            if label_layer is not None:
                frame.paste(label_layer, ((width - label_layer.width) // 2,
                                          int(height * 0.115)), label_layer)
            if subs:
                subs.draw(frame, elapsed + t)
            if coverage is None and i >= renderer.n_frames // 3:
                coverage = _ink_coverage(frame)
            out_file = os.path.join(out_dir, f"frame_{frame_idx:05d}.{frame_format}")
            rgb = frame.convert("RGB")
            if frame_format == "png":
                # PNG kodlaması kare çiziminden pahalı; hız için düşük sıkıştırma
                rgb.save(out_file, compress_level=1)
            else:
                # JPEG q=95 4:4:4: çizgi sanatı için görsel olarak kayıpsıza yakın,
                # PNG'den ~7 kat hızlı
                rgb.save(out_file, quality=95, subsampling=0)
            written.append(out_file)
            frame_idx += 1

        if coverage is not None and coverage < 0.006:
            blank_scenes.append((scene_no + 1, scene_id, coverage))
            print(f"UYARI: sahne {scene_no + 1} ({scene_id}) neredeyse boş "
                  f"(mürekkep %{coverage * 100:.2f})")

        elapsed += renderer.n_frames / fps

    return frame_idx - start_frame, written


def _worker(payload):
    """Paralel render için işçi süreç (modül düzeyinde olmalı: picklable)."""
    scenes, first_no, start_time, start_frame, fps, width, height, with_hand, \
        srt_path, words_path, out_dir, frame_format = payload
    subs = _load_subtitles(srt_path, words_path, width, height)
    written, files = _render_scenes(scenes, first_no, start_time, start_frame, fps, width,
                                    height, with_hand, subs, out_dir, frame_format)
    return written, files


def render(manifest_path, out_dir, fps, width, height, with_hand=True, srt_path=None,
           sheet_path=None, frame_format="jpg", words_path=None, workers=None):
    with open(manifest_path, encoding="utf-8") as f:
        manifest = json.load(f)

    scenes = manifest.get("scenes", [])
    if not scenes:
        raise SystemExit("manifest içinde sahne yok")

    os.makedirs(out_dir, exist_ok=True)

    # Kare sayıları ve başlangıç zamanları (paralel iş bölümü için de gerekli)
    frame_counts = [max(1, int(round(max(0.8, float(sc.get("duration", 3.0))) * fps)))
                    for sc in scenes]
    start_times = []
    acc_frames = 0
    acc_time = 0.0
    for count in frame_counts:
        start_times.append(acc_time)
        acc_frames += count
        acc_time += count / fps
    total_frames = acc_frames

    if workers is None:
        workers = int(os.environ.get("RENDER_WORKERS", "1") or 1)
    workers = max(1, min(workers, len(scenes)))

    written = []
    if workers > 1:
        # Sahne sınırlarından böl: her işçi bitişik sahneleri çizer (deterministik)
        target = total_frames / workers
        chunks = []
        chunk, chunk_start, frames_in_chunk = [], 0, 0
        for idx, count in enumerate(frame_counts):
            chunk.append(idx)
            frames_in_chunk += count
            if frames_in_chunk >= target and len(chunks) < workers - 1:
                chunks.append((chunk, chunk_start, frames_in_chunk))
                chunk_start += frames_in_chunk
                chunk, frames_in_chunk = [], 0
        if chunk:
            chunks.append((chunk, chunk_start, frames_in_chunk))

        payloads = []
        for chunk, frame_offset, _frames in chunks:
            first_no = chunk[0]
            payloads.append((
                [scenes[i] for i in chunk], first_no, start_times[first_no],
                frame_offset, fps, width, height, with_hand, srt_path, words_path,
                out_dir, frame_format
            ))

        try:
            from concurrent.futures import ProcessPoolExecutor
            with ProcessPoolExecutor(max_workers=len(payloads)) as pool:
                results = list(pool.map(_worker, payloads))
            for _count, files in results:
                written.extend(files)
            print(f"Paralel render: {len(payloads)} işçi")
        except Exception as err:  # noqa: BLE001 - herhangi bir sorunda seri devam
            print(f"Paralel render başarısız ({err}); seri render'a dönülüyor")
            subs = _load_subtitles(srt_path, words_path, width, height)
            _count, written = _render_scenes(scenes, 0, 0.0, 0, fps, width, height,
                                             with_hand, subs, out_dir, frame_format)
    else:
        subs = _load_subtitles(srt_path, words_path, width, height)
        _count, written = _render_scenes(scenes, 0, 0.0, 0, fps, width, height,
                                         with_hand, subs, out_dir, frame_format)

    written.sort()
    if sheet_path:
        sheet = make_sheet(written, sheet_path)
        if sheet:
            print(f"Önizleme: {sheet}")
    print(f"OK {len(written)} kare üretildi -> {out_dir}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=False, help="Sahne manifestosu (JSON)")
    ap.add_argument("--out", required=False, help="Karelerin yazılacağı klasör")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", default="1080x1920")
    ap.add_argument("--srt", default=None, help="Altyazı dosyası (karelere gömülür)")
    ap.add_argument("--no-hand", action="store_true", help="El sprite'ını kapat")
    ap.add_argument("--sheet", default=None, help="Önizleme görseli (4 kare) yolu")
    ap.add_argument("--words", default=None,
                    help="TTS kelime zamanları (JSON): karaoke altyazı için")
    ap.add_argument("--workers", type=int, default=None,
                    help="Paralel render işçi sayısı (varsayılan: RENDER_WORKERS veya 1)")
    ap.add_argument("--format", default="jpg", choices=["jpg", "png"],
                    help="Kare biçimi (varsayılan jpg: hızlı, png: kayıpsız/yavaş)")
    ap.add_argument("--list-scenes", action="store_true",
                    help="Kullanılabilir sahne kimliklerini JSON olarak yaz")
    args = ap.parse_args()

    if args.list_scenes:
        print(json.dumps(sorted(SCENES.keys())))
        return
    if not args.manifest or not args.out:
        ap.error("--manifest ve --out gerekli")

    w, h = args.size.lower().split("x")
    render(args.manifest, args.out, args.fps, int(w), int(h),
           with_hand=not args.no_hand, srt_path=args.srt, sheet_path=args.sheet,
           frame_format=args.format, words_path=args.words, workers=args.workers)


if __name__ == "__main__":
    main()
````

## File: src/agents/ScriptAgent.js
````javascript
import { askLLM } from '../llm/provider.js';
import { log } from '../logger.js';
import { cleanText, countWords, splitSentences } from '../utils/text.js';

// Eski çağrı yerleri bozulmasın: yardımcılar buradan da erişilebilir.
export { cleanText, countWords, splitSentences };

// Hedef: 45-60 saniyelik Shorts. edge-tts (+20% hız) Türkçe için yaklaşık
// saniyede 2.9 kelime okuyor; TTS_WORDS_PER_SECOND ile kalibre edilebilir.
const WPS = Number(process.env.TTS_WORDS_PER_SECOND || 2.9);
const TARGET_MIN_SEC = 30;
const TARGET_MAX_SEC = 45;

const MIN_WORDS = Math.round(TARGET_MIN_SEC * WPS * 1.0);    // 87
const MAX_WORDS = Math.round(TARGET_MAX_SEC * WPS * 0.98);   // 128
// Bu sınırın altında video hedeften kısa kalır ama üretim durmaz
const ACCEPT_MIN_WORDS = Math.round(TARGET_MIN_SEC * WPS * 0.86); // ~75

const PART_SENTENCES = 7;
const MIN_SENTENCE_WORDS = 6;
const MAX_SENTENCE_WORDS = 16;

// Sahnelerin çizilebilir olması için: soyut sıfat/isim yasak.
// Bunlar cümleye girince görsel model ne çizeceğini bilemez.
const ABSTRACT_WORDS = [
  'gizemli', 'gizem', 'ilginç', 'enteresan', 'harika', 'inanılmaz', 'şaşırtıcı', 'muhteşem',
  'büyüleyici', 'etkileyici', 'olağanüstü', 'efsanevi', 'büyülü', 'sıra dışı', 'akıl almaz',
  'dikkat çekici', 'merak uyandıran', 'fascinating', 'interesting', 'amazing', 'mysterious'
];
// \b ASCII tabanlı: Türkçe harfle biten kelimeler (ilginç, şaşırtıcı) eşleşmiyor.
// Bu yüzden Unicode harf sınırı + yaygın Türkçe çekim ekleri kullanılır
// ("gizemliydi", "ilginçti" de yakalanır).
const ABSTRACT_SUFFIXES =
  '(?:ydi|ydı|ydü|ydu|dir|dır|dür|dur|lik|lık|lük|luk|dı|di|du|dü|ti|tı|te|ta|ce|ca|si|sı|sü|su)?';
const ABSTRACT_BODY = `(?:${ABSTRACT_WORDS.join('|')})${ABSTRACT_SUFFIXES}`;
const ABSTRACT_RE = new RegExp(`(?<!\\p{L})${ABSTRACT_BODY}(?!\\p{L})`, 'iu');

export function findAbstractWords(text) {
  const matches = String(text || '').match(new RegExp(ABSTRACT_RE.source, 'giu'));
  return matches ? [...new Set(matches.map((item) => item.toLocaleLowerCase('tr')))] : [];
}
const MAX_REGEN = 2;
/**
 * Yavaş model (CPU'da çalışan 7b) tek çağrıda ~5 dakika harcıyor; plan + 2 bölüm
 * + ek turlar 20 dakikaya çıkıyordu. Tek geçiş modunda senaryo TEK çağrıda
 * yazılır. `auto` = LLM sağlayıcısı ollama ise açık.
 */
function singlePassEnabled() {
  const setting = String(process.env.SCRIPT_SINGLE_PASS || 'auto').toLowerCase();
  if (setting === '1' || setting === 'true') return true;
  if (setting === '0' || setting === 'false') return false;
  return (process.env.LLM_PROVIDER || 'ollama').toLowerCase() === 'ollama';
}
// Toplam senaryo bütçesi: model yavaşsa (7b, CPU) 20 dakika beklemek yerine
// elde olanla devam edilir.
const SCRIPT_BUDGET_MS = Number(process.env.SCRIPT_BUDGET_SEC || 600) * 1000;
// Bu eşiğin altındaki sayılar (0-99) kaynak denetiminden muaf
const GROUNDING_MIN_NUMBER = Number(process.env.GROUNDING_MIN_NUMBER || 10);
// Editör puanı bunun altındaysa senaryo bir kez daha yazdırılır.
const CRITIQUE_MIN_SCORE = Number(process.env.SCRIPT_MIN_SCORE || 7);
const LABEL_MAX_CHARS = 18;

const SYSTEM_PROMPT =
  'Sen Türkçe YouTube Shorts senaryosu yazan bir editörsün. ' +
  'Yalnızca istenen JSON nesnesini döndür. Cümle içine etiket, numara, başlık veya ' +
  'açıklama yazma; sadece seslendirilecek tam cümleleri yaz. Uydurma bilgi verme.';

// ---------------------------------------------------------------- metin araçları

export function estimateSeconds(narration) {
  return countWords(narration) / WPS;
}

function ensureSentenceEnd(text) {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

// ---------------------------------------------------------------- etiket temizliği

// Modelin prompt'tan kopyaladığı şablon etiketleri ve numaralandırma:
// "3):", "4)", "Kanca cümlesi:", "Soru:", "Sebep 2 -", "1."
const LEADING_NUMBER_RE = /^\s*\(?\d{1,2}\s*[).:\-–—]\s*/;
const PROMPT_LABEL_RE =
  /^\s*(?:\(?\d{1,2}\s*[).:\-–—]\s*)?(?:kanca(?:\s+cümlesi)?|soru(?:\s+cümlesi)?|sebep(?:ler)?(?:\s*\d)?|neden(?:ler)?(?:\s*\d)?|kapanış(?:\s+sorusu)?|giriş|sonuç|hook|question|reasons?\s*\d?|intro|closing)\s*(?:[:：\-–—]|\))\s*/i;

const INLINE_LABEL_RE =
  /\b(?:kanca|soru)\s+cümlesi\b\s*[:：]?|\bsebep(?:ler)?\s*\d*\s*[:：]|\bkapanış\s+sorusu\s*[:：]/gi;

const DANGLING_END_RE =
  /(?:[,;:]|…|\b(?:ve|veya|ama|fakat|ancak|çünkü|ki|ile|için|gibi|olarak|daha|bir|bu|şu|en|de|da|mi|mı|mu|mü))\s*$/i;

/** Cümlenin başındaki/sonundaki şablon artıklarını temizler. */
export function stripPromptLabels(value) {
  let out = String(value ?? '');
  for (let i = 0; i < 5; i += 1) {
    const next = out
      .replace(PROMPT_LABEL_RE, '')
      .replace(LEADING_NUMBER_RE, '')
      .replace(/^\s*[-*•)\]]\s*/, '')
      .replace(INLINE_LABEL_RE, '')
      .trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

const BANNED_WORDS = /\b(kanca|hook|sebep|soru cümlesi|kapanış|narration|visual|prompt|title|json)\b/i;

/** Cümle seslendirmeye uygun mu? Sorun varsa sebebini döner. */
export function checkSentence(value) {
  const raw = cleanText(stripPromptLabels(value));
  if (!raw) return { ok: false, text: '', reason: 'boş cümle' };
  if (BANNED_WORDS.test(raw)) return { ok: false, text: raw, reason: 'etiket kelimesi' };
  if (/[:：]/.test(raw)) return { ok: false, text: raw, reason: 'iki nokta' };
  if (/^[\d)\-–—*]/.test(raw)) return { ok: false, text: raw, reason: 'numara' };
  if (/…/.test(raw)) return { ok: false, text: raw, reason: 'yarım cümle (…)' };
  if (DANGLING_END_RE.test(raw)) return { ok: false, text: raw, reason: 'yarım cümle' };

  const words = countWords(raw);
  if (words < MIN_SENTENCE_WORDS) return { ok: false, text: raw, reason: `çok kısa (${words})` };
  if (words > MAX_SENTENCE_WORDS) return { ok: false, text: raw, reason: `çok uzun (${words})` };
  if (!/[.!?]$/.test(raw)) return { ok: false, text: raw, reason: 'noktalama yok' };
  return { ok: true, text: ensureSentenceCase(raw), reason: null };
}

/**
 * Uzun cümleyi virgül / bağlaç sınırlarından böler: model 20-30 kelime yazsa da
 * cümle atılmaz, iki kısa cümleye dönüşür. Bağlaç korunur ("... ve bu yüzden ...").
 */
const CLAUSE_SEP = /(,\s*|;\s*|\s+(?:ama|ancak|fakat|çünkü|bu yüzden|bu sayede|dolayısıyla|ve)\s+)/i;
const LEADING_CONJ = /^(?:ve|ama|ancak|fakat|çünkü|bu yüzden|bu sayede|dolayısıyla)\s+/i;
const CONJ_SEP = /\s+(ama|ancak|fakat|çünkü|bu yüzden|bu sayede|dolayısıyla|ve)\s+$/i;

function capitalizeTr(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '';
  const first = trimmed.charAt(0);
  return first === first.toLocaleUpperCase('tr') ? trimmed : first.toLocaleUpperCase('tr') + trimmed.slice(1);
}

/** Tek başına uzun kalan parçayı kelime sınırından böler. */
function hardSplit(clause, maxWords) {
  const tokens = clause.split(/\s+/);
  const chunk = Math.max(MIN_SENTENCE_WORDS, Math.floor(maxWords * 0.9));
  const pieces = [];
  for (let i = 0; i < tokens.length; i += chunk) {
    const part = tokens.slice(i, i + chunk).join(' ').trim();
    if (countWords(part) >= 3) pieces.push(part);
  }
  return pieces;
}

const CONJUNCTIONS = new Set(['ama', 'ancak', 'fakat', 'çünkü', 'bu yüzden', 'bu sayede', 'dolayısıyla', 've']);

export function splitLongSentence(text, maxWords = MAX_SENTENCE_WORDS) {
  const raw = cleanText(text);
  if (!raw) return [];
  if (countWords(raw) <= maxWords) return [raw];

  const body = raw.replace(/[.!?]+$/, '').trim();

  // Ayraçları sırayla tara: {text, sepBefore} listesi
  const scanner = new RegExp(CLAUSE_SEP.source, 'gi');
  const clauses = [];
  let pendingSep = '';
  let lastIndex = 0;
  for (const match of body.matchAll(scanner)) {
    const clauseText = body.slice(lastIndex, match.index).trim();
    if (clauseText) clauses.push({ text: clauseText, sepBefore: pendingSep });
    pendingSep = match[1].trim();
    lastIndex = match.index + match[0].length;
  }
  const tail = body.slice(lastIndex).trim();
  if (tail) clauses.push({ text: tail, sepBefore: pendingSep });

  const sentences = [];
  let current = '';
  const flush = () => {
    const value = current.trim();
    if (value) sentences.push(value);
    current = '';
  };

  for (const clause of clauses) {
    const pieces = countWords(clause.text) <= maxWords ? [clause.text] : hardSplit(clause.text, maxWords);
    for (const [index, piece] of pieces.entries()) {
      const sep = index === 0 ? clause.sepBefore : ',';
      if (!current) {
        current = capitalizeTr(piece.replace(LEADING_CONJ, ''));
        continue;
      }
      let candidate;
      if (CONJUNCTIONS.has(sep.toLocaleLowerCase('tr'))) candidate = `${current} ${sep} ${piece}`;
      else if (sep) candidate = `${current}, ${piece}`;
      else candidate = `${current} ${piece}`;

      if (countWords(candidate) > maxWords) {
        flush();
        current = capitalizeTr(piece.replace(LEADING_CONJ, ''));
      } else {
        current = candidate;
      }
    }
  }
  flush();

  // Kısa kırıntıları komşusuna ekle, baş harf ve noktayı düzelt
  const result = [];
  for (const sentence of sentences) {
    const clean = capitalizeTr(sentence.replace(/[,;]+$/, '').trim());
    if (result.length && countWords(clean) < MIN_SENTENCE_WORDS) {
      const previous = result[result.length - 1];
      if (countWords(`${previous} ${clean}`) <= maxWords) {
        result[result.length - 1] = `${previous} ${clean}`;
        continue;
      }
    }
    result.push(clean);
  }

  return result
    .map((sentence) => `${sentence.replace(/[.,;]+$/, '').trim()}.`)
    .filter((sentence) => countWords(sentence) >= MIN_SENTENCE_WORDS);
}

/** Kısa cümleyi öncekine eklerken iki nokta değil virgül kullanır. */
export function joinSentences(first, second) {
  const head = String(first || '').trim().replace(/[.!?]+$/, '');
  const tail = String(second || '').trim().replace(/[.!?]+$/, '');
  if (!tail) return `${head}.`;
  const soft = tail.charAt(0) === tail.charAt(0).toLocaleLowerCase('tr')
    ? tail
    : tail.charAt(0).toLocaleLowerCase('tr') + tail.slice(1);
  return `${head}, ${soft}.`;
}

function ensureSentenceCase(text) {
  const first = text.charAt(0);
  return first === first.toLocaleUpperCase('tr') ? text : first.toLocaleUpperCase('tr') + text.slice(1);
}

// ---------------------------------------------------------------- bant yazısı

const LABEL_STOPWORDS = new Set([
  'ama', 'ancak', 'fakat', 'çünkü', 'veya', 'ile', 'için', 'gibi', 'olarak', 'daha', 'değil',
  'olan', 'diye', 'kadar', 'sonra', 'önce', 'üzerine', 'hakkında', 'bunlar', 'şeyler',
  'mesela', 'yani', 'herkes', 'birçok', 'sadece', 'zaten', 'hemen', 'belki', 'bile', 'artık'
]);

function normalizeTr(text) {
  return String(text || '').toLocaleLowerCase('tr');
}

function stem(word) {
  return normalizeTr(word).slice(0, 5);
}

function fitLabel(value) {
  const text = cleanText(value).toLocaleUpperCase('tr');
  if (!text) return null;
  if (text.length > LABEL_MAX_CHARS) return null;
  if (countWords(text) > 3) return null;
  if (/[^\p{L}\p{N}%\s.,'-]/u.test(text)) return null;
  return text;
}

/** Modelin `title` alanı cümlede geçiyorsa (veya sayıysa) kabul edilir. */
export function validateTitle(title, narration) {
  const candidate = fitLabel(title);
  if (!candidate) return null;
  const sentence = normalizeTr(narration);
  const words = normalizeTr(candidate).split(/\s+/).filter((w) => w.length >= 3);
  if (!words.length) return null;
  // Cümlede geçmeyen uydurma etiket kabul edilmez
  return words.some((w) => sentence.includes(stem(w))) ? candidate : null;
}

/** Cümledeki sayı veya konunun ana kelimesinden etiket üretir. */
export function deriveLabel(narration, topic = '') {
  const sentence = cleanText(narration);
  if (!sentence) return null;

  const numberMatch = sentence.match(
    /(%\s?\d{1,4}|\d{1,4}(?:[.,]\d{1,2})?\s*(?:yıl|yil|kat|bin|milyon|milyar|derece|saat|gün|gun|hafta|saniye|dakika|kilo|metre|kilometre|km|kişi|kisi|ülke|ulke|kez|parça|parca|tür|tur))/i
  );
  if (numberMatch) {
    const label = fitLabel(numberMatch[0].replace(/\s+/g, ' '));
    if (label) return label;
  }

  const topicWords = cleanText(topic)
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) => word.trim())
    .filter((word) => word.length >= 4 && !LABEL_STOPWORDS.has(normalizeTr(word)));

  const lower = normalizeTr(sentence);
  // Konu kelimesi tam hâliyle geçmeli ("bozulmaz" -> "bozulduğunu" eşleşmesin)
  const found = topicWords.find((word) => lower.includes(normalizeTr(word)));
  return found ? fitLabel(found) : null;
}

// ---------------------------------------------------------------- sahne öğeleri

/** Modelin döndürdüğü sahne dizisini tek biçime çevirir. */
export function normalizeScenes(raw) {
  const list = Array.isArray(raw?.scenes)
    ? raw.scenes
    : (Array.isArray(raw?.sentences) ? raw.sentences : (Array.isArray(raw) ? raw : []));

  return list
    .map((item) => (typeof item === 'string' ? { narration: item } : item || {}))
    .map((item) => ({
      narration: cleanText(item.narration ?? item.text ?? item.cumle ?? item.sentence),
      imagePrompt: cleanText(
        item.image_prompt ?? item.imagePrompt ?? item.visual_prompt ?? item.visualPrompt
        ?? item.visual ?? item.scene ?? ''
      ),
      visualObjects: (Array.isArray(item.visual_objects)
        ? item.visual_objects
        : (Array.isArray(item.visualObjects) ? item.visualObjects
          : (Array.isArray(item.objects) ? item.objects : [])))
        .map((obj) => cleanText(typeof obj === 'string' ? obj : obj?.name || ''))
        .filter(Boolean)
        .slice(0, 5),
      titleHint: cleanText(item.title ?? item.label ?? item.etiket ?? '')
    }))
    .filter((item) => item.narration);
}

/** Etiket artıklı / yarım cümleleri ayıklar. */
export function sanitizeScenes(scenes) {
  const kept = [];
  const reasons = new Map();
  let split = 0;
  let merged = 0;
  let pendingShort = null;   // sonraki geçerli cümleye eklenecek kısa parça
  let lastScene = null;

  const pushText = (scene, text) => {
    const value = capitalizeTr(text.trim());
    if (!value) return;
    if (pendingShort) {
      const together = joinSentences(pendingShort, value);
      if (countWords(together) <= MAX_SENTENCE_WORDS) {
        kept.push({ ...scene, narration: together });
        merged += 1;
        pendingShort = null;
        return;
      }
      pendingShort = null;   // sığmadı, kısa parça düşer
    }
    kept.push({ ...scene, narration: value });
  };

  const drop = (reason) => reasons.set(reason, (reasons.get(reason) || 0) + 1);

  for (const scene of scenes) {
    const verdict = checkSentence(scene.narration);
    lastScene = scene;

    if (verdict.ok) {
      pushText(scene, verdict.text);
      continue;
    }

    // Model 16 kelimeden uzun yazdı: cümleyi atma, böl
    if (verdict.reason?.startsWith('çok uzun')) {
      const valid = splitLongSentence(scene.narration)
        .map((piece) => checkSentence(piece))
        .filter((piece) => piece.ok);
      if (valid.length) {
        split += 1;
        valid.forEach((piece) => pushText(scene, piece.text));
        continue;
      }
    }

    // Çok kısa cümle: öncekine ekle; olmuyorsa sonrakine eklemek için beklet
    if (verdict.reason?.startsWith('çok kısa') && verdict.text) {
      const previous = kept[kept.length - 1];
      if (previous) {
        const together = joinSentences(previous.narration, verdict.text);
        if (countWords(together) <= MAX_SENTENCE_WORDS) {
          previous.narration = together;
          merged += 1;
          continue;
        }
      }
      if (!pendingShort) {
        pendingShort = verdict.text;
        merged += 1;   // sayıma "birleştirildi" olarak yazılır
        continue;
      }
      pendingShort = joinSentences(pendingShort, verdict.text);
      continue;
    }

    drop(verdict.reason);
  }

  // Sonda kalan kısa parça: öncekine ekle, olmuyorsa tek cümle olarak tut
  if (pendingShort) {
    const previous = kept[kept.length - 1];
    const together = previous ? joinSentences(previous.narration, pendingShort) : '';
    if (previous && countWords(together) <= MAX_SENTENCE_WORDS) {
      previous.narration = together;
    } else {
      kept.push({ ...(lastScene || {}), narration: capitalizeTr(pendingShort) });
    }
    pendingShort = null;
  }

  if (split) log('ScriptAgent', `${split} uzun cümle ikiye bölündü.`, 'INFO');
  if (merged) log('ScriptAgent', `${merged} kısa cümle komşusuna eklendi.`, 'INFO');
  if (reasons.size) {
    const summary = [...reasons.entries()].map(([reason, n]) => `${reason}×${n}`).join(', ');
    log('ScriptAgent', `Bozuk cümleler atıldı: ${summary}.`, 'WARN');
  }
  return kept;
}

function tokenSet(text) {
  return new Set(
    normalizeTr(text)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2)
  );
}

/** Birebir değil, kelime örtüşmesine göre tekrar eden cümleleri ayıklar. */
export function dedupeScenes(scenes, threshold = 0.7) {
  const kept = [];
  let removed = 0;
  for (const scene of scenes) {
    const tokens = tokenSet(scene.narration);
    if (!tokens.size) continue;
    const duplicate = kept.some((other) => {
      const otherTokens = tokenSet(other.narration);
      if (!otherTokens.size) return false;
      let common = 0;
      for (const token of tokens) if (otherTokens.has(token)) common += 1;
      return common / new Set([...tokens, ...otherTokens]).size >= threshold;
    });
    if (duplicate) {
      removed += 1;
      continue;
    }
    kept.push(scene);
  }
  if (removed) log('ScriptAgent', `${removed} tekrar eden cümle atıldı.`, 'WARN');
  return kept;
}

/** "3.000" / "3 000" / "3000" aynı sayı; "2,5" ondalık. */
export function canonicalNumber(raw) {
  const text = String(raw || '').trim();
  if (/^\d{1,3}(?:[. ]\d{3})+$/.test(text)) {
    return String(Number(text.replace(/[. ]/g, '')));
  }
  if (/^\d+,\d+$/.test(text)) {
    return String(Number(text.replace(',', '.')));
  }
  return String(Number(text.replace(/\./g, '')) || 0);
}

/**
 * Sayılar kaynakta geçiyor mu? Sadece ANLAMLI sayılar denetlenir:
 * 0-99 arası sayılar ("2 dakika", "%5") yaygın olduğu için serbest,
 * 100 ve üzeri (yıl, nüfus, ölçü) kaynakta yoksa halüsinasyon sayılır.
 */
export function checkGrounding(scenes, facts = [], minChecked = null) {
  const threshold = minChecked ?? Number(process.env.GROUNDING_MIN_NUMBER || 10);
  const problems = [];
  const warnings = [];
  const source = (facts || []).join(' ').replace(/\s+/g, ' ');
  if (!source) return { problems, warnings };

  const NUMBERS_RE = /\d{1,3}(?:[. ]\d{3})+|\d+(?:[.,]\d+)?/g;
  const sourceNumbers = new Set(
    (source.match(NUMBERS_RE) || []).map((item) => canonicalNumber(item))
  );

  const ungrounded = [];
  for (const [index, scene] of (scenes || []).entries()) {
    const numbers = (String(scene.narration || '').match(NUMBERS_RE) || [])
      .map((item) => canonicalNumber(item))
      .filter((num) => Number(num) >= threshold);
    const foreign = [...new Set(numbers)].filter((num) => !sourceNumbers.has(num));
    if (foreign.length) ungrounded.push(`${index + 1}. sahne (${foreign.join(', ')})`);
  }

  if (ungrounded.length >= 2) {
    problems.push(`kaynakta olmayan sayı: ${ungrounded.slice(0, 3).join(', ')}`);
  } else if (ungrounded.length === 1) {
    warnings.push(`kaynakta olmayan sayı: ${ungrounded[0]}`);
  }
  return { problems, warnings };
}

/**
 * Render'dan önceki otomatik kontrol: etiket, numara, yarım cümle, tekrar,
 * soyut kelime, kaynak uyumu.
 * @returns {{ok: boolean, problems: string[], warnings: string[]}}
 */
export function validateScript(scenes, { facts = [] } = {}) {
  const problems = [];
  const warnings = [];
  if (!Array.isArray(scenes) || scenes.length < 8) {
    problems.push(`sahne sayısı ${scenes?.length ?? 0} (en az 8 olmalı)`);
  }
  const seen = new Set();
  let missingObjects = 0;
  let fewObjects = 0;
  for (const [index, scene] of (scenes || []).entries()) {
    const no = index + 1;
    const text = scene.narration || '';
    if (/[:：]/.test(text)) problems.push(`${no}. sahnede iki nokta`);
    if (/^\s*\(?\d{1,2}\s*[).:\-–—]/.test(text)) problems.push(`${no}. sahne numarayla başlıyor`);
    if (/\b(kanca|hook|sebep|soru cümlesi|kapanış)\b/i.test(text)) problems.push(`${no}. sahnede etiket`);
    if (/…/.test(text)) problems.push(`${no}. sahne yarım (…)`);
    if (!/[.!?]$/.test(text)) problems.push(`${no}. sahne noktalamasız`);
    const key = normalizeTr(text).replace(/[^\p{L}\p{N}\s]/gu, '').trim();
    if (key && seen.has(key)) problems.push(`${no}. sahne tekrar ediyor`);
    seen.add(key);

    // Çizilebilirlik: soyut kelime varsa görsel model ne çizeceğini bilemez
    const abstract = findAbstractWords(text);
    if (abstract.length) {
      problems.push(`${no}. sahne soyut kelime içeriyor: ${abstract.join(', ')}`);
    }
    const objects = Array.isArray(scene.visualObjects) ? scene.visualObjects.filter(Boolean) : [];
    if (!objects.length) missingObjects += 1;
    else if (objects.length < 2) fewObjects += 1;
  }
  // Aynı ifade üç kez geçiyorsa senaryo kendini tekrar ediyor demektir
  const trigrams = new Map();
  for (const scene of scenes || []) {
    const tokens = normalizeTr(scene.narration)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);
    for (let i = 0; i + 2 < tokens.length; i += 1) {
      const key = tokens.slice(i, i + 3).join(' ');
      trigrams.set(key, (trigrams.get(key) || 0) + 1);
    }
  }
  const repeated = [...trigrams.entries()].filter(([, count]) => count >= 3);
  if (repeated.length) {
    problems.push(`tekrar eden ifade: "${repeated[0][0]}" (${repeated[0][1]} kez)`);
  }

  // Her sahnede somut bilgi olmalı: sayı, özel isim veya neden-sonuç
  const concrete = (scenes || []).filter((scene) => {
    const text = scene.narration || '';
    if (/\d/.test(text)) return true;
    if (/(çünkü|bu yüzden|bu sayede|sayesinde|nedeniyle|dolayı)/i.test(text)) return true;
    // Cümle başı dışında büyük harfle başlayan kelime (özel isim)
    return /\S\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}/.test(text);
  }).length;
  if (scenes?.length && concrete / scenes.length < 0.5) {
    warnings.push(`somut bilgi az (${concrete}/${scenes.length} sahne)`);
  }

  if (missingObjects > 2) {
    warnings.push(`${missingObjects} sahnede çizilebilir nesne yok`);
  }
  if (fewObjects > 3) {
    warnings.push(`${fewObjects} sahnede tek nesne var (2-4 önerilir)`);
  }

  const grounding = checkGrounding(scenes, facts, GROUNDING_MIN_NUMBER);
  problems.push(...grounding.problems);
  warnings.push(...grounding.warnings);

  const words = countWords((scenes || []).map((scene) => scene.narration).join(' '));
  if (words < ACCEPT_MIN_WORDS) problems.push(`toplam ${words} kelime (en az ${ACCEPT_MIN_WORDS})`);
  if (words > MAX_WORDS + 25) problems.push(`toplam ${words} kelime (çok uzun)`);
  return { ok: problems.length === 0, problems, warnings };
}

// ---------------------------------------------------------------- ajan

export class ScriptAgent {

  async call(prompt, { temperature = 0.7, numPredict = 900, label = 'senaryo' } = {}) {
    const startedAt = Date.now();
    const raw = await askLLM({ system: SYSTEM_PROMPT, prompt, json: true, temperature, numPredict });
    const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    log('ScriptAgent', `${label}: ${seconds}s.`);
    return raw || {};
  }

  /** 1. adım: konuyu planlar (küçük JSON, model zorlanmaz). */
  async createOutline(topicObj, research, feedback = '') {
    const facts = research?.facts?.length
      ? ['', 'Doğrulanmış bilgiler (bunlara bağlı kal, uydurma):',
        ...research.facts.map((fact) => `- ${fact}`)].join('\n')
      : '';

    const prompt = [
      `Konu: "${topicObj.topic}" (Kategori: ${topicObj.category})`,
      feedback ? `Editör notu: ${feedback}` : '',
      facts,
      '',
      '30-45 saniyelik dikey bir Shorts planla.',
      'Yapı: ilk 2 saniyede merak uyandıran kısa bir giriş, ortada 4 net bilgi,',
      'sonda tek cümlelik kapanış sorusu.',
      'Her bilgi SOMUT olsun: sayı, tarih, isim veya neden-sonuç içersin.',
      'Her bilgi ÇİZİLEBİLİR olsun: içinde bir nesne, hayvan, yer veya kişi geçsin.',
      'Soyut anlatım yapma ("gizemli dünya", "ilginç gerçek" gibi); gözle görülür bir şey anlat.',
      facts ? 'Yalnızca yukarıdaki doğrulanmış bilgileri kullan; yeni bilgi uydurma.' : '',
      'Aynı fikri farklı kelimelerle tekrar etme.',
      'Dil Türkçe, gündelik ve akıcı olsun. Emin olmadığın bilgiyi yazma.',
      '',
      'Yalnızca şu JSON biçimini döndür:',
      '{"title":"en fazla 70 karakter",',
      ' "description":"1-2 cümle",',
      ' "tags":["...","...","..."],',
      ' "hook":"en fazla 8 kelimelik, sayı veya şaşırtıcı bilgi içeren giriş cümlesi",',
      ' "facts":["birinci bilgi","ikinci bilgi","üçüncü bilgi","dördüncü bilgi"],',
      ' "closing":"kapanış sorusu (en fazla 10 kelime)"}'
    ].filter(Boolean).join('\n');

    const raw = await this.call(prompt, { temperature: 0.7, numPredict: 450, label: 'plan' });

    const facts4 = (Array.isArray(raw.facts) ? raw.facts : (Array.isArray(raw.reasons) ? raw.reasons : []))
      .map((item) => cleanText(stripPromptLabels(item)))
      .filter(Boolean)
      .slice(0, 4);

    return {
      title: cleanText(raw.title) || cleanText(topicObj.topic),
      description: cleanText(raw.description),
      tags: Array.isArray(raw.tags) ? raw.tags.map((item) => cleanText(item)).filter(Boolean) : [],
      hook: stripPromptLabels(cleanText(raw.hook)),
      facts: facts4,
      closing: stripPromptLabels(cleanText(raw.closing))
    };
  }

  /** 2. adım: planın bir bölümünü sahne sahne cümlelere döker. */
  async writePart(topicObj, outline, part) {
    const fact = (index) => outline.facts[index] || `konunun ${index + 1}. yönü`;
    const sections = part.factIndexes
      .map((index) => `- "${fact(index)}" bilgisi için ${part.perFact} cümle`)
      .join('\n');

    const intro = part.includeIntro
      ? [
        outline.hook
          ? `İlk cümle bu fikri anlatsın (kopyalama, kendi cümlenle yaz): "${outline.hook}"`
          : 'İlk cümle izleyiciyi şaşırtan bir bilgi versin.',
        'İkinci cümle izleyiciye doğrudan bir soru sorsun.'
      ]
      : ['Bu bölümde giriş ve soru YOK; doğrudan bilgilere geç.'];

    const target = part.includeIntro ? PART_SENTENCES : 6;

    const prompt = [
      `Konu: "${topicObj.topic}" (Kategori: ${topicObj.category})`,
      `Video başlığı: ${outline.title}`,
      '',
      'Bu bölüm için Türkçe cümleler yaz:',
      ...intro,
      'Bilgiler:',
      sections,
      '',
      `Toplam TAM ${target} cümle yaz. Eksik cümle bırakma.`,
      'Her cümle 8-14 kelime olsun; 6 kelimeden kısa, 16 kelimeden uzun olmasın.',
      'Her cümle TEK bir fikir anlatsın (2-4 saniyelik sahne).',
      'Her cümlede SOMUT bilgi olsun: sayı, tarih, isim, yer veya neden-sonuç.',
      'Her cümlede en az bir ÇİZİLEBİLİR somut isim olsun (nesne, hayvan, yer, kişi, araç).',
      'Şu soyut kelimeleri KULLANMA: gizemli, ilginç, harika, inanılmaz, şaşırtıcı, muhteşem,',
      'büyüleyici, etkileyici, efsanevi, sıra dışı, akıl almaz, dikkat çekici, merak uyandıran.',
      'Aynı fikri farklı kelimelerle tekrar etme; her cümle yeni bilgi versin.',
      'Cümlelerde iki nokta (:) kullanma, numaralandırma yapma.',
      '',
      'Her cümle için DÖRT alan yaz:',
      '- "narration": sadece seslendirilecek tam cümle. İçine "Kanca cümlesi:", "1)", "Sebep 2:"',
      '  gibi HİÇBİR etiket veya numara yazma. Cümle nokta/soru işareti ile bitsin.',
      '- "visual_objects": cümlede GEÇEN 2-4 somut nesne (kısa adlar, Türkçe). Örnek:',
      '  ["Mısır vazosu","bal","mezar"]. Cümlede olmayan nesne yazma; soyut kavram yazma.',
      '- "image_prompt": bu nesneleri ve olayı anlatan TEK sahne tarifi (6-16 kelime).',
      '  Cümlenin İÇİNDEKİ nesneleri say: kim/ne, ne yapıyor, nerede. Yazı/rakam isteme.',
      '  Örnek: "3000 yıllık Mısır vazosu ve içindeki bal, mezarın içinde duruyor",',
      '  "buz küpü güneşin altında eriyor, yanında su damlası".',
      '  Sadece tek nesne adı yazma (ör. yalnızca "güneş" yazma); soyut kavram çizdirme.',
      '- "title": tahtaya yazılacak en fazla 3 kelimelik vurgu. Cümlede sayı varsa sayıyı',
      '  ("%40", "3 KAT"), yoksa cümledeki en önemli kelimeyi yaz ("KÖPRÜ"). Emin değilsen boş bırak.',
      '',
      'Yalnızca şu JSON biçimini döndür:',
      '{"scenes":[{"narration":"...","visual_objects":["...","..."],"image_prompt":"...","title":"..."}]}'
    ].join('\n');

    const raw = await this.call(prompt, {
      temperature: part.temperature ?? 0.8,
      numPredict: 900,
      label: part.name
    });

    return normalizeScenes(raw);
  }

  /**
   * Tek çağrıda tüm senaryo (yavaş/yerel modeller için).
   * Plan + bölüm + ek turlar yerine 12-14 cümleyi bir seferde ister.
   */
  async writeFullScript(topicObj, research, feedback = '') {
    const facts = research?.facts?.length ? research.facts.map((fact) => `- ${fact}`).join('\n') : '';
    const prompt = [
      `Konu: "${topicObj.topic}" (Kategori: ${topicObj.category})`,
      feedback ? `Önceki denemenin sorunu: ${feedback}` : '',
      facts ? `Doğrulanmış bilgiler (bunlara bağlı kal, yeni bilgi uydurma):\n${facts}` : '',
      '',
      '30-45 saniyelik dikey Shorts için TÜM senaryoyu tek seferde yaz.',
      'Toplam 12-14 cümle olsun (yaklaşık 90-110 kelime).',
      '',
      'Kurallar:',
      '- İlk cümle şaşırtıcı bir bilgi versin (hook); ikinci cümle seyirciye soru sorsun.',
      '- Her cümle 8-14 kelime, TEK bilgi, tam cümle (nokta/soru işareti ile bitsin).',
      '- Her cümlede en az bir ÇİZİLEBİLİR somut isim olsun (nesne, hayvan, yer, kişi).',
      '- Soyut kelime yasak: gizemli, ilginç, harika, inanılmaz, şaşırtıcı, muhteşem, büyüleyici.',
      '- İki nokta (:) ve numaralandırma kullanma; etiket yazma ("Kanca:", "1)" gibi).',
      '- Son cümle kısa bir kapanış sorusu olsun.',
      '- Aynı fikri tekrar etme.',
      '',
      'Her cümle için dört alan:',
      '  "narration": seslendirilecek tam cümle',
      '  "visual_objects": cümlede GEÇEN 2-4 somut nesne (Türkçe, kısa ad)',
      '  "image_prompt": tek sahne tarifi (6-16 kelime, nesneleri içersin, yazı isteme)',
      '  "title": tahtaya yazılacak en fazla 3 kelime (sayı varsa sayı)',
      '',
      'Yalnızca şu JSON:',
      '{"scenes":[{"narration":"...","visual_objects":["..."],"image_prompt":"...","title":"..."}]}'
    ].filter(Boolean).join('\n');

    const raw = await this.call(prompt, { temperature: 0.75, numPredict: 1200, label: 'senaryo (tek geçiş)' });
    const list = Array.isArray(raw?.scenes) ? raw.scenes : (Array.isArray(raw) ? raw : []);
    const scenes = normalizeScenes({ scenes: list });
    const title = cleanText(raw?.title) || cleanText(topicObj.topic);
    return { scenes, outline: { title, description: '', tags: [], hook: '', facts: [], closing: '' } };
  }

  /** Eksik kalan kelimeler için ek sahneler ister. */
  async extendScenes(topicObj, outline, scenes, missingWords) {
    const existing = scenes.map((scene) => scene.narration).join(' ');
    const prompt = [
      `Konu: "${topicObj.topic}"`,
      `Mevcut metin (${countWords(existing)} kelime): ${existing}`,
      '',
      `Bu metne ${Math.ceil(missingWords / 11)} yeni cümle ekle (her biri 9-13 kelime).`,
      'Mevcut cümleleri tekrarlama; yeni ayrıntı, örnek veya karşılaştırma ekle.',
      'Kapanış sorusunu tekrar yazma. Etiket ve numara kullanma.',
      '',
      'Her cümlede yeni ve somut bir bilgi olsun (sayı, isim, neden-sonuç).',
      'Her cümlede en az bir çizilebilir somut isim olsun; soyut kelime (gizemli, ilginç,',
      'şaşırtıcı, inanılmaz) kullanma.',
      'Yalnızca JSON: {"scenes":[{"narration":"...","visual_objects":["..."],' +
      '"image_prompt":"...","title":"..."}]}'
    ].join('\n');

    const raw = await this.call(prompt, { temperature: 0.9, numPredict: 800, label: 'ek cümleler' });
    return normalizeScenes(raw);
  }

  /** Görsel tarifi olmayan sahne için konudan basit bir tarif üretir. */
  fallbackVisual(narration, topic) {
    const label = deriveLabel(narration, topic);
    const shortTopic = cleanText(topic).split(/\s+/).slice(0, 4).join(' ');
    if (label) return `${label.toLocaleLowerCase('tr')} ve konuyla ilgili sahne`;
    return shortTopic ? `${shortTopic} ile ilgili sahne` : 'konuyla ilgili sahne';
  }

  /** Sahnelere bant yazısı ve görsel tarifi atar. */
  prepareScenes(scenes, topic) {
    const used = new Map();
    let fallbackCount = 0;
    let objectFallbackCount = 0;
    const prepared = scenes.map((scene) => {
      const title =
        validateTitle(scene.titleHint, scene.narration) ||
        deriveLabel(scene.narration, topic);
      let label = null;
      if (title) {
        const count = used.get(title) || 0;
        if (count < 2) {
          used.set(title, count + 1);
          label = title;
        }
      }
      let visualPrompt = scene.imagePrompt || '';
      if (!visualPrompt) {
        visualPrompt = this.fallbackVisual(scene.narration, topic);
        fallbackCount += 1;
      }

      // Çizilebilir nesneler: model vermediyse tariften/etiketten türet
      let visualObjects = Array.isArray(scene.visualObjects)
        ? scene.visualObjects.map((item) => cleanText(item)).filter(Boolean).slice(0, 4)
        : [];
      if (!visualObjects.length) {
        visualObjects = visualPrompt
          .split(/[,;.]/)
          .map((part) => cleanText(part))
          .filter((part) => part && part.split(' ').length <= 4)
          .slice(0, 3);
        if (visualObjects.length) objectFallbackCount += 1;
      }

      return {
        narration: scene.narration,
        imagePrompt: visualPrompt,
        visualObjects,
        title: label
      };
    });

    if (fallbackCount) {
      log('ScriptAgent', `${fallbackCount} sahne için çizim tarifi konudan türetildi.`, 'WARN');
    }
    if (objectFallbackCount) {
      log('ScriptAgent', `${objectFallbackCount} sahnenin nesne listesi tariften türetildi.`, 'WARN');
    }
    return prepared;
  }

  buildScript(scenes, outline) {
    const narration = scenes.map((scene) => scene.narration).join(' ');

    return {
      title: outline.title || '',
      description: outline.description || '',
      tags: outline.tags || [],
      narration,
      scenes,
      sceneHints: scenes.map((scene) => scene.imagePrompt || null),
      imagePrompts: scenes.map((scene) => scene.imagePrompt || null),
      sceneObjects: scenes.map((scene) => (Array.isArray(scene.visualObjects) ? scene.visualObjects : [])),
      labels: scenes.map((scene) => scene.title || null),
      visualQueries: []
    };
  }

  /**
   * Senaryoyu üretir; otomatik kontrol geçmezse yeniden yazar.
   * @returns {Promise<object>} script
   */
  async generateScript(topicObj, feedback = '', research = null) {
    let attempt = 0;
    let lastProblems = [];
    let lastScript = null;
    const startedAt = Date.now();
    const overBudget = () => Date.now() - startedAt > SCRIPT_BUDGET_MS;

    const singlePass = singlePassEnabled();
    if (singlePass) {
      log('ScriptAgent', 'Tek geçiş modu: senaryo tek çağrıda yazılacak (yavaş model için).');
    }

    while (attempt <= MAX_REGEN && !overBudget()) {
      if (singlePass && !overBudget()) {
        const full = await this.writeFullScript(topicObj, research, feedback);
        let scenes = dedupeScenes(sanitizeScenes(full.scenes));
        scenes = this.prepareScenes(scenes, topicObj.topic);
        lastScript = this.buildScript(scenes, full.outline);
        const check = validateScript(lastScript.scenes, { facts: research?.facts || [] });
        if (check.warnings?.length) log('ScriptAgent', `Uyarı: ${check.warnings.join('; ')}`, 'WARN');
        if (check.ok) {
          log(
            'ScriptAgent',
            `Senaryo hazır: ${scenes.length} sahne, ${countWords(lastScript.narration)} kelime, ` +
            `~${estimateSeconds(lastScript.narration).toFixed(0)} sn (tek geçiş).`
          );
          return this.finalizeScript(lastScript, topicObj);
        }
        lastProblems = check.problems;
        log('ScriptAgent', `Kontrol başarısız (deneme ${attempt + 1}): ${check.problems.slice(0, 5).join('; ')}`, 'WARN');
        attempt += 1;
        feedback = check.problems.slice(0, 3).join('; ');
        continue;
      }

      const outline = await this.createOutline(topicObj, research, feedback);
      const prefix = attempt > 0
        ? `Önceki denemenin sorunları: ${lastProblems.slice(0, 4).join('; ')}.`
        : '';

      const partA = await this.writePart(topicObj, outline, {
        name: 'bölüm 1',
        includeIntro: true,
        factIndexes: [0],
        perFact: 4,
        temperature: 0.75
      });

      const partB = await this.writePart(topicObj, outline, {
        name: 'bölüm 2',
        includeIntro: false,
        factIndexes: [1, 2],
        perFact: 2,
        temperature: 0.85
      });

      let scenes = dedupeScenes(sanitizeScenes([...partA, ...partB]));
      const words = () => countWords(scenes.map((scene) => scene.narration).join(' '));
      log('ScriptAgent', `Taslak: ${scenes.length} cümle, ${words()} kelime.`);

      for (let extra = 0; extra < 2 && words() < MIN_WORDS && !overBudget(); extra += 1) {
        const before = words();
        log('ScriptAgent', `${MIN_WORDS - before} kelime eksik; ek cümle isteniyor.`, 'WARN');
        const more = await this.extendScenes(topicObj, outline, scenes, MIN_WORDS - before);
        scenes = dedupeScenes(sanitizeScenes([...scenes, ...more]));
        if (words() <= before) {
          log('ScriptAgent', 'Ek cümlelerde ilerleme yok; senaryo eldekiyle değerlendirilecek.', 'WARN');
          break;
        }
      }

      // Kapanış sorusu her zaman en sonda
      const closing = checkSentence(outline.closing);
      if (closing.ok) {
        scenes.push({
          narration: closing.text,
          imagePrompt: 'meraklı bir yüz ve büyük bir soru işareti',
          visualObjects: ['soru işareti', 'meraklı yüz'],
          titleHint: ''
        });
      }

      scenes = this.prepareScenes(scenes, topicObj.topic);
      if (prefix) scenes = dedupeScenes(scenes);
      lastScript = this.buildScript(scenes, outline);
      const check = validateScript(lastScript.scenes, { facts: research?.facts || [] });

      if (check.warnings?.length) {
        log('ScriptAgent', `Uyarı: ${check.warnings.join('; ')}`, 'WARN');
      }

      if (check.ok) {
        // 5. adım: editör geçişi. Düşük puan gelirse bir kez daha yazdırılır.
        const critique = await this.critiqueScript(lastScript, research);
        if (critique && critique.score < CRITIQUE_MIN_SCORE && attempt < MAX_REGEN) {
          lastProblems = critique.issues.length
            ? critique.issues
            : [`editör puanı ${critique.score}/10`];
          log(
            'ScriptAgent',
            `Editör puanı düşük (${critique.score}/10); senaryo yeniden yazılıyor.`,
            'WARN'
          );
          attempt += 1;
          feedback = [critique.hint, ...critique.issues.slice(0, 3)].filter(Boolean).join('; ');
          continue;
        }

        log(
          'ScriptAgent',
          `Senaryo hazır: ${scenes.length} sahne, ${countWords(lastScript.narration)} kelime, ` +
          `~${estimateSeconds(lastScript.narration).toFixed(0)} sn (deneme ${attempt + 1}).`
        );
        return this.finalizeScript(lastScript, topicObj);
      }

      lastProblems = check.problems;
      log(
        'ScriptAgent',
        `Kontrol başarısız (deneme ${attempt + 1}): ${check.problems.slice(0, 5).join('; ')}`,
        'WARN'
      );
      attempt += 1;
      feedback = check.problems.slice(0, 3).join('; ');
    }

    // Son deneme de geçmediyse: sorunlu sahneleri atıp devam et, yeterli değilse dur
    log(
      'ScriptAgent',
      overBudget()
        ? `Senaryo bütçesi doldu (${Math.round(SCRIPT_BUDGET_MS / 60000)} dk); eldeki taslak değerlendiriliyor.`
        : `Senaryo ${MAX_REGEN + 1} denemede kontrolü geçemedi.`,
      'WARN'
    );
    const cleaned = dedupeScenes(sanitizeScenes(lastScript?.scenes || []));
    const words = countWords(cleaned.map((scene) => scene.narration).join(' '));

    // Kural: kusurlu ama izlenebilir bir video, 20 dakika sonra hata vermekten iyidir.
    // En az 6 cümle / 55 kelime varsa uyarılarla devam edilir (video ~25 sn olur).
    const FALLBACK_MIN_SCENES = Number(process.env.SCRIPT_FALLBACK_SCENES || 6);
    const FALLBACK_MIN_WORDS = Number(process.env.SCRIPT_FALLBACK_WORDS || 55);

    if (cleaned.length < FALLBACK_MIN_SCENES || words < FALLBACK_MIN_WORDS) {
      throw new Error(
        `Senaryo üretilemedi (${cleaned.length} cümle, ${words} kelime). ` +
        `Sorunlar: ${lastProblems.slice(0, 4).join('; ')}. ` +
        'Daha büyük model deneyin (LLM_PROVIDER=gemini veya OLLAMA_MODEL=qwen2.5:14b).'
      );
    }

    log(
      'ScriptAgent',
      `Senaryo eksiklerle kabul edildi: ${cleaned.length} cümle, ${words} kelime ` +
      `(${lastProblems.slice(0, 3).join('; ') || 'kontrol uyarısı'}).`,
      'WARN'
    );

    const outline = { title: lastScript?.title || topicObj.topic, description: '', tags: [] };
    return this.finalizeScript(
      this.buildScript(this.prepareScenes(cleaned, topicObj.topic), outline),
      topicObj
    );
  }

  /**
   * 5. adım: render öncesi editör geçişi.
   * Soyut kelime, tekrar, kaynak uyumu ve hook kalitesini puanlar.
   * Model yoksa/başarısızsa null döner; akış durmaz.
   * @returns {Promise<{score:number, issues:string[], hint:string}|null>}
   */
  async critiqueScript(script, research = null) {
    if (process.env.SCRIPT_CRITIQUE === '0') return null;
    const scenes = (script.scenes || []).map((scene, i) =>
      `${i + 1}. ${scene.narration}` +
      (scene.visualObjects?.length ? ` [nesneler: ${scene.visualObjects.join(', ')}]` : '')
    ).join('\n');
    const facts = research?.facts?.length
      ? research.facts.map((fact) => `- ${fact}`).join('\n')
      : '(kaynak yok)';

    try {
      const raw = await this.call([
        'Aşağıdaki Türkçe Shorts senaryosunu editör olarak denetle.',
        '',
        'Senaryo:',
        scenes,
        '',
        'Doğrulanmış kaynak bilgiler:',
        facts,
        '',
        'Şu kusurları ara:',
        '1) Soyut/dolgu kelime (gizemli, ilginç, harika, inanılmaz, şaşırtıcı, muhteşem).',
        '2) Aynı fikrin tekrarı, birbirine benzeyen cümleler.',
        '3) Kaynakta olmayan bilgi (uydurma).',
        '4) İlk cümlenin zayıf hook olması (merak uyandırmıyor).',
        '5) Çizilemeyecek cümle (içinde hiç nesne/yer/kişi geçmiyor).',
        '',
        'Yalnızca JSON döndür:',
        '{"score": 8, "issues": ["1. cümlede \"ilginç\" soyut kelimesi var"],',
        ' "hint": "yeniden yazarken dikkat edilecek tek cümlelik not"}'
      ].join('\n'), { temperature: 0.2, numPredict: 500, label: 'kritik' });

      const score = Number(raw?.score);
      const issues = Array.isArray(raw?.issues)
        ? raw.issues.map((item) => cleanText(item)).filter(Boolean).slice(0, 6)
        : [];
      const hint = cleanText(raw?.hint);
      if (Number.isFinite(score)) {
        log('ScriptAgent', `Editör puanı: ${score}/10${issues.length ? ` (${issues.length} sorun)` : ''}.`);
      }
      return Number.isFinite(score) ? { score, issues, hint } : null;
    } catch (err) {
      log('ScriptAgent', `Editör geçişi atlandı: ${err.message}`, 'WARN');
      return null;
    }
  }

  finalizeScript(script, topicObj) {
    if (!script.title) script.title = cleanText(topicObj.topic);

    const notTurkish =
      /\b(the|and|with|that|this|from|was|were|they|people|which)\b/i.test(script.narration) &&
      !/[ğüşıöç]/i.test(script.narration);
    if (notTurkish) {
      throw new Error('Model Türkçe yerine İngilizce senaryo döndürdü. OLLAMA_MODEL / LLM_PROVIDER ayarını kontrol edin.');
    }

    const labelled = script.labels.filter(Boolean).length;
    log(
      'ScriptAgent',
      `Senaryo: ${script.scenes.length} sahne, ${countWords(script.narration)} kelime, ` +
      `${labelled} bant yazısı, ~${estimateSeconds(script.narration).toFixed(0)} sn.`
    );
    return script;
  }
}

export const SCRIPT_TARGET = {
  wordsPerSecond: WPS,
  minWords: MIN_WORDS,
  maxWords: MAX_WORDS,
  acceptMinWords: ACCEPT_MIN_WORDS,
  targetMinSeconds: TARGET_MIN_SEC,
  targetMaxSeconds: TARGET_MAX_SEC,
  partSentences: PART_SENTENCES,
  minSentenceWords: MIN_SENTENCE_WORDS,
  maxSentenceWords: MAX_SENTENCE_WORDS,
  maxRegen: MAX_REGEN
};
````

## File: src/agents/WhiteboardVideoAgent.js
````javascript
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { log } from '../logger.js';
import { countWords, splitSentences } from '../utils/text.js';

export { splitSentences };
import { askLLM } from '../llm/provider.js';
import { ImageAgent } from './ImageAgent.js';
import { VisionAgent } from './VisionAgent.js';
import { getAudioDuration, resolveBinaries } from '../utils/ffmpeg.js';

const execFileAsync = promisify(execFile);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WHITEBOARD_DIR = path.resolve(HERE, '../whiteboard');
const RENDER_SCRIPT = path.join(WHITEBOARD_DIR, 'render.py');
const COVER_SCRIPT = path.join(WHITEBOARD_DIR, 'cover.py');

const FPS = 30;
const WIDTH = 1080;
// Kare biçimi: jpg (varsayılan, hızlı) veya png (kayıpsız ama ~4 kat yavaş).
// Windows'ta sorun görülürse .env içinde FRAME_FORMAT=png yapılabilir.
const FRAME_FORMAT = process.env.FRAME_FORMAT === 'png' ? 'png' : 'jpg';
const HEIGHT = 1920;

// Sahne kimliği -> Ollama'ya verilecek kısa açıklama
const SCENE_HINTS = {
  egyptian_vase: 'Antik Mısır vazosu / hiyeroglif / tarihî kalıntı',
  honey_pot: 'Bal küpü, süzülen bal',
  milk_bread_honey: 'Süt kutusu, ekmek, bal kavanozu karşılaştırması',
  water_drop: 'Su damlası (nem/su oranı)',
  bacteria_honey: 'Bal içindeki bakteriler / mikroplar',
  question: 'Soru işareti (merak, neden-sonuç)',
  clock: 'Saat (zaman, yıl, süre)',
  sun: 'Güneş (sıcaklık, yaz)',
  heart: 'Kalp (sevgi, sağlık)',
  money: 'Para / banknot (ekonomi, fiyat)',
  house: 'Ev (yuva, konut)',
  book: 'Kitap (bilgi, eğitim)',
  check: 'Onay işareti (doğru, evet)',
  cross: 'Çarpı (yanlış, hayır)',
  bee: 'Arı ve petek (doğa, arıcılık)',
  phone: 'Telefon / uygulama (teknoloji, sosyal medya)',
  chart: 'Yükselen grafik (ekonomi, büyüme, istatistik)',
  shield: 'Kalkan (koruma, güvenlik, sağlık)',
  flame: 'Alev (enerji, sıcaklık, yangın)',
  factory: 'Fabrika (üretim, sanayi, kirlilik)',
  cloud_rain: 'Bulut ve yağmur (hava, iklim, soğuk)',
  sky: 'Gökyüzü, ufuk ve güneş (gündüz, mavi, hava)',
  rainbow: 'Gökkuşağı (renk, ışık, spektrum)',
  planet: 'Gezegen / dünya (uzay, astronomi, yıldız)',
  coffee: 'Kahve fincanı ve çekirdek (kahve, kafein, sabah rutini)',
  lightbulb: 'Ampul (fikir, icat, elektrik, buluş)',
  battery: 'Pil / şarj (enerji, batarya, tükenme)',
  tree: 'Ağaç (doğa, orman, oksijen, çevre)',
  car: 'Araba (ulaşım, yol, trafik, kış)',
  rocket: 'Roket (uzay, fırlatma, hız, keşif)',
  brain: 'Beyin (düşünce, hafıza, öğrenme, zeka)',
  map: 'Harita ve konum iğnesi (yol, seyahat, ülke)',
  thermometer: 'Termometre (sıcaklık, ateş, soğuk, iklim)',
  ice: 'Buz küpü (soğuk, donma, erime, kutup)',
  salt: 'Tuzluk ve dökülen tuz (tuz, deniz, tat)',
  eye: 'Göz (bakış, görme, dikkat)',
  ear: 'Kulak ve ses dalgaları (duyma, ses, gürültü)',
  key: 'Anahtar ve kilit (çözüm, erişim, sır)',
  ladder: 'Merdiven (yükselme, hedef, adım adım)',
  bridge: 'Köprü (bağlantı, iki yaka, geçiş)',
  boat: 'Yelkenli tekne (deniz, yolculuk, ticaret)',
  airplane: 'Uçak (uçuş, seyahat, hız)',
  calendar: 'Takvim (gün, tarih, plan, süre)',
  moon: 'Ay ve yıldızlar (gece, uyku, döngü)',
  magnet: 'Mıknatıs (çekim, manyetizma, etki)',
  leaf: 'Yaprak (bitki, doğa, mevsim)',
  road: 'Yol (hedef, süreç, yolculuk)',
  person: 'Tek insan figürü (biri, kullanıcı, izleyici)',
  two_people: 'İki insan (konuşma, karşılaştırma, topluluk)',
  arrow_up: 'Yukarı ok (artış, iyileşme, yükselme)',
  arrow_down: 'Aşağı ok (azalma, düşüş, kayıp)',
  bubble: 'Konuşma balonu (söylenti, açıklama, iletişim)',
  star: 'Yıldız (hedef, başarı, parlaklık)',
  magnifier: 'Büyüteç (araştırma, inceleme, kanıt)',
  gear: 'Dişli (sistem, mekanizma, ayar)',
  shopping: 'Alışveriş çantası (fiyat, tüketim)',
  generic: 'Konuya uymayan nötr çizim'
};

const SCENE_IDS = Object.keys(SCENE_HINTS);

function log2(message, level = 'INFO') {
  log('WhiteboardVideoAgent', message, level);
}



// ---------------------------------------------------------------- yardımcılar



export function parseSrt(srt) {
  return srt
    .trim()
    .split(/\r?\n\s*\r?\n/)
    .flatMap((block) => {
      const lines = block.split(/\r?\n/);
      const timeIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeIdx < 0) return [];
      const [startRaw, endRaw] = lines[timeIdx].split(/\s+-->\s+/);
      const toSec = (value) => {
        const m = value.match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
        if (!m) return null;
        return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
      };
      const start = toSec(startRaw);
      const end = toSec(endRaw);
      const text = lines.slice(timeIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (start == null || end == null || !text) return [];
      return [{ start, end, text }];
    });
}

/**
 * Cümleleri ses süresine göre zamanlar. SRT ipuçları cümle sayısıyla
 * eşleşiyorsa gerçek konuşma zamanlaması kullanılır; aksi hâlde süre
 * karakter sayısına göre paylaştırılır.
 */
export function buildTimeline(sentences, cues, audioDuration) {
  if (sentences.length === 0) return [];
  const weight = (text) => countWords(text) + 1;

  if (cues.length === sentences.length) {
    return sentences.map((text, i) => ({
      text,
      start: cues[i].start,
      end: cues[i].end,
      duration: Math.max(1, cues[i].end - cues[i].start)
    }));
  }

  const totalWeight = sentences.reduce((sum, text) => sum + weight(text), 0) || 1;
  let cursor = 0;
  return sentences.map((text) => {
    const duration = Math.max(1, (weight(text) / totalWeight) * audioDuration);
    const item = { text, start: cursor, end: cursor + duration, duration };
    cursor += duration;
    return item;
  });
}

/**
 * Kelime zaman damgalarından cümle sınırlarına oturan zaman çizelgesi.
 * TTS kelime sayısı cümle kelime sayısıyla uyuşmuyorsa null döner.
 */
export function buildTimelineFromWords(sentences, words, audioDuration) {
  if (!Array.isArray(words) || !words.length || !sentences.length) return null;

  const counts = sentences.map((text) => text.split(/\s+/).filter(Boolean).length);
  const textWords = counts.reduce((sum, n) => sum + n, 0);
  if (!textWords) return null;

  const ratio = words.length / textWords;
  if (ratio < 0.75 || ratio > 1.3) return null;

  const timeline = [];
  let cursor = 0;
  for (let i = 0; i < sentences.length; i += 1) {
    const take = Math.max(1, Math.round(counts[i] * ratio));
    const startIndex = Math.min(cursor, words.length - 1);
    const endIndex = Math.min(cursor + take - 1, words.length - 1);
    const start = Number(words[startIndex].start);
    const end = Number(words[endIndex].end);
    timeline.push({
      text: sentences[i],
      start,
      end: Math.max(start + 0.4, end),
      duration: Math.max(0.6, end - start)
    });
    cursor = endIndex + 1;
  }

  // Kalan kelimeler (varsa) son cümleye eklenir; sahne sesin sonuna kadar sürer
  if (timeline.length) {
    const last = timeline[timeline.length - 1];
    last.end = Math.max(last.end, Number(words[words.length - 1].end), audioDuration || 0);
    last.duration = Math.max(0.6, last.end - last.start);
  }
  return timeline;
}

export class WhiteboardVideoAgent {
  constructor() {
    this._python = null;
    this.image = new ImageAgent();
    this.vision = new VisionAgent();
  }

  /**
   * Pillow'un kurulu olduğu Python yorumlayıcısını seçer.
   * Birden fazla Python varsa (Windows mağaza sürümü, venv, python3, ...)
   * önce `import PIL` başarılı olan aday kullanılır.
   */
  async resolvePython() {
    if (this._python) return this._python;
    const candidates = [...new Set(
      [config.pythonBin, 'python3', 'python', 'py'].filter(Boolean)
    )];

    const existing = [];
    for (const bin of candidates) {
      try {
        await execFileAsync(bin, ['--version']);
        existing.push(bin);
      } catch {
        // sıradaki aday
      }
    }

    for (const bin of existing) {
      try {
        await execFileAsync(bin, ['-c', 'import PIL']);
        this._python = bin;
        return bin;
      } catch {
        // bu yorumlayıcıda Pillow yok
      }
    }

    if (existing.length > 0) {
      // Pillow hiçbirinde yok: yine de ilkini döndür, hata mesajı preflight'ta verilir
      log2(`Pillow hiçbir Python yorumlayıcısında bulunamadı (${existing.join(', ')}).`, 'WARN');
      this._python = existing[0];
      return existing[0];
    }
    throw new Error('Python 3 bulunamadı (Pillow gerekli).');
  }

  getAudioDuration(audioPath) {
    return getAudioDuration(audioPath);
  }

  // -------------------------------------------------------------- sahne planı

  async listScenes() {
    try {
      const python = await this.resolvePython();
      const { stdout } = await execFileAsync(python, [RENDER_SCRIPT, '--list-scenes']);
      const parsed = JSON.parse(stdout.trim());
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch (err) {
      log2(`Sahne listesi alınamadı, yerleşik liste kullanılıyor: ${err.message}`, 'WARN');
    }
    return SCENE_IDS;
  }

  /** Videoda tekrar eden "konu sahnesi": eşleşmeyen cümlelerde bu kullanılır. */
  pickAnchor(texts, topicText = '') {
    const counts = new Map();
    const add = (text, weight) => {
      const ranked = this.scoreScenes(text);
      ranked.slice(0, 2).forEach((id, i) => {
        counts.set(id, (counts.get(id) || 0) + (i === 0 ? weight : weight * 0.5));
      });
    };

    if (topicText) add(topicText, 3);
    for (const text of texts) add(text, 1);

    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  }

  /** Konu bir sahneyi doyurduğunda aynı görsel aileden devam edilir. */
  static SCENE_FAMILIES = [
    ['nature', ['water_drop', 'sky', 'sun', 'rainbow', 'planet', 'cloud_rain', 'flame', 'bee']],
    ['food', ['honey_pot', 'milk_bread_honey', 'coffee', 'water_drop', 'bacteria_honey', 'bee', 'egyptian_vase']],
    ['science', ['bacteria_honey', 'chart', 'book', 'planet', 'rainbow', 'clock']],
    ['daily', ['house', 'phone', 'money', 'shopping', 'book', 'milk_bread_honey']],
    ['human', ['heart', 'shield', 'clock', 'question']],
    ['industry', ['factory', 'money', 'chart', 'shopping', 'shield', 'check', 'cross']],
    ['tech', ['lightbulb', 'battery', 'phone', 'chart', 'rocket', 'car', 'factory']],
    ['life', ['brain', 'book', 'thermometer', 'heart', 'map', 'tree', 'house']],
    ['travel', ['boat', 'airplane', 'road', 'bridge', 'map', 'car', 'ladder']],
    ['body', ['eye', 'ear', 'brain', 'heart', 'shield', 'hand']],
    ['time', ['clock', 'calendar', 'moon', 'sun', 'hourglass']]
  ];

  /**
   * Her cümle için 1-3 nesnelik çizim kompozisyonu ister.
   * Model yoksa anahtar kelimeden tek nesne üretilir; boş sayfa asla bırakılmaz.
   */
  async planCompositions(timeline, { hints = null, topic = '' } = {}) {
    if (timeline.length === 0) return { compositions: [], sources: [] };

    const available = await this.listScenes();
    const catalog = available
      .map((id) => `- ${id}: ${SCENE_HINTS[id] || 'çizim'}`)
      .join('\n');

    const rows = timeline
      .map((item, i) => {
        const hint = Array.isArray(hints) ? hints[i] : null;
        return `${i + 1}. ${item.text}${hint ? `\n   Çizim tarifi: ${hint}` : ''}`;
      })
      .join('\n');

    let planned = [];
    try {
      const result = await askLLM({
        system: 'Sen bir çizim yönetmenisin. Yalnızca istenen JSON nesnesini döndür.',
        prompt: `Beyaz tahtaya keçeli kalemle çizilecek bir Shorts var.
Her cümle için katalogdan 1-3 nesne seç ve sayfaya yerleştir.
Cümlede anlatılan OLAYI göster: kim/ne, ne yapıyor. Tek kelimeye bakıp nesne seçme.
Aynı nesneyi her cümlede tekrarlama; komşu sahneler birbirinden farklı olsun.
Boş sahne yok: her cümlede en az bir nesne olacak.
Yerleşim: x ve y 0-1 arası (0.5 = sayfanın ortası), size nesnenin alanın ne kadarını
kapladığı (0.45-0.75). Ana nesne büyük olsun, sayfa boş kalmasın; ayrıntılar 0.45.

Katalog:
${catalog}

Cümleler:
${rows}

Yalnızca şu JSON biçimini döndür:
{"scenes":[{"index":1,"objects":[{"type":"ice","x":0.42,"y":0.58,"size":0.45},
{"type":"sun","x":0.76,"y":0.26,"size":0.3}]}, ...]}`,
        json: true,
        temperature: 0.2,
        numPredict: 900
      });

      planned = Array.isArray(result?.scenes) ? result.scenes : [];
    } catch (err) {
      log2(`Çizim kompozisyonu alınamadı: ${err.message}`, 'WARN');
    }

    const byIndex = new Map();
    for (const entry of planned) {
      const index = Number(entry?.index ?? entry?.i ?? entry?.sentence);
      if (!Number.isFinite(index)) continue;
      const objects = this.normalizeObjects(entry?.objects ?? entry?.items, available);
      if (objects.length) byIndex.set(index, objects);
    }

    const compositions = [];
    const sources = [];
    let previousKey = '';

    for (let i = 0; i < timeline.length; i += 1) {
      let objects = byIndex.get(i + 1) || null;
      let source = objects ? 'model' : null;

      if (!objects) {
        const hint = Array.isArray(hints) ? hints[i] : '';
        const ranked = this.scoreScenes(`${hint || ''} ${timeline[i].text}`);
        const type = ranked[0] || this.pickAnchor([timeline[i].text], topic) || 'question';
        objects = [{ type, x: 0.5, y: 0.5, size: 0.55 }];
        source = 'anahtar kelime';
      }

      // Arka arkaya aynı çizim olmasın: ana nesneyi aynı aileden başkasıyla değiştir
      const key = objects.map((obj) => obj.type).sort().join('+');
      if (key === previousKey) {
        const primary = objects[0].type;
        const alternative = this.relatedScene(primary, new Map([[primary, 1]]), primary) ||
          (primary === 'question' ? 'book' : 'question');
        if (alternative && alternative !== primary) {
          objects = [{ ...objects[0], type: alternative }, ...objects.slice(1)];
          source = `${source}+çeşitlendirme`;
        }
      }
      previousKey = objects.map((obj) => obj.type).sort().join('+');
      compositions.push(objects);
      sources.push(source);
    }

    const fromModel = sources.filter((item) => item?.startsWith('model')).length;
    log2(`Çizim kompozisyonu: ${fromModel}/${timeline.length} model, ${timeline.length - fromModel} yedek.`);
    return { compositions, sources };
  }

  /** Modelin döndürdüğü nesne listesini güvenli aralıklara çeker. */
  normalizeObjects(raw, available) {
    if (!Array.isArray(raw)) return [];
    const clamp = (value, min, max, fallback) => {
      const number = Number(value);
      if (!Number.isFinite(number)) return fallback;
      return Math.min(max, Math.max(min, number));
    };

    return raw
      .map((obj) => {
        const type = String(obj?.type ?? obj?.id ?? obj?.object ?? '').trim().toLocaleLowerCase('tr');
        if (!available.includes(type)) return null;
        return {
          type,
          x: clamp(obj?.x, 0.16, 0.84, 0.5),
          y: clamp(obj?.y, 0.16, 0.84, 0.5),
          size: clamp(obj?.size ?? obj?.scale, 0.24, 0.62, 0.45)
        };
      })
      .filter(Boolean)
      .slice(0, 3);
  }

  /** Sahne yoksa anahtar kelime eşlemesi (Türkçe ekleri tolere eder). */
  scoreScenes(text) {
    const t = (text || '').toLocaleLowerCase('tr');
    const rules = [
      ['egyptian_vase', ['mısır', 'misir', 'mezar', 'vazo', 'firavun', 'antik', 'hiyeroglif', 'piramit']],
      ['bacteria_honey', ['bakteri', 'mikrop', 'kurut', 'mikroskop', 'virüs', 'virus']],
      ['water_drop', ['su', 'damla', 'nem', 'ıslak', 'islak', 'sulu', 'buz', 'don']],
      ['milk_bread_honey', ['süt', 'sut', 'ekmek', 'bozul', 'gıda', 'gida', 'yemek']],
      ['honey_pot', ['bal', 'reçel', 'tatlı', 'şeker', 'seker', 'arı', 'ari', 'petek']],
      ['clock', ['saat', 'zaman', 'yıl', 'yil', 'süre', 'sure', 'dakika', 'saniye']],
      ['sun', ['güneş', 'gunes', 'sıcak', 'sicak', 'yaz', 'ışın', 'isin', 'parlak']],
      ['sky', ['gökyüzü', 'gokyuzu', 'ufuk', 'gündüz', 'gunduz', 'mavi', 'hava']],
      ['rainbow', ['gökkuşağı', 'gokkusagi', 'renk', 'spektrum', 'ışık', 'isik', 'tayf']],
      ['coffee', ['kahve', 'çekirdek', 'cekirdek', 'fincan', 'bardak', 'kafein', 'barista', 'kavur']],
      ['lightbulb', ['ampul', 'fikir', 'icat', 'buluş', 'bulus', 'lamba', 'elektrik', 'aydınlat']],
      ['battery', ['pil', 'batarya', 'şarj', 'sarj', 'tüken', 'tuken', 'enerji depol']],
      ['tree', ['ağaç', 'agac', 'orman', 'oksijen', 'yaprak', 'kök', 'kok sal', 'fotosentez']],
      ['car', ['araba', 'otomobil', 'trafik', 'sürücü', 'surucu', 'lastik', 'otopark', 'motorlu']],
      ['rocket', ['roket', 'fırlat', 'firlat', 'uçuş', 'ucus', 'keşif', 'kesif', 'yerçekim', 'yercekim']],
      ['brain', ['beyin', 'düşünce', 'dusunce', 'hafıza', 'hafiza', 'öğren', 'ogren', 'zeka', 'unut']],
      ['map', ['harita', 'konum', 'rota', 'seyahat', 'şehir', 'sehir', 'kıta', 'kita', 'ülke', 'ulke']],
      ['thermometer', ['termometre', 'sıcaklık', 'sicaklik', 'derece', 'ateş', 'ates', 'ısı', 'isi', 'soğuk', 'soguk', 'ısın', 'isin']],
      ['ice', ['buz', 'donma', 'donuyor', 'eriyor', 'erime', 'kutup', 'buzul']],
      ['salt', ['tuz', 'tuzlu', 'tuzluluk', 'kristal']],
      ['eye', ['göz', 'goz', 'bakış', 'bakis', 'görme', 'gorme', 'görüyor', 'goruyor', 'dikkat']],
      ['ear', ['kulak', 'duyma', 'duyuyor', 'gürültü', 'gurultu', 'ses dalga', 'dinliyor']],
      ['key', ['anahtar', 'kilit', 'şifre', 'sifre', 'erişim', 'erisim', 'çözüm yolu']],
      ['ladder', ['merdiven', 'tırman', 'tirman', 'yüksel', 'yuksel', 'adım adım', 'adim adim']],
      ['bridge', ['köprü', 'kopru', 'iki yaka', 'bağlantı kur', 'baglanti kur', 'geçiş']],
      ['boat', ['gemi', 'tekne', 'yelken', 'liman', 'okyanus', 'deniz yolu']],
      ['airplane', ['uçak', 'ucak', 'uçuş', 'ucus', 'havayolu', 'pilot', 'havaalan', 'seyahat ediyor']],
      ['calendar', ['takvim', 'tarih', 'hafta', 'her gün', 'her gun', 'ayın', 'ayin']],
      ['moon', ['ay ışı', 'gece', 'uyku', 'dolunay', 'gelgit', 'döngü', 'dongu']],
      ['magnet', ['mıknatıs', 'miknatis', 'manyetik', 'çekim gücü', 'cekim gucu', 'pusula']],
      ['leaf', ['yaprak', 'bitki', 'çiçek', 'cicek', 'mevsim', 'fotosentez', 'yeşil', 'yesil']],
      ['road', ['yol ', 'patika', 'yolculuk', 'süreç', 'surec', 'rota', 'hedefe']],
      ['person', ['insan', 'kişi', 'kisi', 'biri', 'sen ', 'kullanıcı', 'kullanici', 'çocuk', 'cocuk']],
      ['two_people', ['iki kişi', 'iki kisi', 'insanlar', 'topluluk', 'herkes', 'konuşuyor', 'konusuyor']],
      ['arrow_up', ['artıyor', 'artiyor', 'yüksel', 'yuksel', 'çoğal', 'cogal', 'iyileş', 'iyiles', 'güçlen']],
      ['arrow_down', ['azalıyor', 'azaliyor', 'düşüyor', 'dusuyor', 'eriyor', 'tükeniyor', 'tukeniyor', 'kaybol']],
      ['bubble', ['söylüyor', 'soyluyor', 'anlatıyor', 'anlatiyor', 'konuşma', 'konusma', 'söylenti', 'soylenti', 'diyor']],
      ['star', ['başarı', 'basari', 'hedef', 'yıldız', 'yildiz', 'parlak', 'ödül', 'odul']],
      ['magnifier', ['araştır', 'arastir', 'incele', 'kanıt', 'kanit', 'detay', 'gözlem', 'gozlem']],
      ['gear', ['sistem', 'mekanizma', 'makine', 'ayar', 'düzenek', 'duzenek', 'işleyiş', 'isleyis']],
      ['planet', ['gezegen', 'dünya', 'dunya', 'uzay', 'mars', 'yıldız', 'yildiz', 'astronot', 'ay']],
      ['house', ['ev', 'konut', 'kira', 'emlak', 'aile', 'kapı', 'kapi', 'bina', 'oda', 'mutfak']],
      ['check', ['doğru', 'dogru', 'onay', 'çözüm', 'cozum', 'başarı', 'basari']],
      ['cross', ['yanlış', 'yanlis', 'hata', 'risk', 'tehlike', 'zarar', 'yasak']],
      ['heart', ['kalp', 'sevgi', 'sağlık', 'saglik', 'duygu']],
      ['money', ['para', 'fiyat', 'ekonomi', 'zengin', 'maaş', 'maas']],
      ['book', ['kitap', 'okul', 'bilgi', 'öğren', 'ogren', 'eğitim', 'egitim']],
      ['bee', ['çiçek', 'cicek', 'kovan', 'doğa', 'doga']],
      ['phone', ['telefon', 'uygulama', 'internet', 'ekran', 'yapay zeka', 'sosyal medya']],
      ['chart', ['grafik', 'artış', 'artis', 'istatistik', 'büyüme', 'buyume', 'oran', 'ölçüm', 'olcum', 'araştırma', 'arastirma', 'bilim insanı']],
      ['shield', ['koruma', 'güvenlik', 'guvenlik', 'bağışıklık', 'bagisiklik', 'savunma']],
      ['flame', ['ateş', 'ates', 'enerji', 'yangın', 'yangin', 'ısı', 'isi', 'yakıt', 'yakit']],
      ['factory', ['fabrika', 'üretim', 'uretim', 'sanayi', 'kirlilik', 'ihracat']],
      ['cloud_rain', ['yağmur', 'yagmur', 'iklim', 'bulut', 'kuraklık', 'kuraklik', 'fırtına', 'firtina', 'kar', 'soğuk', 'soguk']],
      ['shopping', ['alışveriş', 'alisveris', 'indirim', 'tüketim', 'tuketim', 'market']],
      ['question', ['neden', 'nasıl', 'nasil', 'merak', 'peki']]
    ];

    const scored = rules.map(([id, keywords]) => {
      const score = keywords.reduce((sum, kw) => {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Kısa kelimeler (ev, su, ay...) tam kelime olarak aranır: "evre" ≠ "ev".
        // Uzun kelimelerde Türkçe eklerine izin verilir: "kahvehaneler" = "kahve".
        const pattern = kw.length <= 3
          ? new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, 'iu')
          : new RegExp(`(?<![\\p{L}])${escaped}[\\p{L}]{0,6}(?![\\p{L}])`, 'iu');
        return sum + (pattern.test(t) ? 1 : 0);
      }, 0);
      return { id, score };
    });

    // Soru cümlesi ama somut bir sahne yoksa soru işareti
    const bestOther = Math.max(0, ...scored.filter((s) => s.id !== 'question').map((s) => s.score));
    if (/\?\s*$/.test(t) && bestOther === 0) {
      const q = scored.find((s) => s.id === 'question');
      if (q) q.score = 1;
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (a.id === 'question' ? 1 : 0) - (b.id === 'question' ? 1 : 0);
    });

    return scored.filter((s) => s.score > 0).map((s) => s.id);
  }

  /** Doymuş sahne için aynı aileden en az kullanılan alternatifi seçer. */
  relatedScene(id, usage, previous = null) {
    const families = WhiteboardVideoAgent.SCENE_FAMILIES;
    const family = families.find(([, list]) => list.includes(id));
    const pool = family ? family[1] : families[3][1];
    const center = pool.indexOf(id);
    const candidates = pool
      .map((candidate, order) => ({ candidate, order }))
      .filter(({ candidate }) => candidate !== previous)
      // Önce aynı ailede anlamca en yakın sahne, sonra az kullanılan
      .sort((a, b) =>
        Math.abs(a.order - center) - Math.abs(b.order - center) ||
        (usage.get(a.candidate) || 0) - (usage.get(b.candidate) || 0)
      )
      .map(({ candidate }) => candidate);
    return candidates.find((candidate) => (usage.get(candidate) || 0) < 2) || candidates[0] || null;
  }

  /** Geriye dönük uyumluluk: en yüksek puanlı sahne. */
  fallbackScene(text, previous = null) {
    const ranked = this.scoreScenes(text);
    if (ranked.length === 0) return 'question';
    if (previous && ranked[0] === previous && ranked.length > 1) return ranked[1];
    return ranked[0];
  }

  // -------------------------------------------------------------- görüntü

  /**
   * Kapak karesi üretir (1080x1920 jpg).
   * Kaynak: ilk sahnenin üretilmiş görseli varsa o, yoksa videodan alınan kare.
   */
  async makeCover({ workDir, videoPath, title = '', subtitle = '' }) {
    if (process.env.WHITEBOARD_COVER === '0') return null;
    const python = await this.resolvePython();

    let framePath = null;
    for (const candidate of ['scene_01.png', 'scene_02.png', 'scene_03.png']) {
      const full = path.join(workDir, 'images', candidate);
      const exists = await fs.stat(full).then(() => true).catch(() => false);
      if (exists) {
        framePath = full;
        break;
      }
    }

    if (!framePath) {
      // Görsel yok: videodan temsili bir kare çek
      const { ffmpeg } = await resolveBinaries();
      framePath = path.join(workDir, 'cover_source.png');
      await execFileAsync(ffmpeg, [
        '-y', '-ss', '1.5', '-i', videoPath, '-frames:v', '1', framePath
      ]);
    }

    const outPath = path.join(workDir, 'cover.jpg');
    const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 42);
    const cleanSubtitle = String(subtitle || '').replace(/\s+/g, ' ').trim().slice(0, 90);

    await execFileAsync(python, [
      COVER_SCRIPT,
      '--frame', framePath,
      '--title', cleanTitle,
      '--subtitle', cleanSubtitle,
      '--out', outPath,
      '--size', `${WIDTH}x${HEIGHT}`
    ]);

    log2(`Kapak: ${outPath}`);
    return outPath;
  }

  async renderFrames(manifestPath, framesDir, srtPath = null, sheetPath = null, wordsPath = null) {
    const python = await this.resolvePython();
    log2('Kareler çiziliyor (Pillow)...');
    const args = [RENDER_SCRIPT, '--manifest', manifestPath, '--out', framesDir,
      '--fps', String(FPS), '--size', `${WIDTH}x${HEIGHT}`,
      '--format', FRAME_FORMAT];
    if (srtPath) args.push('--srt', srtPath);
    if (sheetPath) args.push('--sheet', sheetPath);
    if (wordsPath) args.push('--words', wordsPath);
    const { stdout } = await execFileAsync(python, args, { maxBuffer: 8 * 1024 * 1024 });
    if (stdout.trim()) log2(stdout.trim());
  }

  /** Kısa çalıştırma özeti: hangi sürümün hangi sahneyle üretildiği belli olsun. */
  async writeRunInfo(workDir, data) {
    const infoPath = path.join(workDir, 'run_info.json');
    let commit = 'bilinmiyor';
    try {
      const { stdout } = await execFileAsync('git', ['rev-parse', '--short', 'HEAD'], {
        cwd: path.resolve(HERE, '../..')
      });
      commit = stdout.trim();
    } catch {
      // git yoksa sorun değil
    }
    const payload = {
      ...data,
      commit,
      fps: FPS,
      size: `${WIDTH}x${HEIGHT}`,
      generatedAt: new Date().toISOString()
    };
    await fs.writeFile(infoPath, JSON.stringify(payload, null, 2), 'utf8');
    return infoPath;
  }

  /** Üretilen mp4 içinde ses akışı var mı? (ffmpeg -i çıktısındaki "Audio:" satırı) */
  async hasAudioStream(videoPath) {
    const { ffmpeg } = await resolveBinaries();
    try {
      await execFileAsync(ffmpeg, ['-i', videoPath], { maxBuffer: 4 * 1024 * 1024 });
      return false;
    } catch (err) {
      return /Stream #\d+:\d+.*Audio:/i.test(String(err?.stderr || ''));
    }
  }

  /**
   * Arka plan müziği dosyasını bulur.
   * Sıra: MUSIC_PATH env → src/whiteboard/assets/music/ içindeki ilk ses dosyası.
   * Dosya yoksa null döner (müzik opsiyonel, video yine üretilir).
   */
  async resolveMusic() {
    if (process.env.MUSIC_VOLUME === '0' || process.env.MUSIC_PATH === '') return null;
    const explicit = process.env.MUSIC_PATH;
    if (explicit) {
      const exists = await fs.stat(explicit).then(() => true).catch(() => false);
      if (exists) return explicit;
      log2(`Müzik dosyası bulunamadı: ${explicit}`, 'WARN');
      return null;
    }
    const dir = path.join(WHITEBOARD_DIR, 'assets', 'music');
    const files = await fs.readdir(dir).catch(() => []);
    const hit = files.find((file) => /\.(mp3|m4a|wav|ogg)$/i.test(file));
    return hit ? path.join(dir, hit) : null;
  }

  async encodeVideo({ framesDir, audioPath, outPath, frameCount, ext = FRAME_FORMAT }) {
    const { ffmpeg } = await resolveBinaries();
    const args = [
      '-y',
      '-framerate', String(FPS),
      '-i', path.join(framesDir, `frame_%05d.${ext}`)
    ];
    if (audioPath) args.push('-i', audioPath);

    const musicPath = audioPath ? await this.resolveMusic() : null;
    if (musicPath) {
      // Müziği video boyunca döngüye al
      args.push('-stream_loop', '-1', '-i', musicPath);
    }

    args.push(
      '-frames:v', String(frameCount),
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '19',
      '-threads', '0',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart'
    );

    if (musicPath) {
      // Ses kanalını ikiye ayır: biri çıkışa, diğeri müziği kısmak için (sidechain).
      const volume = Number(process.env.MUSIC_VOLUME ?? 0.16);
      const fade = Number(process.env.MUSIC_FADE_OUT ?? 0.8);
      // Girdi 0 kareler (ses yok), 1 = anlatım sesi, 2 = müzik
      const filter = [
        '[1:a]asplit=2[voice][sc]',
        `[2:a]volume=${volume},afade=t=in:st=0:d=0.6[music]`,
        '[music][sc]sidechaincompress=threshold=0.03:ratio=12:attack=15:release=320[duck]',
        '[voice][duck]amix=inputs=2:duration=first:dropout_transition=0,' +
          `afade=t=out:st=${Math.max(0, frameCount / FPS - fade)}:d=${fade}[a]`
      ].join(';');
      args.push('-filter_complex', filter, '-map', '0:v', '-map', '[a]',
        '-c:a', 'aac', '-b:a', '192k', '-shortest');
      log2(`Arka plan müziği eklendi (${path.basename(musicPath)}, ses ${(volume * 100).toFixed(0)}%).`);
    } else if (audioPath) {
      args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
    }

    args.push(outPath);
    await execFileAsync(ffmpeg, args, { maxBuffer: 16 * 1024 * 1024 });
  }

  /**
   * Beyaz tahta Shorts üretir.
   * @param {object} opts
   * @param {string|null} opts.audioPath  edge-tts sesi (yoksa sessiz video)
   * @param {string|null} opts.srtPath    altyazı (karelere gömülür)
   * @param {string} opts.narration       senaryo metni (cümlelere bölünür)
   * @param {string} opts.workDir         çalışma klasörü
   * @param {string[]|null} [opts.scenes] hazır sahne kimlikleri (planlamayı atlar)
   */
  /**
   * @param {string|null} [opts.fileName] çıktı dosyası adı (varsayılan: shorts_whiteboard.mp4)
   */
  async renderShorts({ audioPath, srtPath, narration, workDir, scenes = null,
    sceneHints = null, sceneLabels = null, sceneObjects = null, topic = '',
    fileName = 'shorts_whiteboard.mp4', words = null }) {
    // Eski kareler karışmasın: her çalıştırmada klasör sıfırlanır
    const framesDir = path.join(workDir, 'frames');
    await fs.rm(framesDir, { recursive: true, force: true });
    await fs.mkdir(framesDir, { recursive: true });

    const hasAudio = Boolean(audioPath) &&
      (await fs.stat(audioPath).then(() => true).catch(() => false));
    const audioDuration = hasAudio ? await this.getAudioDuration(audioPath) : 0;
    const srtText = srtPath ? await fs.readFile(srtPath, 'utf8').catch(() => '') : '';
    const cues = parseSrt(srtText);

    let duration = audioDuration;
    if (!duration && cues.length) duration = cues[cues.length - 1].end;
    if (!duration) duration = Math.max(4, scenes?.length ? scenes.length * 3 : 12);

    const sentences = splitSentences(narration);

    // 1) tercih: kelime zaman damgaları (Whisper yerine doğrudan TTS'ten)
    let timeline = buildTimelineFromWords(sentences, words, duration || audioDuration);
    let timingSource = 'kelime zamanları';
    // 2) altyazı ipuçları, 3) kelime sayısına göre tahmin
    if (!timeline) {
      timeline = buildTimeline(sentences, cues, duration);
      timingSource = cues.length === sentences.length ? 'altyazı ipuçları' : 'tahmini';
    }
    log2(`Zamanlama kaynağı: ${timingSource} (${sentences.length} cümle).`);

    // 1) Sahne başına üretilmiş illüstrasyon (API varsa)
    const imageJobs = timeline.map((item, i) => ({
      narration: item.text,
      description: (Array.isArray(sceneHints) ? sceneHints[i] : '') || '',
      objects: Array.isArray(sceneObjects) && Array.isArray(sceneObjects[i])
        ? sceneObjects[i]
        : []
    }));
    if (this.image.isEnabled() && this.vision.isEnabled()) {
      log2(this.vision.statusLine());
    } else if (this.image.isEnabled()) {
      log2(this.vision.statusLine(), 'WARN');
    }
    const images = scenes && scenes.length ? scenes.map(() => null)
      : await this.image.generateForScenes(imageJobs, workDir, { vision: this.vision }).catch((err) => {
        log2(`Görsel üretimi atlandı: ${err.message}`, 'WARN');
        return timeline.map(() => null);
      });
    const imageCount = images.filter(Boolean).length;
    const imageRun = this.image.lastRun || {};
    if (imageRun.scores?.filter((score) => Number.isFinite(score)).length) {
      const valid = imageRun.scores.filter((score) => Number.isFinite(score));
      const avg = valid.reduce((sum, score) => sum + score, 0) / valid.length;
      const low = valid.filter((score) => score < 7).length;
      log2(
        `Görsel doğrulama: ortalama ${avg.toFixed(1)}/10` +
        (low ? `, ${low} sahne 7'nin altında` : '') +
        (imageRun.retried ? `, ${imageRun.retried} yeniden deneme` : '')
      );
    }
    if (imageCount) {
      log2(`Görseller kullanılıyor: ${imageCount}/${timeline.length} sahne için üretilmiş illüstrasyon.`);
    } else if (this.image.isEnabled()) {
      log2('Üretilmiş görsel yok; yerleşik çizim kompozisyonlarına dönülüyor.', 'WARN');
    }

    // 2) Görseli olmayan sahneler için 1-3 nesnelik kompozisyon
    let compositions;
    let compositionSources;
    if (scenes && scenes.length) {
      compositions = scenes.map((id) => [{ type: id, x: 0.5, y: 0.5, size: 0.55 }]);
      compositionSources = scenes.map(() => 'elle');
    } else if (imageCount === timeline.length) {
      // Tüm sahneler için illüstrasyon var: kompozisyon planı gerekmez
      compositions = timeline.map(() => null);
      compositionSources = timeline.map(() => 'üretilmiş görsel');
    } else {
      ({ compositions, sources: compositionSources } = await this.planCompositions(
        timeline,
        { hints: sceneHints, topic: topic || narration }
      ));
    }

    const manifest = {
      fps: FPS,
      width: WIDTH,
      height: HEIGHT,
      scenes: timeline.map((item, i) => ({
        id: (compositions[i]?.[0]?.type) || this.fallbackScene(item.text, null),
        objects: images[i] ? null : (compositions[i] || null),
        image: images[i] || null,
        duration: Math.max(1.2, item.duration),
        text: item.text,
        label: Array.isArray(sceneLabels) && sceneLabels.length === timeline.length
          ? (sceneLabels[i] || null)
          : null
      }))
    };

    const sceneIds = manifest.scenes.map((scene) => scene.id);
    const sceneSources = compositionSources;

    const manifestPath = path.join(workDir, 'whiteboard_manifest.json');
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    log2(
      'Sahne içerikleri: ' +
      manifest.scenes
        .map((scene) => {
          if (scene.image) return `görsel(${path.basename(scene.image)})`;
          return (scene.objects || []).map((obj) => obj.type).join('+') || scene.id;
        })
        .join(' → ')
    );

    // Karaoke altyazı: TTS kelime zamanları JSON olarak render'a verilir
    let wordsPath = null;
    if (Array.isArray(words) && words.length) {
      wordsPath = path.join(workDir, 'voice_words.json');
      await fs.writeFile(wordsPath, JSON.stringify({ words }, null, 2), 'utf8');
    }

    const sheetPath = path.join(workDir, 'preview.jpg');
    await this.renderFrames(manifestPath, framesDir, srtPath, sheetPath, wordsPath);
    const frames = (await fs.readdir(framesDir))
      .filter((f) => f.endsWith(`.${FRAME_FORMAT}`))
      .sort();
    if (frames.length === 0) throw new Error('Hiç kare üretilmedi.');

    const finalPath = path.join(workDir, fileName);
    await this.encodeVideo({
      framesDir,
      audioPath: hasAudio ? audioPath : null,
      outPath: finalPath,
      frameCount: frames.length,
      ext: FRAME_FORMAT
    });

    // Ses bekleniyorsa gerçekten videoya girmiş mi kontrol et
    if (hasAudio) {
      const withAudio = await this.hasAudioStream(finalPath);
      if (withAudio) {
        log2(`Ses videoya eklendi (${audioDuration.toFixed(1)}s).`);
      } else {
        log2('UYARI: Ses dosyası verildi ama mp4 içinde ses akışı yok!', 'WARN');
      }
    } else {
      log2('Ses dosyası yok: video sessiz üretildi.', 'WARN');
    }

    const finalDuration = frames.length / FPS;
    const runInfo = await this.writeRunInfo(workDir, {
      topic: topic || null,
      video: path.basename(finalPath),
      scenes: manifest.scenes.map((sc) => sc.id),
      scene_plan: manifest.scenes.map((sc, i) => ({
        index: i + 1,
        text: sc.text,
        scene: sc.id,
        objects: sc.objects || null,
        image: sc.image ? path.basename(sc.image) : null,
        label: sc.label || null,
        source: sceneSources[i] || 'bilinmiyor'
      })),
      timing: timingSource,
      sentences: manifest.scenes.map((sc) => sc.text),
      frameCount: frames.length,
      duration: Number(finalDuration.toFixed(2)),
      audio: hasAudio ? path.basename(audioPath) : null
    });
    log2(`Shorts hazır: ${finalPath} (${finalDuration.toFixed(1)}s, ${frames.length} kare)`);
    log2(`Çalıştırma bilgisi: ${runInfo}`);

    // YouTube kapak karesi (thumbnail): çizim + büyük başlık
    let coverPath = null;
    try {
      coverPath = await this.makeCover({
        workDir,
        videoPath: finalPath,
        title: manifest.scenes[0]?.label || topic || '',
        subtitle: manifest.scenes[0]?.text || ''
      });
    } catch (err) {
      log2(`Kapak üretilemedi (video yine hazır): ${err.message}`, 'WARN');
    }

    return {
      videoPath: finalPath,
      duration: finalDuration,
      frameCount: frames.length,
      previewPath: sheetPath,
      coverPath,
      scenes: manifest.scenes.map((sc) => sc.id)
    };
  }
}

export const WHITEBOARD_SCENES = SCENE_IDS;
````

## File: src/scripts/autoVideo.js
````javascript
/**
 * Telegram/YouTube olmadan, günlük akışın tamamını çalıştırır:
 * Trend -> Araştırma -> Senaryo -> Seslendirme -> Beyaz tahta video.
 *
 * Kullanım:
 *   node src/scripts/autoVideo.js
 *   node src/scripts/autoVideo.js --topic "Buz neden kaygandır?"   # konuyu sen seç
 *   node src/scripts/autoVideo.js --review                         # ek Ollama incelemesi (yavaş)
 *   node src/scripts/autoVideo.js --text "Metin..."                # senaryoyu modelden istemez
 *   node src/scripts/autoVideo.js --scenes "coffee,map,chart"      # sahne zincirini elle ver
 *
 * Gereksinimler: Ollama (senaryo/trend), edge-tts (ses), Pillow + ffmpeg (video).
 * Üretim mantığı `src/pipeline/shortPipeline.js` içinde; bot da aynı hattı kullanır.
 */

import '../utils/envBootstrap.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { countWords } from '../agents/ScriptAgent.js';
import { generateShort, estimateSeconds } from '../pipeline/shortPipeline.js';
import { summarizeIssues } from '../utils/envCheck.js';
import { getEnvReport } from '../utils/envLoad.js';

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

function argValue(name, fallback = null) {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1];
  }
  return fallback;
}

async function main() {
  const started = Date.now();

  const envExists = await fs.stat(path.join(process.cwd(), '.env')).then(() => true).catch(() => false);
  if (!envExists) {
    console.log(
      'ℹ️  .env bulunamadı — varsayılan ayarlarla devam ediliyor.\n' +
      '   Oluşturmak için: npm run env:init\n'
    );
  }

  // .env bozuksa üretime hiç başlamadan söyle: eskiden "10cls" gibi bir değer
  // yüzünden kontroller sessizce kapanıyor, hata ancak video bittikten sonra
  // fark ediliyordu. Değerler zaten envBootstrap'ta temizlenerek yüklendi;
  // burada yalnızca kalan (elle düzeltilmesi gereken) sorunları raporlarız.
  const envReport = getEnvReport();
  if (envReport?.loaded) {
    const issues = envReport.issues;
    const errors = issues.filter((item) => item.level === 'error');
    if (issues.length) {
      console.log(`\n⚠️  .env: ${summarizeIssues(issues)}`);
      for (const item of issues) {
        console.log(`   ${item.level === 'error' ? '❌' : '⚠️ '} ${item.message}`);
      }
      console.log('   Temiz dosya: .env.duzeltilmis  (kopyala: Copy-Item .env.duzeltilmis .env -Force)\n');
    }
    if (errors.length) {
      console.log('❌ .env içinde düzeltilmesi gereken hata var — üretim başlatılmadı.\n');
      process.exitCode = 1;
      return;
    }
  }

  const manualScenes = (argValue('scenes') || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const run = await generateShort({
    topic: argValue('topic'),
    category: argValue('category'),
    text: argValue('text'),
    scenes: manualScenes,
    review: hasFlag('review'),
    scriptOnly: hasFlag('script-only'),
    onStep: ({ step, data }) => {
      if (step === 'topic') {
        console.log(`\n📌 Konu: ${data.topicObj.topic}  [${data.topicObj.category}]`);
        console.log(`   Kaynak: ${data.topicObj.source || 'ollama'}`);
        console.log(`   Çalışma klasörü: ${data.workDir}\n`);
      } else if (step === 'research') {
        const { research, seconds } = data;
        if (research.facts.length) {
          console.log(
            `🔎 Araştırma: ${research.facts.length} doğrulanmış bilgi, ` +
            `${research.sources?.length || 1} kaynak ` +
            `(${research.title || 'Wikipedia'}, ${seconds.toFixed(0)} sn)`
          );
          research.facts.slice(0, 4).forEach((fact) => console.log(`   • ${fact}`));
        } else {
          console.log('🔎 Araştırma: kaynak bulunamadı, senaryo modelin bilgisiyle yazılacak.');
        }
      } else if (step === 'script') {
        console.log(
          `⏱️  Senaryo: ${data.seconds.toFixed(0)} sn ` +
          `(${data.script.scenes?.length || 0} sahne, ${data.words} kelime)`
        );
        const scenes = data.script.scenes || [];
        if (scenes.length) {
          console.log('🎬 Sahne taslağı:');
          scenes.slice(0, 20).forEach((scene, index) => {
            console.log(`   ${String(index + 1).padStart(2)}. ${scene.narration}`);
            const objects = Array.isArray(scene.visualObjects) && scene.visualObjects.length
              ? scene.visualObjects.join(', ')
              : '-';
            console.log(`       nesneler: ${objects}`);
            console.log(`       çizim: ${scene.imagePrompt || '-'}  | bant: ${scene.title || '-'}`);
          });
          console.log('');
        }
      } else if (step === 'manual-text') {
        console.log(
          `✍️  Elle verilen metin kullanılıyor: ${data.words} kelime, ` +
          `${data.sentences} cümle (~${estimateSeconds(data.narration).toFixed(0)} sn)\n`
        );
      } else if (step === 'review') {
        console.log(`⏱️  İnceleme: ${data.seconds.toFixed(0)} sn`);
      } else if (step === 'voice') {
        console.log(
          `⏱️  Seslendirme: ${data.seconds.toFixed(0)} sn ` +
          `(${data.audioSeconds ? `${data.audioSeconds.toFixed(1)} sn ses` : 'ses süresi okunamadı'})`
        );
      } else if (step === 'quality') {
        const q = data.quality;
        if (!q) {
          console.log('🔍 Kalite: kontrol çalıştırılamadı (ffprobe?).');
        } else if (q.passed) {
          console.log(`🔍 Kalite: tüm kontroller geçti (${q.duration.toFixed(1)}s).`);
        } else {
          console.log(`🔍 Kalite uyarıları: ${q.errors.join(' | ')}`);
        }
      } else if (step === 'video') {
        console.log(`🖼️  ${data.image.statusLine()}`);
      }
    }
  });

  if (run.scriptOnly) {
    console.log('\n📝 Senaryo hazır (--script-only): ses ve video üretilmedi.');
    console.log(`   Dosya: ${run.scriptPath}`);
    console.log(`   Başlık: ${script.title}`);
    console.log(`   Kelime: ${countWords(script.narration)} | ~${estimateSeconds(script.narration).toFixed(0)} sn`);
    (script.scenes || []).forEach((scene, i) => {
      const objects = (scene.visualObjects || []).join(', ') || '-';
      console.log(`   ${String(i + 1).padStart(2)}. ${scene.narration}`);
      console.log(`       nesneler: ${objects}`);
    });
    console.log(`\n   Süre: ${((Date.now() - started) / 1000).toFixed(0)} sn`);
    return;
  }

  const { workDir, script, video, metadataPath } = run;
  const stat = await fs.stat(video.videoPath);
  console.log('\n✅ Video hazır');
  console.log(`   Dosya: ${video.videoPath}`);
  console.log(`   Süre: ${video.duration.toFixed(1)}s | Kare: ${video.frameCount} | ` +
    `Boyut: ${(stat.size / 1024 / 1024).toFixed(1)} MB`);
  console.log(`   Sahneler: ${(video.scenes || []).join(' → ')}`);

  const runInfoPath = path.join(workDir, 'run_info.json');
  const runInfo = JSON.parse(await fs.readFile(runInfoPath, 'utf8').catch(() => '{}'));
  const usedImages = (runInfo.scene_plan || []).filter((plan) => plan.image).length;
  console.log(`   Üretilmiş görsel: ${usedImages}/${(runInfo.scene_plan || []).length} sahne`);
  console.log(`   Kelime: ${countWords(script.narration)} | Önizleme: ${video.previewPath}`);
  if (video.coverPath) console.log(`   Kapak: ${video.coverPath}`);
  if (metadataPath) console.log(`   Künye: ${metadataPath}`);
  console.log(`   Toplam süre: ${((Date.now() - started) / 1000).toFixed(0)} sn`);

  if (video.duration < 30) {
    console.log('\n⚠️  Video 30 saniyeden kısa. TTS_WORDS_PER_SECOND veya TTS_RATE değerini kontrol et.');
  }
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}`);
  if (/fetch failed|ECONNREFUSED/i.test(err.message)) {
    console.error('   Ollama çalışıyor mu? `ollama serve` ve `ollama pull qwen2.5:7b` gerekli.');
  }
  if (/edge_tts|No module named edge_tts/i.test(err.message)) {
    console.error('   Ses için: pip install edge-tts (internet bağlantısı gerekir).');
  }
  process.exit(1);
});
````

## File: .env.example
````
TZ=Europe/Istanbul
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:7b

# --- Senaryo/konu üretimini hangi model yapsın ---
# ollama     : yerel, ücretsiz, internet gerekmez (CPU'da yavaş)
# gemini     : Google AI Studio, ücretsiz katman (kota dolabilir — 429)
# anthropic  : ücretli
# groq | openrouter | cerebras | together : OpenAI uyumlu, ücretsiz katmanlı
#   -> sadece LLM_API_KEY + LLM_MODEL yaz, URL hazır gelir
# lmstudio | llamacpp : yerel OpenAI uyumlu sunucu (anahtar gerekmez)
# custom     : LLM_API_URL + LLM_API_KEY + LLM_MODEL
LLM_PROVIDER=ollama
# OpenAI uyumlu sağlayıcılar için (groq/openrouter/cerebras/together/lmstudio/custom)
LLM_API_KEY=
# BOŞ BIRAKILABİLİR: model adı sağlayıcıda yoksa (404) kod `GET /models`
# listesinden uygun sohbet modelini kendisi seçer. `npm run models` ile listeyi gör.
LLM_MODEL=
LLM_API_URL=
LLM_API_TIMEOUT_MS=60000
GEMINI_API_KEY=
# BOŞ BIRAKIN: model otomatik seçilir. Google modelleri sık yeniden adlandırıyor;
# kod hem model listesini okur hem de 404 "use models/X" önerisine kendisi geçer.
# Elle yazmak isterseniz ör. gemini-3.8-flash.
GEMINI_MODEL=
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-4-5

# Gemini zaman aşımı (ms). Bağlantı yoksa her istek bu kadar bekler.
GEMINI_TIMEOUT_MS=45000
# 429/5xx/ağ hatasında kaç kez denensin (her denemede üstel bekleme).
LLM_RETRIES=2
# Gemini/anthropic çalışmazsa Ollama'ya düşülsün mü?
# 0 = düş (akış devam eder; CPU'da her çağrı dakikalar sürebilir)
# 1 = düşme, hemen hata ver — bağlantı sorunu varken bunu 1 yapın:
#     yavaş modelle 10 dakika beklemek yerine sorunu anında görürsünüz.
LLM_NO_FALLBACK=0
# Üst üste bu kadar hatadan sonra birincil sağlayıcı bu çalıştırmada bırakılır.
LLM_BREAKER_FAILURES=2

# Uzun senaryolar için üretim sınırı (token). 512 çok küçük kalıyordu.
OLLAMA_NUM_PREDICT=900
# Boş bırakılırsa Ollama GPU/CPU kararını kendi verir.
# 0 yazarsanız CPU'ya kilitlenir (yavaş).
OLLAMA_NUM_GPU=
# Model bellekte ne kadar kalsın (her istekte yeniden yüklenmesin).
OLLAMA_KEEP_ALIVE=30m
# Tek Ollama çağrısı için üst sınır (ms) ve yavaşlık uyarısı eşiği
OLLAMA_TIMEOUT_MS=300000
OLLAMA_SLOW_WARN_MS=90000

PREPARE_CRON=30 19 * * *
TELEGRAM_HOUR=19
TELEGRAM_MINUTE=55
PUBLISH_HOUR=20
PUBLISH_MINUTE=0

# --- Sahne görselleri (opsiyonel ama önerilir) ---
# Her cümle için ayrı illüstrasyon üretir. Boş bırakılırsa yerleşik çizim
# kütüphanesi (57 nesne, kompozisyon) kullanılır.
# openai       -> gpt-image-1 (OPENAI_API_KEY gerekir)
# gemini       -> imagen-3.0-generate-002 (GEMINI_API_KEY gerekir)
# custom       -> kendi ucuz API'niz (IMAGE_API_URL + IMAGE_API_KEY)
# pollinations -> ÜCRETSİZ, anahtar gerekmez (oran sınırlı, Flux tabanlı)
IMAGE_PROVIDER=
# openai: gpt-image-1 | gemini: imagen-3.0-generate-002 | pollinations: flux
IMAGE_MODEL=
# openai: 1024x1536 | gemini: 3:4 | pollinations: 1024x1536
IMAGE_SIZE=
IMAGE_API_KEY=
IMAGE_API_URL=
# Stil prompt'u (varsayılan: siyah marker çizgi sanatı, beyaz zemin, sade dolgu)
IMAGE_STYLE_PROMPT=
# Sahne başına en fazla deneme (1 üretim + 2 onarım). Vision puanı düşükse yeniden üretir.
IMAGE_MAX_ATTEMPTS=3
# Vision doğrulamasında bu puan ve üstü kabul edilir (1-10).
IMAGE_VISION_PASS=7
# Ücretsiz sağlayıcıda istekler arası bekleme (ms). Oran sınırına takılmamak için.
# İstekler arası bekleme (ms). Pollinations ücretsiz anonim katmanı oran sınırlı
# (yaklaşık 5-15 sn'de 1 istek). 429 gelirse kod bekleyip kendisi tekrar dener ve
# sonraki isteklerde beklemeyi artırır; yine de 8000'in altına indirmeyin.
IMAGE_REQUEST_DELAY_MS=8000
# 429/5xx gelirse kaç kez tekrar denenecek
IMAGE_429_RETRIES=4

# --- Görsel cila (render) ---
# Konturu keskinleştirir (0 = kapalı, 1 = varsayılan).
IMAGE_SHARPEN=1
# Konturu kalınlaştırır: 0 kapalı, 1-2 (küçük görsellerde çizgi kaybolmasın).
IMAGE_LINE_BOOST=1
# Video sonunda YouTube kapak karesi üret (1/0).
WHITEBOARD_COVER=1

# --- Görsel doğrulama (vision) ---
# Üretilen görsel cümleyi anlatıyor mu? Puan < IMAGE_VISION_PASS ise prompt düzeltilip
# yeniden üretilir. Anahtar yoksa atlanır; üretim durmaz.
# gemini | openai | custom   (custom: yerel vision sunucusu, POST {image, question})
VISION_CHECK=1
VISION_PROVIDER=
VISION_MODEL=
VISION_API_URL=
VISION_API_KEY=

# --- Araştırma (kaynak metin) ---
# Wikipedia (TR + EN) üzerinden doğrulanmış olgu toplar. 0 yazarsan atlanır.
RESEARCH_ENABLED=1
# Wikipedia maddesi konuyla en az bu oranda örtüşmeli (0-1). Altındaysa
# araştırma atlanır: yanlış maddeden bilgi yazmaktansa hiç yazmamak iyidir.
RESEARCH_MIN_MATCH=0.34
# Araştırma olgusundaki kelimelerin kaynakla örtüşme oranı (0-1).
# 0.45 altındaki "doğrulanmış bilgi" sayılmaz; sayı/tarih de kaynakta olmalı.
RESEARCH_FACT_OVERLAP=0.45
# Bu sayının altındaki sayılar (0-99) kaynak denetiminden muaf tutulur
# ("2 dakika", "%5"). 100+ sayılar kaynakta yoksa halüsinasyon sayılır.
GROUNDING_MIN_NUMBER=100
# Senaryo editör geçişi: soyut kelime / tekrar / kaynak uyumu / hook kontrolü.
SCRIPT_CRITIQUE=1
# Senaryo yazımı için toplam süre bütçesi (saniye). Model yavaşsa (7b, CPU)
# süre dolunca eldeki taslakla devam edilir; 20 dakika bekleyip hata vermez.
SCRIPT_BUDGET_SEC=600
# Bütçe/deneme sonunda "kusurlu ama izlenebilir" senaryo kabul eşiği.
# En az bu kadar cümle/kelime varsa video üretilir (altındaysa hata verilir).
# Tek geçiş modu: senaryo TEK çağrıda yazılır (plan + bölüm + ek turlar yok).
# auto = LLM_PROVIDER=ollama ise açık (CPU'da 20 dk yerine ~5 dk).
SCRIPT_SINGLE_PASS=auto
SCRIPT_FALLBACK_SCENES=6
SCRIPT_FALLBACK_WORDS=55
# Editör puanı bunun altındaysa senaryo bir kez daha yazılır (1-10).
SCRIPT_MIN_SCORE=7

# Beyaz tahta (keçeli kalem) video ayarları
PYTHON_BIN=python
# ffmpeg PATH'te yoksa tam yolu yazın (yoksa `pip install imageio-ffmpeg`)
FFMPEG_PATH=
# Türkçe karakter destekli kalın font (boşsa otomatik aranır)
WHITEBOARD_FONT=
# Kare biçimi: jpg (hızlı, varsayılan) veya png (kayıpsız, ~4 kat yavaş)
FRAME_FORMAT=jpg
# Parlak karaoke altyazı (konuşulan kelime sarı vurgulu). 0 yazarsan düz altyazı.
SUBTITLE_KARAOKE=1
# Kareleri paralel çizen işçi sayısı (1 = seri). 4, uzun videoda ~2 kat hız.
RENDER_WORKERS=1

# Arka plan müziği (ücretsiz): dosya yolu boşsa assets/music/ içindeki ilk parça kullanılır.
# 0 ses → sadece konuşma. YouTube Audio Library'den CC0 bir parça indirip yolunu verebilirsin.
MUSIC_PATH=
MUSIC_VOLUME=0.16
MUSIC_FADE_OUT=0.8

TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=

YOUTUBE_CLIENT_ID=
YOUTUBE_CLIENT_SECRET=
YOUTUBE_REDIRECT_URI=http://localhost:3000/oauth2callback
YOUTUBE_PRIVACY_STATUS=unlisted

TTS_VOICE=tr-TR-AhmetNeural
# Okuma hızı (edge-tts). +20% doğal; düşürünce video uzar.
TTS_RATE=+20%
# Sesin okuma hızı (kelime/saniye). 30-45 sn hedefi buna göre hesaplanır.
TTS_WORDS_PER_SECOND=2.9
````

## File: README.md
````markdown
# LocalAgentTeam

Ollama üzerinde yerel çalışan, **Node.js (ESM) + Python (Pillow)** ile yazılmış deneysel
çoklu ajan yazılım ekibi. Türkçe dikey Shorts üretir: trend konusu → araştırma →
çizilebilir senaryo → seslendirme → beyaz tahta animasyonu.

## Gereksinimler

- Node.js 20 veya üzeri
- npm
- Python 3.10+ (`Pillow`, `edge-tts`, `imageio-ffmpeg` — `requirements.txt`)
- Ollama
- Ollama üzerinde `qwen2.5:7b` veya yapılandırdığınız başka bir sohbet modeli
- ffmpeg (yoksa `imageio-ffmpeg` paketi kendi ikilisini getirir)

## Kurulum

```bash
npm install
python -m pip install -r requirements.txt
npm run env:init     # .env dosyasını .env.example'dan oluşturur (varsa üzerine yazmaz)
ollama pull qwen2.5:7b
npm run doctor       # her şey yerinde mi? (aşağıya bak)
```

### Ortam kontrolü: `npm run doctor`

Kurulumdan sonra tek komut tüm zinciri denetler ve eksik olan için **tam
komutu** yazar:

```
✅ Git deposu: bu klasör bir klon
✅ Node.js: v22.22.3
✅ npm paketleri: node_modules var
✅ .env dosyası: var
✅ Python: Python 3.12.1
✅ Python paketleri: tamam (Pillow 13.0.0)
✅ ffmpeg: C:\...\imageio_ffmpeg\binaries\ffmpeg-win-x86_64.exe
✅ Ollama: çalışıyor, qwen2.5:7b bulundu
```

Kırmızı satır varsa yanındaki `→` komutunu çalıştır, sonra `npm run doctor`
tekrar et. (Bot/YouTube için `.env` gerekir; yalnızca video üretiyorsan boş
kalması sorun değil.)

### Windows (PowerShell) — sıfırdan

```powershell
git clone https://github.com/Selcukseker0/LocalAgentTeamyedek.git
cd LocalAgentTeamyedek
npm.cmd install
python -m pip install -r requirements.txt
npm.cmd run env:init
ollama pull qwen2.5:7b
npm.cmd run doctor    # eksik varsa tam komutunu yazar
npm.cmd test          # 18 testin hepsi geçmeli
```

Klasörün **git deposu** olması şart: `git pull` yaparken `fatal: not a git
repository` hatası alıyorsan yanlış klasördesin (ZIP olarak indirilmiş eski bir
kopya) ya da `.git` klasörü silinmiş. Çözüm: doğru klasöre geç (`cd
C:\Users\<kullanıcı>\Desktop\LocalAgentTeamyedek-git`) veya yukarıdaki gibi
yeniden klonla. Güncellemek için `git pull` yeterlidir; ZIP kopyasında `git pull`
çalışmaz, yeni ZIP indirmen gerekir.

`pip` "normal site-packages is not writeable" derse bu bir hata değildir; pip
paketleri kullanıcı klasörüne kurar. Hâlâ "No module named PIL" alırsan
`python --version` ve `python -m pip --version` çıktısına bak, ardından
`python -m pip install --user -r requirements.txt` dene.

`.env` depoya **dahil değildir** (`.gitignore` içinde); her klonda bir kez
`npm run env:init` ile oluşturulur. Boş bırakılan alanların listesini de yazar.

Ollama uygulamasının/servisinin çalıştığından emin olun.

## Çalıştırma

```bash
npm start          # Telegram botu + otomatik zamanlanmış üretim
npm run auto-video # tek seferlik: konu -> araştırma -> senaryo -> ses -> 30-45 sn Short
```

### Her çalıştırmada yeni konu, 45-50 saniyelik Short

`npm run auto-video` (veya `npm start`) her çalıştığında **kendi konusunu**
seçer; aynı senaryo ikinci kez üretilmez:

1. `TrendAgent` güncel başlıkları toplar (Google Trends TR, BBC Türkçe,
   r/todayilearned) ve Ollama'ya "en ilgi çekici, daha önce işlenmemiş konu"
   seçtirir. RSS/Ollama erişilemezse 26 konuluk yedek liste devreye girer.
2. Seçilen konu `data/history.json` içindeki `usedTopics` listesine **hemen**
   yazılır; sonraki çalıştırmalar bu konuyu (ve benzerini) reddeder. Son
   kategoriler de `usedCategories` içinde tutulur, mümkünse farklı kategori
   seçilir.
3. `ScriptAgent` senaryoyu **sahne sahne JSON** olarak üretir (küçük modeller
   130 kelimeyi tek yanıtta yazamadığı için parça parça):

   1. plan çağrısı → başlık, kanca, 4 bilgi, kapanış sorusu,
   2. bölüm 1 → kanca + soru + birinci bilgi (7 sahne),
   3. bölüm 2 → ikinci/üçüncü bilgi (6 sahne),
   4. gerekirse ek sahne çağrısı.

   Her sahne üç alanlıdır: `narration` (seslendirilecek tam cümle),
   `image_prompt` (o cümle için çizilecek sahnenin tarifi), `title`
   (1-3 kelimelik bant yazısı). Hedef **30-45 saniye** (87-128 kelime),
   her cümle tek fikir ve somut bilgi (sayı, isim, neden-sonuç) taşır. Modelin döndürdüğü metin **render'dan önce otomatik denetlenir**
   (aşağıya bakın); denetim geçmezse senaryo 2 kez daha yazdırılır.

4. Ses `edge-tts` ile üretilir ve **kelime kelime zaman damgası** alınır
   (`src/whiteboard/tts_timing.py`). Altyazı ve sahne geçişleri bu gerçek
   zamanlara oturur; sabit süreyle bölme yapılmaz. Whisper'a gerek yoktur,
   zamanlama doğrudan TTS motorundan gelir. Video gerçek ses süresine göre
   karelenir.

Senaryo, modele "cümle dizisi" olarak yazdırılır:

```json
{"scenes":[
  {"narration":"Seslendirilecek tam cümle.",
   "visual_objects":["buz küpü","su damlası"],
   "image_prompt":"buz küpünün üstünden su damlıyor",
   "title":"3 KAT"},
  ...
]}
```

12-18 sahne, her cümle **6-16 kelime** (hedef 8-14). Toplam süre **30-45 saniye**
(87-128 kelime). Model kısa yazarsa 3 tura kadar ek sahne istenir; 75 kelimenin
altında kalırsa açık hata verilir (bozuk video üretilmez).

**Render'dan önce otomatik kontrol** (`validateScript`): her sahnede

- `narration` iki nokta, numara (`1)`, `3):`) veya etiket kelimesi
  (kanca/hook/sebep/kapanış) içermiyorsa,
- yarım kalmamışsa (`…`, virgül/bağlaç sonu) ve noktalaması varsa,
- kelime sayısı 6-16 aralığındaysa,
- aynı cümle iki kez geçmiyorsa (kelime örtüşmesi %70'in altında),
- **soyut kelime** yoksa (`gizemli`, `ilginç`, `şaşırtıcı`… — çekim ekleriyle birlikte),
- cümledeki **sayı kaynak bilgilerde** geçiyorsa (uydurma sayı reddedilir),

senaryo kabul edilir. Aksi hâlde sorunlar modele geri verilip yeniden yazdırılır
(2 deneme). Hâlâ bozuksa: sahne sayısı 8'in, kelime 75'in altındaysa üretim
açık hatayla durur; üstündeyse temizlenmiş hâliyle devam edilir.

### Senaryoyu hangi model yazıyor?

Varsayılan yerel Ollama (`qwen2.5:7b`). Daha iyi metin için bulut modeli
kullanılabilir:

```env
LLM_PROVIDER=gemini          # ollama | gemini | anthropic
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.0-flash
# veya
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=...
ANTHROPIC_MODEL=claude-sonnet-4-5
```

Bulut modeli hata verirse (anahtar yok, kota, ağ) akış durmaz; otomatik olarak
Ollama'ya düşer ve konsola uyarı yazar.

Senaryo kurgusu kısa video şablonuna göre istenir: **kanca (1-2 cümle) →
soru → sebep 1 → sebep 2 → kapanış sorusu**. Her cümle için ayrıca iki alan
gelir:

- `visual_objects`: cümlede geçen 2-4 somut nesne (`["buz küpü","su damlası"]`).
  Görsel üretiminde modele "bunları göster" diye verilir, vision doğrulamasında
  da eksik nesne listesiyle karşılaştırılır.
- `image_prompt`: sahnenin 6-16 kelimelik tarifi (ör. "buz küpünün üstünden su
  damlıyor"). Görsel üretimi kapalıysa yedek kompozisyon planlayıcısına ipucu olur.
- `title`: tahtanın üstüne el yazısıyla yazılacak 1-2 kelimelik vurgu.
  Modelin uydurduğu etiketler kabul edilmez: `title` sadece cümlenin içinde
  geçiyorsa kullanılır. Aksi hâlde etiket cümledeki **sayıdan** (`%40`,
  `3 KAT`) veya **konunun ana kelimesinden** üretilir; ikisi de yoksa bant
  çizilmez (anlamsız başlık yazılmaz). Aynı bant en fazla 2 sahnede görünür.

Hız kalibrasyonu: `tr-TR-AhmetNeural --rate=+20%` yaklaşık **saniyede 2.9
kelime** okuyor. Farklı ses/hız kullanırsanız `.env` içinde
`TTS_WORDS_PER_SECOND` değerini güncelleyin (örn. `2.6`).

```bash
# Konuyu kendiniz seçmek isterseniz:
node src/scripts/autoVideo.js --topic "Buz neden kaygandır?"
# Ek LLM inceleme turunu açmak için (yavaş):
node src/scripts/autoVideo.js --review
```

Çıktı: `output/auto/<zaman damgası>-<konu>/shorts_whiteboard_<zaman damgası>.mp4`,
yanında `preview.jpg` (4 karelik önizleme), `cover.jpg` (YouTube kapağı),
`run_info.json` ve `youtube_metadata.json`.

## Çizilebilir senaryo + görsel doğrulama

Görselin cümleyi anlatması iki şeye bağlı: **cümlenin çizilebilir olması** ve **görselin
doğrulanması**. İkisi de otomatik:

1. **Araştırma** (`src/agents/ResearchAgent.js`) — Wikipedia TR + EN maddesinden kaynak metin
   çekilir, model bu metinden 6-8 **somut olgu** çıkarır (sayı, yer, isim, neden-sonuç).
   Metinde karşılığı olmayan olgu elenir → **halüsinasyon yok**. `RESEARCH_ENABLED=0` ile kapanır.
2. **Çizilebilir script** (`ScriptAgent`) — her sahne `{narration, visual_objects, image_prompt}`.
   Kural: cümlede en az bir somut isim; `gizemli, ilginç, harika, inanılmaz, şaşırtıcı…` gibi
   soyut kelimeler **doğrulamada hata** sayılır. Cümle 8-14 kelime, 2-4 saniye.
3. **Editör geçişi** — render'dan önce ayrı bir LLM turu senaryoyu 1-10 puanlar (soyut kelime,
   tekrar, kaynak uyumu, hook). `SCRIPT_MIN_SCORE` (varsayılan 7) altındaysa bir kez daha yazılır.
4. **Görsel doğrulama** (`src/agents/VisionAgent.js`) — üretilen görsel + cümle modele gösterilir:
   `{"score": 7, "missing": [...]}`. Puan `IMAGE_VISION_PASS` altındaysa **eksik nesneler
   prompt'a eklenip yeniden üretilir** (en fazla `IMAGE_MAX_ATTEMPTS`, varsayılan 3).
   Aynı görsel iki sahnede çıkarsa (hash) yeni kompozisyon istenir.

```env
VISION_PROVIDER=gemini      # gemini | openai | custom (yerel)
VISION_MODEL=gemini-2.0-flash
IMAGE_MAX_ATTEMPTS=3
IMAGE_VISION_PASS=7
```

Vision anahtarı yoksa doğrulama atlanır, üretim devam eder.

## Sahne görselleri (Flux / Imagen / gpt-image)

Her cümle için **ayrı illüstrasyon** üretilebilir. Açmak için `.env`:

```env
IMAGE_PROVIDER=gemini            # openai | gemini | custom | pollinations
IMAGE_MODEL=imagen-3.0-generate-002
GEMINI_API_KEY=...
# openai: IMAGE_PROVIDER=openai, IMAGE_MODEL=gpt-image-1, OPENAI_API_KEY=...
# ÜCRETSİZ, anahtar yok: IMAGE_PROVIDER=pollinations / IMAGE_MODEL=flux
```

**Para vermeden denemek:** `IMAGE_PROVIDER=pollinations` — anahtar gerekmez,
Flux tabanlı ücretsiz servis (oran sınırlı; istekler arası bekleme `IMAGE_REQUEST_DELAY_MS`).
Kalite/maliyet dengesi için `docs/denetim.md` içindeki sağlayıcı tablosuna bakın.

- Stil prompt'u sabittir: *hand-drawn black marker line art, whiteboard doodle
  style, centered composition, pure white background, simple flat marker
  coloring (yellow, blue, orange)*. `IMAGE_STYLE_PROMPT` ile değiştirilebilir.
- Prompt = sabit stil + `image_prompt` + `visual_objects` ("Must clearly show: ...").
  Stil ekinde **`no text`** vardır: görsel modeller Türkçe yazıyı bozuk üretiyor.
- Görseller `output/.../images/scene_01.png ...` olarak saklanır; aynı klasörde
  tekrar çalıştırılırsa yeniden üretilmez (önbellek).
- **Anahtar yoksa veya üretim başarısız olursa** video durmaz: o sahne için
  yerleşik çizim kompozisyonu kullanılır. Yani sistem ücretsiz de çalışır.
- `IMAGE_PROVIDER=custom` + `IMAGE_API_URL` ile kendi ucuz API'niz bağlanır
  (`POST {prompt}` → `{"image":"<base64>"}` veya `{"url":"..."}`).
- **Görsel cila (render):** `IMAGE_SHARPEN=1` konturu keskinleştirir,
  `IMAGE_LINE_BOOST=1` kalınlaştırır (küçük görsellerde çizgi kaybolmasın).
- **Kapak karesi:** video bittiğinde `cover.jpg` üretilir (1080x1920, sarı bantta
  büyük başlık + çizim). `WHITEBOARD_COVER=0` ile kapatılır.

Render tarafında her illüstrasyon **çiziliyormuş gibi** açılır:

1. Sahne süresinin ilk ~%68'inde siyah konturlar yukarıdan aşağıya maske ile
   açılır; el (şeffaf arka planlı sprite) açılma sınırını takip eder.
2. Kalan sürede renk katmanı soldan sağa fırça gibi süpürülür.
3. Görsel genişliğin ~%86'sını kaplar, üstte bant yazısı ve altta altyazı için
   boşluk bırakılır.

## Shorts video görünümü (beyaz tahta / keçeli kalem stili)

Videolar stok klip yerine **beyaz kâğıt üzerine keçeli kalemle çizim** olarak
üretilir: dikey 1080x1920, beyaz zemin, siyah marker çizgileri, seçici renk
dolguları (bal sarısı, süt mavisi, ekmek kahvesi) ve sağ alttan giren gerçek
bir el. Altyazılar ekranın altında koyu yarı saydam kutuda beyaz kalın yazıyla
gösterilir; **konuşulan kelime sarı bantla (`#F2B705`) vurgulanır** (karaoke).
Kelime zamanları TTS'ten gelir, cümleyle eşleşmeyen altyazı parçası otomatik
olarak düz beyaz altyazıya döner (`SUBTITLE_KARAOKE=0` ile tümüyle kapatılır).

Akış:

1. `WhiteboardVideoAgent` senaryoyu cümlelere böler ve süreleri TTS kelime
   zamanlarından çıkarır (yoksa altyazı ipuçları, en son tahmini süre).
1b. `IMAGE_PROVIDER` açıksa `ImageAgent` her cümle için illüstrasyon üretir;
   üretilemeyen sahneler aşağıdaki kompozisyon yoluna düşer.
2. (Görsel üretimi kapalıysa) her cümle için **1-3 nesnelik çizim kompozisyonu**
   planlanır: model cümleyi ve `image_prompt`'u okur, katalogdan nesneleri
   seçip sayfaya yerleştirir
   (`{"type":"ice","x":0.42,"y":0.58,"size":0.45}`). Model yoksa anahtar
   kelimeden tek nesne üretilir; **boş sayfa bırakılmaz**, arka arkaya aynı
   kompozisyon gelmez.
3. `src/whiteboard/render.py` (Pillow) her sahneyi kare kare çizer. Çizim
   gerçek marker hissi verecek şekilde yapılır (`src/whiteboard/ink.py`):
   değişken uç kalınlığı ve basınç profili, uç birikmesi, darbeler arasında
   kalemin havada gezinmesi, kâğıt grain/lif dokusu ve vinyet, yarı saydam
   bantlı renk dolguları. El sahne başında kadraja girer, kalemi takip eder
   ve sahne sonunda kareyi terk eder. Altyazılar da karelere gömülür.
4. `ffmpeg` kareleri sesle birleştirir. `assets/music/` içinde parça varsa
   (veya `MUSIC_PATH` verilmişse) müzik düşük seste döngüye alınır ve
   **konuşma sırasında otomatik kısılır** (sidechain ducking), sonda fade-out
   yapar. Zaman damgalı
   `shorts_whiteboard_YYYYMMDD-HHMMSS.mp4` dosyasını üretir; her çalıştırma
   kendi klasörüne yazar (`preview.jpg`, `run_info.json`, `frames/`).

### Gereksinimler

```bash
pip install Pillow imageio-ffmpeg    # render + ffmpeg (sistemde ffmpeg yoksa)
pip install edge-tts                 # seslendirme (VoiceAgent)
```

`ffmpeg` sistemde kuruluysa doğrudan kullanılır; değilse `imageio-ffmpeg`
paketindeki statik sürüm bulunur. Özel bir kurulum için `FFMPEG_PATH`
değişkenini kullanın.

### Tek başına deneme

> `whiteboard-demo` hızlı bir görsel kontroldür: her çalıştırmada 30-45
> saniyelik örnek metinlerden birini **rastgele** seçer. Gerçek akış (trend
> konusu + kendi senaryosu) için `npm run auto-video` kullanın.

```bash
npm run whiteboard-demo
# veya kendi metninizle
node src/scripts/whiteboardDemo.js --text "Bal neden bozulmaz? ..." \
  --audio output/voice.mp3 --srt output/subs.srt
```

Ses dosyası verilmezse video sessiz üretilir; altyazılar yine gömülür.
Müzik yalnızca konuşma sesi varken eklenir (sessiz videoya müzik bindirilmez).
1080x1920, 30 fps bir videonun kare üretimi ortalama bir dizüstünde
~1-1.5 dakika sürer.

Her çalıştırma kendi zaman damgalı dosyasını üretir, ör.
`output/whiteboard-demo/shorts_whiteboard_20261114-213524.mp4`. Aynı klasörde:

- `preview.jpg` — 4 karelik önizleme (videonun gerçekten yeni olduğunu
  anlamanın en hızlı yolu)
- `run_info.json` — git commit, sahne sırası, kare sayısı, süre, ses dosyası
- `frames/` — kareler (her çalıştırmada sıfırlanır)

Konsol çıktısı ayrıca dosya boyutu ve SHA1 özetini yazar; iki çalıştırmanın
çıktısı aynı görünüyorsa SHA1 ve `run_info.json` içindeki commit ile
karşılaştırabilirsin.

### Windows (PowerShell) notları

`npm : File ...\npm.ps1 cannot be loaded because running scripts is disabled on this system`
hatası PowerShell betik politikasından gelir. Şu seçeneklerden biri:

```powershell
npm.cmd run whiteboard-demo                        # en hızlı çözüm
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned # kalıcı çözüm (yönetici gerekmez)
```

`ERR_MODULE_NOT_FOUND: Cannot find package 'dotenv'` hatası bağımlılıkların
kurulmadığı anlamına gelir:

```powershell
npm install
```

`.env` desteği isteğe bağlıdır: `node_modules` yoksa proje çökmez, yalnızca
`[config] dotenv bulunamadı` uyarısı verir ve doğrudan beyaz tahta demosu
çalışır.

Python birden fazla sürümde kuruluysa (`py`, Microsoft Store sürümü, venv)
`WhiteboardVideoAgent` içinde **Pillow'un kurulu olduğu yorumlayıcı** otomatik
seçilir. Yine de bulunamazsa:

```powershell
py -3 -m pip install Pillow imageio-ffmpeg
$env:PYTHON_BIN = "py"
```

Font otomatik aranır; Windows'ta `C:\Windows\Fonts\arialbd.ttf` kullanılır.
Farklı bir yazı tipi için `WHITEBOARD_FONT` değişkenine `.ttf` yolunu yazın.

### Sahne kütüphanesi (yedek yol)

> Varsayılan yol artık **sahne başına üretilen illüstrasyon**. Bu kütüphane,
> `IMAGE_PROVIDER` boşken veya görsel üretilemediğinde devreye girer; 57 hazır
> doodle'dan oluşur ve rastgele görünebilir (bkz. `docs/cizim-mantigi.md`).

Sahneler `src/whiteboard/scenes.py` içinde vektör çizim darbeleri olarak
tanımlıdır:

- Genel: `egyptian_vase`, `honey_pot`, `milk_bread_honey`, `water_drop`,
  `bacteria_honey`, `bee`, `question`, `clock`, `sun`, `heart`, `house`,
  `book`, `check`, `cross`, `generic`
- Trend/ekonomi: `chart`, `money`, `shopping`, `factory`
- Teknoloji/sağlık/çevre: `phone`, `shield`, `flame`, `cloud_rain`
- Günlük hayat: `coffee`
- Doğa/bilim: `sky`, `rainbow`, `planet`, `coffee`, `tree`, `thermometer`, `ice`, `leaf`, `moon`
- İnsan/algı: `eye`, `ear`, `brain`, `heart`
- Yolculuk: `boat`, `airplane`, `road`, `bridge`, `map`, `ladder`
- Teknoloji/günlük: `lightbulb`, `battery`, `car`, `rocket`, `brain`, `map`

`python src/whiteboard/render.py --list-scenes` komutu güncel listeyi verir.

Katalog 57 nesnedir (buz, tuz, göz, kulak, anahtar, merdiven, köprü, tekne,
uçak, takvim, ay, mıknatıs, yaprak, yol, insan, iki insan, konuşma balonu,
yukarı/aşağı ok, yıldız, büyüteç, dişli dahil). Nesneler tek tek de kullanılır,
1-3 tanesi birleştirilerek sahne kurulur. Bir sahne videoda en fazla 2 kez
kullanılır, arka arkaya aynı sahne gelmez; konu bir sahneyi doyurduğunda
aynı görsel aileden (doğa, günlük hayat, bilim...) anlamca en yakın sahne
seçilir. Hiçbir sahneye uymayan cümlelerde videonun "konu sahnesi" (ör. kahve
anlatımında kahve fincanı) kullanılır; rastgele çizim yapılmaz.

Sahne seçim sırası: Ollama planı → cümlenin `image_prompt` tarifi → anahtar kelimeler →
konu sahnesi → ailesi. Ollama'nın döndürdüğü Türkçe cevaplar ("vazo", "bal
küpü") otomatik olarak katalog kimliğine çevrilir ve kısmi planlar da kabul
edilir. Hangi cümlenin hangi sahneyi hangi kaynakla aldığı `run_info.json`
içindeki `scene_plan` alanında görülür.

Yeni nesne eklemek için `src/whiteboard/scenes.py` içinde `scene_<isim>()`
fonksiyonu yazıp `SCENES` sözlüğüne kaydedin; `SCENE_KEYWORDS` içine anahtar
kelimeleri, `WhiteboardVideoAgent.js` içindeki `SCENE_HINTS` sözlüğüne Türkçe
açıklamayı ekleyin (model bu açıklamadan seçer).

### El görseli

`src/whiteboard/assets/hand_marker.png` yeşil perdeden alfa kanalına
çevrilmiş bir el sprite'ıdır. Farklı bir el kullanmak için
`hand_marker_raw.png` dosyasını düz yeşil zeminli bir görselle değiştirip:

```bash
python src/whiteboard/prepare_hand.py
```

komutunu çalıştırın. `hand_marker.png` yoksa render vektörel yedek eli kullanır.

Render sırasında elden üç açı/ölçek varyantı üretilir ve kol kadraj dışına
taşacak şekilde uzatılır; her sahne farklı varyantı kullanır. Böylece aynı el
tekrar ediyormuş hissi azalır ve sprite sınırında sert kesik görünmez.

## Hız

30-45 saniyelik bir videonun tipik süreleri (4 çekirdek CPU, GPU yok):

| Adım | Süre |
| --- | --- |
| Konu seçimi (Ollama) | 20-45 sn |
| Senaryo (Ollama, 3-4 istek) | 90-180 sn |
| Seslendirme (edge-tts) | 5-10 sn |
| Kare çizimi + kodlama | 60-120 sn (`RENDER_WORKERS=4` ile ~yarısı) |
| Görsel üretimi (Imagen, 14 sahne) | 90-240 sn |
| Vision doğrulama (+onarımlar) | 30-90 sn |

Hız için:

- `OLLAMA_NUM_GPU` **boş** bırakılmalı; `0` yazmak modeli CPU'ya kilitler.
- `OLLAMA_KEEP_ALIVE=1h` modelin bellekte kalmasını sağlar (ilk yükleme 10-30 sn).
- Ek Ollama incelemesi varsayılan olarak **kapalı**; `--review` ile açılır (her tur ~1 dk ekler).
- Kareler varsayılan olarak **JPEG** yazılır (`FRAME_FORMAT=jpg`). PNG yaklaşık 4 kat yavaştır.
- `RENDER_WORKERS=4` kareleri sahne sınırlarından böler ve paralel çizer; çıktı
  birebir aynıdır (deterministik tohum), 4 çekirdekte ~2 kat hız. Sorun çıkarsa
  otomatik olarak seri çizime döner.
- Karaoke altyazı ek maliyet getirmez (kelime zamanları zaten TTS'ten geliyor).
- `--topic "..."` ile konu seçimini, `--text "..."` ile senaryo üretimini atlayabilirsiniz.

## Kota bitti (429) — ücretsiz alternatifler

`Gemini API hatası (429) ... exceeded your current quota` → bağlantı çalışıyor,
**anahtarın ücretsiz kotası** bitti. Sırayla:

1. **Yeni anahtar** (en hızlı): [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
   → yeni proje oluştur → anahtarı `.env`e yaz. Yeni Anahtar = yeni kota.
2. **Başka ücretsiz sağlayıcı** (OpenAI uyumlu, kod desteği var):

```env
LLM_PROVIDER=groq
LLM_API_KEY=gsk_...
LLM_MODEL=llama-3.3-70b-versatile
```

   Hazır URL'ler: `groq`, `openrouter`, `cerebras`, `together` (bulut, ücretsiz
   katman) · `lmstudio`, `llamacpp` (yerel, anahtar gerekmez) ·
   `custom` + `LLM_API_URL`.
3. **Bekle** — günlük kota sıfırlanınca düzelir.
4. **Ollama'ya dön** — `LLM_PROVIDER=ollama`. CPU'da yavaş; artık akış açık
   olduğu için beklerken yazıldığını görürsün (`Ollama yazıyor… 320 karakter, 48 sn`).

`LLM_NO_FALLBACK=1` iken kota/bağlantı hatasında akış hemen durur — yanlış
modelle 10 dakika beklemek yerine sorunu görürsün.

## Bozuk `.env` — sessizce kapanan kontroller

`.env` elle düzenlenirken üç hata sık oluyor ve **hiçbiri hata vermiyordu**:

| Yazım | Sonuç |
|---|---|
| `GROUNDING_MIN_NUMBER=10cls` | `Number('10cls')` = `NaN` → uydurma-sayı kontrolü tamamen kapanır |
| Aynı anahtar iki kez (`LLM_PROVIDER=gemini` … sonra `=groq`) | sessizce son satır geçerli olur, hangisinin çalıştığı belirsiz kalır |
| Değerin sonunda boşluk/nokta (`gsk_...X. `) | anahtar geçersiz, 401 |

Artık ikisi de yakalıyor:

```
✅ doctor → .env içeriği: sayısal değerler ve anahtarlar tutarlı
❌ doctor → .env içeriği: GROUNDING_MIN_NUMBER="10cls" sayı değil …
```

`auto-video` da başlamadan önce dosyayı denetler; **hata varsa hiç üretime
girmez** (araştırma/senaryo/render beklemez):

```
⚠️  .env: 4 sorun (3 hata, 1 uyarı)
   ❌ GROUNDING_MIN_NUMBER="10cls" sayı değil … (2. satır)
   ⚠️  3. satırda değerin sonunda boşluk/nokta var ("_abcX.")
   ❌ LLM_PROVIDER birden fazla tanımlı (1. ve 5. satır)
❌ .env içinde düzeltilmesi gereken hata var — üretim başlatılmadı.
```

Temiz başlangıç dosyası depoda: **`.env.duzeltilmis`** (anahtarlar boş).

```powershell
Copy-Item .env.duzeltilmis .env -Force
notepad .env            # LLM_API_KEY satırına yeni anahtarını yaz
npm.cmd run doctor
```

Kurallar: her anahtar **bir kez**, sayısal alanlara harf yazma, değerin sonunda
boşluk/nokta bırakma, `GEMINI_MODEL`/`VISION_MODEL` gibi model adlarını
**uydurma** (boş bırak, kod çözer).

### Model adı 404 verirse: canlı listeden otomatik seçim

Sağlayıcılar modelleri kaldırıyor. Gerçek olay: `LLM_MODEL=llama-3.3-70b-versatile`
Groq'ta kaldırıldı → `404 model_not_found`, video hiç başlamadı.

```
❌ LLM (groq): API hatası (404): The model `llama-3.3-70b-versatile` does not exist…
```

Artık 404 gelince kod `GET /models` listesini okuyup uygun **sohbet** modelini seçer
(ses/gömme/görsel modelleri elenir; `gpt-oss-120b`, `llama-3.3-70b`, `qwen3-32b`,
`kimi-k2`… sırasıyla tercih edilir) ve isteği bir kez daha dener:

```
[llm] groq: "llama-3.3-70b-versatile" bulunamadı (404) — canlı listeden "openai/gpt-oss-120b" seçildi (4 model).
✅ LLM (groq): openai/gpt-oss-120b · https://api.groq.com/openai/v1 · 1.1 sn · otomatik seçildi
⚠️  LLM_MODEL satırı: .env'deki LLM_MODEL (llama-3.3-70b-versatile) sağlayıcıda yok
   → notepad .env → LLM_MODEL=openai/gpt-oss-120b  (ya da boş bırakın)
```

`LLM_MODEL` satırını **boş bırakmak** artık geçerli: kod her çalıştırmada listeyi
okuyup seçer. Hangi modellerin açık olduğunu görmek için:

```powershell
npm.cmd run models            # .env'deki sağlayıcı
npm.cmd run models -- groq    # belirli sağlayıcı (→ işaretli satır önerilen)
```

### Değerler artık okunurken düzeltiliyor

Sohbetten anahtar kopyalayınca sonunda nokta kalıyor: `LLM_API_KEY=gsk_...0mb6X.`
→ Groq **401 "Invalid API Key"**. Uyarı vermek yetmediği için `.env` kendi
okuyucumuzla yükleniyor (`src/utils/envLoad.js`) ve şunlar otomatik temizleniyor:

- baştaki/sondaki **boşluk**
- `_KEY` / `_TOKEN` / `_SECRET` / `_ID` / `_MODEL` / `_URL` ile biten alanlarda
  sondaki **nokta** (serbest metinlerde nokta korunur)
- `"..."` / `'...'` tırnakları ve `# yorum` kuyruğu

```
🔧 .env: LLM_API_KEY — 31. satırda sonundaki "." temizlendi (okurken düzeltildi).
```

401 alırsan hata mesajı anahtarın parmak izini de yazar, tamamını değil:

```
❌ LLM (groq): API hatası (401): anahtar reddedildi — LLM_API_KEY: 56 karakter · gsk_…b6X
   → 401 = anahtar geçersiz: console.groq.com/keys üzerinden yenisini al …
```

`doctor` ayrıca anahtarın **biçimini** denetler (Groq `gsk_` + ~48 karakter,
OpenRouter `sk-or-v1-`…): eksik/fazla yapıştırma uyarı olarak görünür.

## Gemini / model bağlantısı ve yavaşlık

`npm run doctor` artık birincil modeli **gerçekten çağırır**; video başlatmadan
önce bağlantıyı görürsünüz:

```
✅ Gemini (gemini): gemini-3.8-flash · 1.4 sn
✅ Ollama: çalışıyor (12 ms), qwen2.5:7b bulundu
❌ Ollama hızı: 4.8 sn (12 kelime) · ⚠️ yavaş (~0.4 sn/kelime)
```

- **`Gemini ❌ … TimeoutError / fetch failed`** → internet, VPN, güvenlik duvarı
  veya DNS. Kod artık IPv4'ü öne alır (`LLM_DNS_ORDER=ipv4first`), 45 sn'de
  vazgeçer (`GEMINI_TIMEOUT_MS`), 429/5xx/ağ hatasında üstel bekleme ile tekrar
  dener ve **gerçek hata kodunu** yazar (ECONNRESET, ENOTFOUND…).
- **`gemini-2.0-flash artık yok` (404)** → kendiliğinden çözülür: kod API'nin
  önerdiği model adına geçer (`use models/X`), olmazsa model listesinden en yeni
  flash'ı seçer. `GEMINI_MODEL` **boş bırakılabilir**.
- **`LLM_NO_FALLBACK=1`** → birincil model çalışmazsa Ollama'ya düşmez, hemen
  hata verir. Bağlantı sorunu varken bunu açın: yoksa her istem 45 sn × 2 deneme
  bekler ve sonunda yavaş modelle yazmaya başlar.
- **Devre kesici** → üst üste `LLM_BREAKER_FAILURES` (2) hatadan sonra birincil
  sağlayıcı o çalıştırmada bırakılır; kalan adımlar boşuna beklemez.

### Sadece senaryoyu görmek (ses/render beklemeden)

```powershell
npm.cmd run auto-video -- --script-only --topic "Bal neden bozulmaz?"
```

Senaryoyu üretir, cümleleri ve her cümlenin çizilebilir nesnelerini ekrana
basar, `script.json` yazar ve **durur** (ses, görsel, render yok). Metin
kalitesini 20 dakika bekleyip video üretmeden denetlemek için.

### Yalnızca Ollama ile çalışırken hız

CPU'da `qwen2.5:7b` her çağrıda 3-9 dakika harcıyordu ve senaryo 5-6 çağrı
istiyordu. Artık:

- `SCRIPT_SINGLE_PASS=auto` (varsayılan): `LLM_PROVIDER=ollama` iken senaryo
  **tek çağrıda** yazılır. Toplam süre ~20 dk yerine ~5-7 dk.
- `OLLAMA_TIMEOUT_MS` (5 dk) tek çağrının sonsuza kadar asılı kalmasını engeller.
- 90 sn'den uzun yanıtta "CPU'da çalışıyor olabilir" uyarısı basılır.
- Daha hızlısı: `ollama pull qwen2.5:3b` + `OLLAMA_MODEL=qwen2.5:3b`
  (kalite düşer ama 7b CPU'da kullanılamayacak kadar yavaşsa tek çare).

## Senaryo üretilemedi / yanlış konu (sık görülen)

Bu hatalar artık büyük ölçüde otomatik çözülüyor, ama belirtileri bilmek işe yarar:

- **`Konu Türkçe/kısa değil, reddedildi`** → model İngilizce ya da çok uzun başlık
  döndürdü; otomatik yeniden denenir. Sürekli oluyorsa `OLLAMA_MODEL=qwen2.5:14b`.
- **`Konuyla ilgili madde yok; en yakın sonuç "..." yeterince alakalı değil`** →
  Wikipedia araması konuyla örtüşmeyen bir madde buldu (ör. "Buzun sırrı ne?"
  sorusunun "Mehmed Selim **Sırrı** Paşa"ya gitmesi) ve araştırma atlandı.
  Bu bilinçli: yanlış maddeden bilgi yazmak, hiç yazmamaktan kötü. Senaryo
  modelin kendi bilgisiyle yazılır. Eşiği `RESEARCH_MIN_MATCH` ile ayarlayabilirsin.
- **`... uzun cümle ikiye bölündü` / `... kısa cümle komşusuna eklendi`** →
  7b modeli 20-30 kelimelik cümleler yazıyor; cümleler artık **atılmıyor**,
  virgül/bağlaç sınırından bölünüyor. Eskiden bu yüzden senaryo boşalıyordu.
- **`Senaryo bütçesi doldu`** → `SCRIPT_BUDGET_SEC` (varsayılan 10 dk) aşıldı.
  Akış durmaz; eldeki taslak `SCRIPT_FALLBACK_SCENES`/`SCRIPT_FALLBACK_WORDS`
  eşiğini geçiyorsa video üretilir (biraz kısa olabilir).
- **`kaynakta olmayan sayı`** → 100 ve üzeri sayılar (yıl, nüfus, ölçü) kaynakta
  yoksa senaryo reddedilir. 0-99 arası sayılar serbest (`GROUNDING_MIN_NUMBER`).
  `3.000` ile `3000` aynı sayı sayılır.

## Ses sorunları

Video üretildikten sonra konsolda iki satırdan birini görürsünüz:

- `Ses videoya eklendi (46.2s).` → ses mp4 içinde.
- `UYARI: Ses dosyası verildi ama mp4 içinde ses akışı yok!` → mux başarısız.

Seslendirme hiç üretilemezse akış açık hata verir (`Seslendirme başarısız...`),
sessiz video üretmez. Sık nedenler: `edge_tts` yanlış Python'a kurulu
(`PYTHON_BIN` ayarlayın), internet yok veya `TTS_VOICE` geçersiz.

### Altyazı / zamanlama sorunları

- `Ses: 78 KB, 412 kelime zamanı, 61 altyazı parçası.` → zamanlama TTS'ten
  alındı, altyazılar 6-8 kelimelik parçalar hâlinde cümle sınırlarına oturuyor.
- `Kelime zamanlaması alınamadı (...); CLI yedeğine geçiliyor.` → `edge_tts`
  sürümü kelime sınırı bilgisi vermiyor. Çözüm: `python -m pip install -U edge-tts`.
  Bu durumda video üretilir ama altyazı zamanlaması edge-tts'in kendi VTT'sinden
  gelir (daha kaba).
- `Zamanlama kaynağı: kelime zamanları | altyazı ipuçları | tahmini` satırı
  hangi yolun kullanıldığını söyler.

### Araştırma (konu doğrulama)

`ResearchAgent` Wikipedia **TR + EN** maddelerini çeker, düz metni modele verip
6-8 somut olgu çıkarır. Kaynak metinle örtüşmeyen olgu (uydurma) atılır; senaryo
bu olgulara bağlı kalır ve cümlelerdeki sayılar kaynakla karşılaştırılır.
Ağ yoksa veya madde bulunamazsa uyarı yazıp normal üretime devam eder
(`Araştırma yapılamadı ...`). `RESEARCH_ENABLED=0` ile kapatılır.

## Kontroller

```bash
npm test                                          # node:test paketi (18 test)
npm run doctor                                    # ortam/kurulum kontrolü
node --check src/agents/WhiteboardVideoAgent.js   # sözdizimi
npm run whiteboard-demo                           # uçtan uca duman testi (sessiz video)
```

Video üretildikten sonra hat **kendi kendini denetler** (`QualityAgent`): dosya
boyutu, çözünürlük (1080x1920), ses kanalı, ses-görüntü senkronu, 25-55 sn süre
bandı, 1.5 sn'den uzun siyah ekran ve sessiz ses. CLI'da bu kontroller uyarı
olarak basılır, bot akışında hata sayılır (yayına çıkmaz). Çizim sırasında da
her sahnenin mürekkep yoğunluğu ölçülür; neredeyse boş kalan sahne
`UYARI: sahne N ... neredeyse boş` satırıyla bildirilir.

`npm run whiteboard-demo` 30-45 saniyelik sessiz bir video üretir; süre, sahne
zinciri ve çıktı dosyası konsolda raporlanır. `run_info.json` içindeki
`duration` değeri beklenen aralıkta mı diye bakın.

## Yapılandırma

İsteğe bağlı olarak `.env.example` dosyasındaki değişkenleri ortam değişkeni olarak tanımlayın:

- `OLLAMA_BASE_URL`: Ollama Chat API adresi
- `OLLAMA_MODEL`: Kullanılacak model

Proje `.env` dosyasını otomatik yükler. Senaryo, senaryo inceleme, trend seçimi ve hata analizi yerel Ollama modeliyle çalışır; bu akışlarda Gemini API anahtarı kullanılmaz.

## Hata analizi

Bot akışında (`npm start`) video üretimi 3 denemede başarısız olursa
`DeveloperAgent` hatayı yerel modele yorumlatır ve Telegram bildirimine kısa bir
çözüm notu ekler. Kod üretmez, kod çalıştırmaz, dosya değiştirmez — yalnızca
açıklama metni döner.
````
