import './utils/envBootstrap.js';
import cron from 'node-cron';
import { config } from './config.js';
import { log } from './logger.js';
import { ManagerAgent } from './agents/ManagerAgent.js';

process.on('unhandledRejection', (err) => log('System', `Yakalanmayan hata: ${err?.message || err}`, 'ERROR'));
const manager = new ManagerAgent();
manager.startBot();

if (process.argv.includes('--run-now')) {
  log('System', 'Manuel üretim modu başladı...');
  const job = await manager.prepareDailyVideo();
  if (job) {
    await manager.sendToTelegramForApproval();
    log('System', `Telegram önizlemesi gönderildi. Planlanan yayın: ${job.publishAt}. /yayinla komutuyla hemen yükleyebilirsiniz.`);
  }
} else {
  cron.schedule(config.prepareCron, async () => {
    try { await manager.prepareDailyVideo(); }
    catch (error) { log('System', `Zamanlanmış üretim hatası: ${error.message}`, 'ERROR'); }
  });
  // Her dakika bakılır; üretim gecikirse hazır olunca kuyruğa eklenir, yayın saati kaçırılmaz.
  cron.schedule('* * * * *', async () => {
    try { await manager.tick(); }
    catch (error) { log('System', `Zamanlanmış kuyruk hatası: ${error.message}`, 'ERROR'); }
  });
  log('System', `Otomasyon aktif. Hazırlık: ${config.prepareCron}; yayın: ${String(config.publishHour).padStart(2, '0')}:${String(config.publishMinute).padStart(2, '0')} (önizleme 5 dakika önce).`);
}
