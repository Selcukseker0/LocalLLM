import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeContentPlan } from '../src/utils/contentMode.js';
import { validateScript } from '../src/agents/ScriptAgent.js';

 test('tone and content mode are separate; comedy does not research', () => {
  const plan = normalizeContentPlan({ category: 'bilim', contentMode: 'comedy_sketch', tone: 'funny', researchRequired: true });
  assert.equal(plan.tone, 'funny');
  assert.equal(plan.researchRequired, false);
  assert.equal(plan.isFiction, true);
});

test('real event stories require research while funny is only a tone', () => {
  const plan = normalizeContentPlan({ contentMode: 'story', tone: 'comedic', researchRequired: false });
  assert.equal(plan.researchRequired, true);
  assert.equal(plan.isFiction, false);
});

test('unknown values normalize safely', () => {
  const plan = normalizeContentPlan({ contentMode: 'nope', tone: 'nope' });
  assert.equal(plan.contentMode, 'factual_explainer');
  assert.equal(plan.tone, 'curious');
  assert.equal(plan.researchRequired, true);
});

test('fictional sketches can be validated without factual source records or a 30-second word target', () => {
  const scenes = [
    { narration: 'Kedi müdür dosyaları imzalarken dev bir mama kabı masada sallanıyordu.', visualObjects: ['kedi', 'dosya'] },
    { narration: 'Fare muhasebeci, maaşını peynirle istedi ve hesap makinesini kemirdi.', visualObjects: ['fare', 'peynir'] },
    { narration: 'Toplantı bitince kedi herkese kutu içinde terfi belgesi verdi.', visualObjects: ['kedi', 'kutu'] }
  ];
  const result = validateScript(scenes, { contentMode: 'comedy_sketch', facts: [] });
  assert.equal(result.ok, true, result.problems.join('; '));
});
