import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validateSubtitleContent, validateWordTimings } from '../src/agents/VoiceAgent.js';

test('subtitle validation rejects empty, malformed, and textless cues', () => {
  assert.equal(validateSubtitleContent(''), false);
  assert.equal(validateSubtitleContent('1\n00:00:01.000 --> 00:00:02.000\nMerhaba'), false);
  assert.equal(validateSubtitleContent('1\n00:00:01,000 --> 00:00:02,000\n'), false);
  assert.equal(validateSubtitleContent('1\n00:00:01,000 --> 00:00:02,000\nMerhaba dünya.'), true);
});

test('word timing validation rejects empty, invalid, and overlapping boundaries', () => {
  assert.equal(validateWordTimings([]), false);
  assert.equal(validateWordTimings([{ text: 'Merhaba', start: 1, end: 0.5 }]), false);
  assert.equal(validateWordTimings([
    { text: 'Merhaba', start: 0, end: 1 },
    { text: 'dünya', start: 0.8, end: 1.2 }
  ]), false);
  assert.equal(validateWordTimings([
    { text: 'Merhaba', start: 0, end: 0.5 },
    { text: 'dünya', start: 0.5, end: 1 }
  ]), true);
});
