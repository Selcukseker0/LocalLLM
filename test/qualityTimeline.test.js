import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getVisualSamplePoints, wordsIn } from '../src/agents/QualityAgent.js';

test('quality word matching handles Turkish Unicode letters and digits', () => {
  assert.deepEqual(wordsIn('Çığlık, ŞEHİR 2026!'), ['çığlık', 'şehir', '2026']);
});

test('visual samples target representative scenes on the timeline using word timings', () => {
  const scenes = [
    { narration: 'Birinci sahne.' },
    { narration: 'İkinci sahne burada.' },
    { narration: 'Son sahne.' }
  ];
  const timedWords = Array.from({ length: 8 }, (_, index) => ({
    text: `kelime${index}`,
    start: index * 2,
    end: index * 2 + 1
  }));
  const points = getVisualSamplePoints(scenes, 20, timedWords);
  assert.deepEqual(points.map((point) => point.sceneIndex), [0, 1, 2]);
  assert.ok(points[0].time < points[1].time && points[1].time < points[2].time);
  assert.ok(points.every((point) => point.time >= 0 && point.time < 20));
});

test('visual sample points remain available without word timing and are capped', () => {
  const scenes = Array.from({ length: 8 }, (_, index) => ({ narration: `Sahne numarası ${index}.` }));
  const points = getVisualSamplePoints(scenes, 40, null, 5);
  assert.equal(points.length, 5);
  assert.equal(points[0].sceneIndex, 0);
  assert.equal(points.at(-1).sceneIndex, 7);
});
