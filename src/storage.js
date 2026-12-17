import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';

const emptyDb = () => ({ usedTopics: [], usedCategories: [], videos: [], runs: [] });

async function atomicWrite(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(temp, filePath);
}

export function createStorage({
  historyFile = config.paths.historyFile,
  pendingFile = path.join(config.paths.dataDir, 'pending_job.json')
} = {}) {
  async function readDb() {
    try {
      const db = JSON.parse(await fs.readFile(historyFile, 'utf8'));
      db.usedTopics = Array.isArray(db.usedTopics) ? db.usedTopics : [];
      db.usedCategories = Array.isArray(db.usedCategories) ? db.usedCategories : [];
      db.videos = Array.isArray(db.videos) ? db.videos : [];
      db.runs = Array.isArray(db.runs) ? db.runs : [];
      return db;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return emptyDb();
    }
  }

  async function writeDb(db) { await atomicWrite(historyFile, db); }

  return {
    async getUsedTopics() {
      const db = await readDb();
      const activeOrPublished = db.videos.filter((item) => !['failed', 'cancelled', 'canceled', 'postpone'].includes(item.status)).map((item) => item.topic).filter(Boolean);
      return [...new Set([...db.usedTopics, ...activeOrPublished])];
    },
    async reserveTopic(topic, category = '', { runId = null, status = 'selected' } = {}) {
      if (!topic) return;
      const db = await readDb();
      // Selection is tracked as a lifecycle record; only published topics enter permanent usedTopics.
      if (category) {
        db.usedCategories = db.usedCategories.filter((item) => item !== category);
        db.usedCategories.push(category);
      }
      const previous = db.videos.findIndex((item) => item.runId && item.runId === runId);
      const record = { ...(previous >= 0 ? db.videos[previous] : {}), runId, topic: topic.trim(), category, status, updatedAt: new Date().toISOString() };
      if (previous >= 0) db.videos[previous] = record;
      else db.videos.push(record);
      await writeDb(db);
    },
    async getRecentCategories(limit = 5) { return (await readDb()).usedCategories.slice(-limit); },
    async updateRun(run) {
      if (!run?.runId) throw new Error('runId zorunludur');
      const db = await readDb();
      const index = db.runs.findIndex((item) => item.runId === run.runId);
      const value = { ...(index >= 0 ? db.runs[index] : {}), ...run, updatedAt: new Date().toISOString() };
      if (index >= 0) db.runs[index] = value;
      else db.runs.push(value);
      await writeDb(db);
      return value;
    },
    async addRecord(record) {
      const db = await readDb();
      const index = record.runId ? db.videos.findIndex((item) => item.runId === record.runId) : -1;
      const value = { ...(index >= 0 ? db.videos[index] : {}), ...record, updatedAt: new Date().toISOString() };
      if (record.status === 'published' && record.topic) {
        const normalized = record.topic.trim().toLocaleLowerCase('tr');
        if (!db.usedTopics.some((item) => String(item).trim().toLocaleLowerCase('tr') === normalized)) db.usedTopics.push(record.topic.trim());
      }
      if (index >= 0) db.videos[index] = value;
      else db.videos.push({ ...value, createdAt: new Date().toISOString() });
      await writeDb(db);
      return value;
    },
    async setPendingJob(job) {
      if (!job) { await this.clearPendingJob(); return; }
      await atomicWrite(pendingFile, { ...job, savedAt: new Date().toISOString() });
    },
    async getPendingJob() {
      try { return JSON.parse(await fs.readFile(pendingFile, 'utf8')); }
      catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    },
    async clearPendingJob() { await fs.rm(pendingFile, { force: true }); },
    async getRuns() { return (await readDb()).runs; }
  };
}

export const storage = createStorage();
