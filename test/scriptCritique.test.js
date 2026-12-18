import { test } from 'node:test';
import assert from 'node:assert/strict';

import { classifyCritiqueResult, parseCritiqueScore } from '../src/agents/ScriptAgent.js';

test('critique parser does not turn null or malformed model scores into zero', () => {
  assert.equal(parseCritiqueScore(null), null);
  assert.equal(parseCritiqueScore(''), null);
  assert.equal(parseCritiqueScore('NaN'), null);
  assert.equal(parseCritiqueScore(11), null);
  assert.equal(parseCritiqueScore(false), null);
  assert.equal(parseCritiqueScore(0), 0, 'an explicit valid zero is still a real score');
});

test('critique null/API failure is unavailable, not an invented low score', () => {
  assert.deepEqual(classifyCritiqueResult(null), {
    status: 'unavailable',
    action: 'continue',
    score: null,
    warning: 'Editör değerlendirmesi alınamadı.'
  });
});

test('critique failure can explicitly block without pretending it was a score', () => {
  const result = classifyCritiqueResult(null, { failurePolicy: 'block' });
  assert.equal(result.status, 'unavailable');
  assert.equal(result.score, null);
  assert.equal(result.action, 'block');
});

test('malformed and out-of-range critique scores are unavailable', () => {
  for (const critique of [{ score: null }, { score: '' }, { score: 'not-a-score' }, { score: 11 }, { score: -1 }]) {
    assert.equal(classifyCritiqueResult(critique).status, 'unavailable');
  }
});

test('valid critique scores distinguish rewrite from pass', () => {
  assert.deepEqual(classifyCritiqueResult({ score: 6 }), {
    status: 'rejected', action: 'rewrite', score: 6
  });
  assert.deepEqual(classifyCritiqueResult({ score: 7 }), {
    status: 'passed', action: 'continue', score: 7
  });
});

test('disabled critique is reported distinctly', () => {
  assert.deepEqual(classifyCritiqueResult(null, { enabled: false }), {
    status: 'disabled', action: 'continue', score: null
  });
});
