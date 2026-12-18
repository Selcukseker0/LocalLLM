import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findResearchableTopic } from '../src/pipeline/shortPipeline.js';
import { config } from '../src/config.js';

const researched = (topic, facts, sources = [{ title: `${topic} source`, url: 'https://example.test/source' }]) => ({
  topic, summary: '', title: '', source: '', facts, factRecords: [], sources
});

test('automatic topic selection retries candidates until it finds enough sourced facts', async () => {
  const candidates = [
    { topic: 'Belirsiz buz mağarası konusu', category: 'bilim', contentMode: 'factual_explainer', researchRequired: true },
    { topic: 'Kaynaklarla doğrulanabilir konu', category: 'bilim', contentMode: 'factual_explainer', researchRequired: true }
  ];
  const excludedSeen = [];
  const trend = {
    async pickDailyTopic({ excludeTopics }) {
      excludedSeen.push([...excludeTopics]);
      return candidates.shift() || null;
    }
  };
  const researchAgent = {
    async research(topic) {
      if (topic.startsWith('Belirsiz')) return researched(topic, [], []);
      return researched(topic, ['Olgu bir.', 'Olgu iki.', 'Olgu üç.']);
    }
  };

  const result = await findResearchableTopic({ trend, researchAgent, maxAttempts: 3 });
  assert.equal(result.topicObj.topic, 'Kaynaklarla doğrulanabilir konu');
  assert.equal(result.researchReady, true);
  assert.equal(result.attempts.length, 2);
  assert.equal(result.attempts[0].status, 'rejected_no_verified_research');
  assert.equal(result.attempts[1].status, 'accepted');
  assert.deepEqual(excludedSeen, [[], ['Belirsiz buz mağarası konusu']]);
});

test('automatic selection reports failure instead of inventing unsupported research', async () => {
  let index = 0;
  const trend = {
    async pickDailyTopic() {
      index += 1;
      return { topic: `Kaynağı bulunamayan konu ${index}`, category: 'bilim', contentMode: 'factual_explainer', researchRequired: true };
    }
  };
  const researchAgent = { async research(topic) { return researched(topic, [], []); } };
  const result = await findResearchableTopic({ trend, researchAgent, maxAttempts: 2 });
  assert.equal(result.researchReady, false);
  assert.equal(result.attempts.length, 2);
  assert.equal(result.attempts.at(-1).status, 'rejected_no_verified_research');
  assert.equal(result.topicObj.topic, 'Kaynağı bulunamayan konu 2');
});

test('default automatic research preflight uses the configured bounded attempt count', async () => {
  let selections = 0;
  const result = await findResearchableTopic({
    trend: {
      async pickDailyTopic() {
        selections += 1;
        return { topic: `Kaynağı yetersiz otomatik konu ${selections}`, category: 'bilim', contentMode: 'factual_explainer', researchRequired: true };
      }
    },
    researchAgent: { async research() { return researched('', [], []); } }
  });
  assert.equal(selections, config.autoTopicResearchAttempts);
  assert.equal(result.attempts.length, config.autoTopicResearchAttempts);
  assert.equal(result.researchReady, false);
});

test('automatically selected fiction bypasses factual research and returns immediately', async () => {
  const topicObj = { topic: 'Kedi belediye başkanı olursa', category: 'eğlence', contentMode: 'comedy_sketch', researchRequired: false };
  let researchCalls = 0;
  const result = await findResearchableTopic({
    trend: { async pickDailyTopic() { return topicObj; } },
    researchAgent: { async research() { researchCalls += 1; return researched('', []); } }
  });
  assert.equal(result.topicObj.topic, topicObj.topic);
  assert.equal(result.researchReady, true);
  assert.equal(researchCalls, 0);
});
