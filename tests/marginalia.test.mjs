import test from 'node:test';
import assert from 'node:assert/strict';
import { recordTitle, searchTextBlocks } from '../public/core.mjs';

test('older search records with the same result title retain different query titles', () => {
  const result = { title: '原文检索', localKind: 'search' };
  assert.deepEqual(['query', 'softmax'].map(question => recordTitle({ question, result })), ['query', 'softmax']);
  assert.equal(recordTitle({ result: { title: 'Attention · 注意力机制' } }), 'Attention · 注意力机制');
});

test('local search keeps the matching text and its source even when the excerpt list is capped', () => {
  const text = '无'.repeat(900) + 'Softmax helps.';
  const blocks = [{ id: 'a', text, page: 3 }, { id: 'b', text }, { id: 'c', text, unreadable: true }];
  const { contexts, totalMatches } = searchTextBlocks(blocks, 'softmax', 1);
  assert.equal(totalMatches, 2);
  assert.equal(contexts[0].id, 'a');
  assert.equal(contexts[0].page, 3);
  assert.match(contexts[0].text, /Softmax/);
  assert.equal(contexts.length, 1);
  assert.deepEqual(searchTextBlocks(blocks, '  '), { contexts: [], totalMatches: 0 });
});
