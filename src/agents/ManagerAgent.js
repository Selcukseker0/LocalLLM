import fs from 'node:fs/promises';
import { config } from '../config.js';
import { log } from '../logger.js';
import { storage } from '../storage.js';
import { generateShort } from '../pipeline/shortPipeline.js';
import { TelegramAgent } from './TelegramAgent.js';
import { YouTubeAgent } from './YouTubeAgent.js';

const FIVE_MINUTES = 5 * 60_000;
export function nextPublishTime(now = new Date(), { hour = config.publishHour, minute = config.publishMinute, leadMs = FIVE_MINUTES } = {}) {
  const publishAt = new Date(now);
  publishAt.setHours(hour, minute, 0, 0);
  if (publishAt.getTime() - leadMs <= now.getTime()) publishAt.setDate(publishAt.getDate() + 1);
  return publishAt;
}

export class ManagerAgent {
  constructor() {
    this.telegram = new TelegramAgent();
    this.youtube = new YouTubeAgent();
    this.pendingJob = null;
    this.isPublishing = false;
    this.isSendingPreview = false;
    this.preparing = null;
    this.runShort = generateShort;
    this.restoring = null;
  }

  async updateRunFile(job, status, details = {}) {
    if (!job?.workDir) return;
    const file = `${job.workDir}/run_info.json`;
    try {
      const info = JSON.parse(await fs.readFile(file, 'utf8'));
      await fs.writeFile(file, JSON.stringify({ ...info, status, publication: { ...(info.publication || {}), ...details, status, updatedAt: new Date().toISOString() } }, null, 2), 'utf8');
    } catch (error) { log('ManagerAgent', `run_info yayın durumu yazılamadı: ${error.message}`, 'WARN'); }
  }

  async restorePendingJob() {
    if (this.restoring) return this.restoring;
    this.restoring = storage.getPendingJob().then(async (job) => {
      if (job?.videoPath) {
        const exists = await fs.stat(job.videoPath).then(() => true).catch(() => false);
        if (job.status === 'uploading') {
          job.status = 'upload_uncertain';
          job.lastUploadError = 'Uygulama upload sırasında kapanmış; olası çift yüklemeyi önlemek için otomatik tekrar durduruldu.';
          await storage.setPendingJob(job);
          await this.updateRunFile(job, 'upload_uncertain', { error: job.lastUploadError });
        }
        if (exists) this.pendingJob = job;
        else log('ManagerAgent', `Kuyruk dosyası bulunamadı; bekleyen iş atlandı (${job.videoPath}).`, 'ERROR');
      }
      return this.pendingJob;
    }).finally(() => { this.restoring = null; });
    return this.restoring;
  }

  startBot() {
    this.telegram.init(
      async () => this.publishPendingVideo({ immediate: true }),
      async (decision) => this.handleDecision(decision)
    );
    void this.restorePendingJob();
  }

  async handleDecision(decision) {
    await this.restorePendingJob();
    if (!this.pendingJob) return;
    this.pendingJob.decision = decision;
    if (decision === 'postpone') {
      const nextDay = new Date(this.pendingJob.publishAt || Date.now());
      nextDay.setDate(nextDay.getDate() + 1);
      this.pendingJob.publishAt = nextDay.toISOString();
      this.pendingJob.previewSent = false;
      this.pendingJob.status = 'ready';
    } else if (decision === 'cancel') {
      this.pendingJob.status = 'cancelled';
    }
    await storage.setPendingJob(this.pendingJob);
    await storage.addRecord({ runId: this.pendingJob.runId, topic: this.pendingJob.topicObj.topic, status: this.pendingJob.status, decision });
    await this.updateRunFile(this.pendingJob, this.pendingJob.status, { decision, publishAt: this.pendingJob.publishAt || null });
    if (decision === 'cancel') {
      await storage.clearPendingJob();
      this.pendingJob = null;
    }
  }

  async prepareDailyVideo() {
    if (this.preparing) {
      log('ManagerAgent', 'Üretim zaten sürüyor; aynı ManagerAgent örneğinde yinelenen tetikleme birleştirildi.', 'WARN');
      return this.preparing;
    }
    const task = this.prepareDailyVideoExclusive();
    this.preparing = task;
    try { return await task; }
    finally { if (this.preparing === task) this.preparing = null; }
  }

