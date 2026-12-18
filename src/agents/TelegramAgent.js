import fs from 'node:fs/promises';
import { config } from '../config.js';
import { log } from '../logger.js';

export class TelegramBotApi {
  constructor(token, fetchImpl = fetch) {
    this.baseUrl = `https://api.telegram.org/bot${token}`;
    this.fetchImpl = fetchImpl;
    this.offset = 0;
    this.polling = false;
  }

  async call(method, { query = null, form = null, timeout = 35000 } = {}) {
    const url = new URL(`${this.baseUrl}/${method}`);
    if (query) for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await this.fetchImpl(url, { method: form ? 'POST' : 'GET', body: form, signal: controller.signal });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(`Telegram ${method} HTTP ${response.status}: ${result.description || 'API error'}`);
      return result.result;
    } catch (error) {
      throw new Error(String(error?.message || error).replaceAll(this.baseUrl, '<Telegram API>'));
    } finally { clearTimeout(timer); }
  }

  async sendMessage(chatId, text) {
    return this.call('sendMessage', { query: { chat_id: chatId, text } });
  }

  async sendVideo(chatId, videoPath, { caption } = {}) {
    const data = await fs.readFile(videoPath);
    const form = new FormData();
    form.set('chat_id', String(chatId));
    if (caption) form.set('caption', caption);
    form.set('video', new Blob([data]), videoPath.split(/[\\/]/).at(-1) || 'video.mp4');
    return this.call('sendVideo', { form, timeout: 120000 });
  }

  async poll(onUpdate) {
    if (this.polling) return;
    this.polling = true;
    let initialized = false;
    while (this.polling) {
      try {
        if (!initialized) {
          // Never replay commands queued while the bot was offline against a newer pending video.
          const latest = await this.call('getUpdates', { query: { offset: -1, limit: 1, timeout: 0, allowed_updates: JSON.stringify(['message']) }, timeout: 5000 });
          this.offset = (latest || []).reduce((max, update) => Math.max(max, Number(update.update_id) + 1), this.offset);
          initialized = true;
          continue;
        }
        const updates = await this.call('getUpdates', { query: { offset: this.offset, timeout: 25, allowed_updates: JSON.stringify(['message']) }, timeout: 35000 });
        for (const update of updates || []) {
          this.offset = Math.max(this.offset, Number(update.update_id) + 1);
          await onUpdate(update);
        }
      } catch (error) {
        if (!this.polling) break;
        log('TelegramAgent', `Polling hatası: ${error.message}; tekrar denenecek.`, 'WARN');
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
  }

  stop() { this.polling = false; }
}

export class TelegramAgent {
  constructor() {
    this.bot = null;
    this.decision = 'pending';
  }

  init(onImmediatePublish, onDecision = null) {
    if (!config.telegramBotToken || !config.telegramChatId) {
      log('TelegramAgent', 'Telegram ayarları eksik, bot pasif.', 'WARN');
      return;
    }
    this.bot = new TelegramBotApi(config.telegramBotToken);
    void this.bot.poll(async (update) => {
      const message = update?.message;
      if (!message?.text || String(message.chat?.id) !== String(config.telegramChatId)) return;
      const command = message.text.trim().split(/\s+/)[0].split('@')[0];
      if (command === '/yayinla') {
        this.decision = 'publish';
        await this.bot.sendMessage(message.chat.id, 'Onay alındı! Video hemen YouTube\'a yükleniyor...');
        if (onImmediatePublish) await onImmediatePublish();
      } else if (command === '/iptal') {
        this.decision = 'cancel';
        await this.bot.sendMessage(message.chat.id, 'Bekleyen video yayını İPTAL edildi.');
        if (onDecision) await onDecision('cancel');
      } else if (command === '/ertele') {
        this.decision = 'postpone';
        await this.bot.sendMessage(message.chat.id, 'Yayın sonraki planlı zaman aralığına ERTELENDİ.');
        if (onDecision) await onDecision('postpone');
      }
    });
    log('TelegramAgent', 'Telegram Bot API uzun sorgulama (polling) aktif.');
  }

  resetDecision() { this.decision = 'pending'; }

  async sendPreview(videoPath, script, publishAt = null) {
    if (!this.bot) return false;
    const publishTime = publishAt instanceof Date ? publishAt : new Date(publishAt || Date.now());
    const timeText = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: process.env.TZ || undefined }).format(publishTime);
    const caption = `🎬 Shorts önizlemesi hazır!\n\nBaşlık: ${script.title}\n\nPlanlanan yayın: ${timeText}\nKomutlar:\n/yayinla - Şimdi yükle\n/iptal - İptal et\n/ertele - Ertele`;
    try {
      await this.bot.sendVideo(config.telegramChatId, videoPath, { caption });
      log('TelegramAgent', 'Önizleme Telegram\'a gönderildi.');
      return true;
    } catch (error) {
      log('TelegramAgent', `Önizleme gönderilemedi: ${error.message}`, 'ERROR');
      return false;
    }
  }

  async notify(text) {
    if (!this.bot) return;
    try { await this.bot.sendMessage(config.telegramChatId, text); }
    catch (error) { log('TelegramAgent', `Mesaj gönderilemedi: ${error.message}`, 'ERROR'); }
  }
}
