import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.paths.logFile), { recursive: true });

export function redactSensitive(value) {
  return String(value ?? '')
    .replace(/(\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|authorization)\b[\"']?\s*[:=]\s*["']?)([^\s,;"']+)/gi, '$1[REDACTED]')
    .replace(/(\bBearer\s+)[A-Za-z0-9._~+\/-]+=*/gi, '$1[REDACTED]')
    .replace(/([?&](?:key|token|access_token|api_key)=)[^&#\s]+/gi, '$1[REDACTED]')
    .replace(/\bbot\d{5,}:[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_TELEGRAM_TOKEN]')
    .replace(/\b(?:AIza[0-9A-Za-z_-]{20,}|sk-(?:proj-)?[A-Za-z0-9_-]{16,}|gsk_[A-Za-z0-9_-]{16,})\b/g, '[REDACTED_API_KEY]');
}

export function log(agent, message, level = 'INFO') {
  const line = `[${new Date().toISOString()}] [${level}] [${agent}] ${redactSensitive(message)}`;
  console.log(line);
  fs.appendFileSync(config.paths.logFile, line + '\n', 'utf8');
}