  async prepareDailyVideoExclusive() {
    await this.restorePendingJob();
    if (this.pendingJob) {
      log('ManagerAgent', `Önceki üretim hâlâ kuyrukta (${this.pendingJob.runId}); yeni üretim başlatılmadı.`, 'WARN');
      return this.pendingJob;
    }
    this.telegram.resetDecision();
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        log('ManagerAgent', `Günlük üretim başladı (Deneme ${attempt}/${maxAttempts})`);
        const run = await this.runShort();
        if (!run.quality?.passed) {
          const reason = (run.quality?.errors || ['QualityAgent sonucu yok']).join(', ');
          log('ManagerAgent', `Nihai kalite kapısı geçmedi; render korunuyor, otomatik yeniden üretim/yayın yok: ${reason}`, 'WARN');
          await this.telegram.notify(`⚠️ Video hazırlandı ancak nihai kalite kapısından geçmedi; otomatik yayın durduruldu.\nÇalışma klasörü: ${run.workDir}\n${reason}`);
          return null;
        }
        this.pendingJob = {
          runId: run.runId,
          topicObj: run.topicObj,
          scriptObj: run.script,
          videoPath: run.video.videoPath,
          workDir: run.workDir,
          metadataPath: run.metadataPath,
          status: 'ready',
          decision: 'pending',
          previewSent: false,
          publishAt: nextPublishTime().toISOString(),
          quality: run.quality
        };
        await storage.setPendingJob(this.pendingJob);
        await storage.addRecord({ runId: run.runId, topic: run.topicObj.topic, category: run.topicObj.category, status: 'ready', videoPath: run.video.videoPath });
        log('ManagerAgent', `Video hazır ve diske kaydedildi. Önizleme yayın saatinden 5 dakika önce gönderilecek (${this.pendingJob.publishAt}).`);
        return this.pendingJob;
      } catch (error) {
        log('ManagerAgent', `Deneme ${attempt} hatası: ${error.message}`, 'ERROR');
        if (attempt === maxAttempts) await this.telegram.notify(`❌ Video üretimi ${maxAttempts} denemede başarısız oldu.\nSon hata: ${error.message}`);
      }
    }
    return null;
  }

  async sendToTelegramForApproval() {
    await this.restorePendingJob();
    if (!this.pendingJob || this.pendingJob.previewSent || this.isSendingPreview) return;
    this.isSendingPreview = true;
    const job = this.pendingJob;
    try {
      const publishAt = new Date(job.publishAt);
      const sent = await this.telegram.sendPreview(job.videoPath, job.scriptObj, publishAt);
      if (sent && this.pendingJob?.runId === job.runId) {
        this.pendingJob.previewSent = true;
        await storage.setPendingJob(this.pendingJob);
      }
    } finally {
      this.isSendingPreview = false;
    }
  }

  async tick(now = new Date()) {
    await this.restorePendingJob();
    if (!this.pendingJob) return;
    if (this.pendingJob.status === 'upload_uncertain') return;
    const publishAt = new Date(this.pendingJob.publishAt);
    if (!this.pendingJob.previewSent && now.getTime() >= publishAt.getTime() - FIVE_MINUTES) {
      await this.sendToTelegramForApproval();
    }
    if (now.getTime() >= publishAt.getTime() && this.pendingJob?.status === 'ready') {
      if (!this.pendingJob.previewSent) {
        if (!this.pendingJob.previewWarningSent) {
          await this.telegram.notify('⚠️ Önizleme Telegram\'a gönderilemedi; güvenlik için otomatik yayın bekletildi. /yayinla ile açıkça yayınlayabilir veya bot ayarlarını düzeltip tekrar deneyebilirsiniz.');
          this.pendingJob.previewWarningSent = true;
          await storage.setPendingJob(this.pendingJob);
        }
        return;
      }
      await this.publishPendingVideo();
    }
  }

  async publishPendingVideo({ immediate = false } = {}) {
    await this.restorePendingJob();
    if (!this.pendingJob || this.isPublishing) return;
    if (this.pendingJob.status === 'upload_uncertain') {
      await this.telegram.notify('⚠️ Önceki YouTube yüklemesinin sonucu belirsiz. Yinelenen yüklemeyi önlemek için otomatik yeniden deneme durduruldu; YouTube Studio ve video geçmişini kontrol edin.');
      return;
    }
    if (this.telegram.decision === 'cancel' || this.pendingJob.decision === 'cancel') {
      await storage.addRecord({ runId: this.pendingJob.runId, topic: this.pendingJob.topicObj.topic, status: 'cancelled' });
      await storage.clearPendingJob();
      this.pendingJob = null;
      return;
    }
    if (!immediate && Date.now() < new Date(this.pendingJob.publishAt).getTime()) return;
    this.isPublishing = true;
    this.pendingJob.status = 'uploading';
    this.pendingJob.uploadStartedAt = new Date().toISOString();
    await storage.setPendingJob(this.pendingJob);
    await storage.addRecord({ runId: this.pendingJob.runId, topic: this.pendingJob.topicObj.topic, status: 'uploading' });
    await this.updateRunFile(this.pendingJob, 'uploading', { uploadStartedAt: this.pendingJob.uploadStartedAt });
    try {
      const metadata = this.pendingJob.metadataPath
        ? JSON.parse(await fs.readFile(this.pendingJob.metadataPath, 'utf8'))
        : this.pendingJob.scriptObj;
      const { videoId, url } = await this.youtube.uploadVideo(this.pendingJob.videoPath, this.pendingJob.scriptObj, metadata);
      await storage.addRecord({ runId: this.pendingJob.runId, topic: this.pendingJob.topicObj.topic, title: metadata.title, videoId, url, status: 'published' });
      await this.updateRunFile(this.pendingJob, 'published', { videoId, url, privacyStatus: config.youtube.privacyStatus });
      await storage.clearPendingJob();
      await this.telegram.notify(`✅ Video YouTube'a yüklendi (${config.youtube.privacyStatus}).\n${url}`);
      this.pendingJob = null;
    } catch (error) {
      // Upload API'si ağ kesintisi sonrası tamamlanmış olabilir. Tekrar denemek otomatik çift yükleme yaratabilir.
      this.pendingJob.status = 'upload_uncertain';
      this.pendingJob.lastUploadError = error.message;
      await storage.setPendingJob(this.pendingJob);
      await storage.addRecord({ runId: this.pendingJob.runId, topic: this.pendingJob.topicObj.topic, status: 'upload_uncertain', error: error.message });
      await this.updateRunFile(this.pendingJob, 'upload_uncertain', { error: error.message });
      log('ManagerAgent', `YouTube yüklemesi sonucu belirsiz; otomatik tekrar kapatıldı: ${error.message}`, 'ERROR');
      await this.telegram.notify(`❌ YouTube yükleme sonucu belirsiz. Yinelenen yüklemeyi önlemek için otomatik tekrar durduruldu. YouTube Studio'yu kontrol edin.\n${error.message}`);
    } finally {
      this.isPublishing = false;
    }
  }
}
