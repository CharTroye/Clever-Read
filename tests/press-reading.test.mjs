import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  readingIndex, readingLookup, phraseAt, headword, vocabularyFor, vocabularyHits,
  encounters, groupedEntries, readingStats, readingHint, shortGloss, highlightedTerm, entryTerm
} from '../public/press-reading.mjs';

const path = new URL('../public/vendor/ecdict/reading.gz', import.meta.url);
const index = readingIndex(JSON.parse(gunzipSync(readFileSync(path))));
const row = (text, offset, docId = 'a', blockId = 'p') =>
  ({ docId, docTitle:docId, blockId, offset, text, notes:{ press:'' } });
const find = (text, word) => phraseAt(text, text.indexOf(word), index);

test('the shipped index groups inflections without overwriting the captured words', () => {
  assert.ok(index.lemma.size > 50000);
  for (const word of ['take','Took','taken','takes','taking']) assert.equal(headword(word, index), 'take');
  assert.equal(headword('WAS', index), 'be');
  assert.equal(headword('News', index), 'news');
  assert.equal(headword('Twitched', index), 'twitch');
  assert.equal(headword('unknown-term', index), 'unknown-term');
});

test('tap any word of a construction, prefer the longest and keep source offsets', async () => {
  const text = 'The staff made an exception for us.';
  for (const word of ['made','an','exception']) {
    const result = find(text, word);
    assert.equal(result.key, 'make an exception');
    assert.equal(text.slice(result.start,result.end), 'made an exception');
  }
  assert.equal(find('As a result of the move', 'result').key,'as a result of');
  assert.equal(find('They took into account the cost', 'into').key,'take into account');
  assert.equal(find('In the wake of the storm', 'wake').key,'in the wake of');
  assert.equal(find('A few turned  up late', 'up').key,'turn up');
  const entry = await readingLookup('turned up', index);
  assert.equal(entry.lemma, 'turn up');
  assert.match(entry.value, /出现/);
  assert.equal((await readingLookup('make an exception',readingIndex())).rows[0].meaning,'破例');
});

test('punctuation and token boundaries prevent spurious phrase matches', () => {
  assert.equal(find('She took a turn. Up next was Jill.', 'turn'),null);
  assert.equal(find('They turn, up on the hill', 'up'),null);
  assert.equal(find('Return up the path', 'Return'),null);
  assert.equal(find('One of them', 'One'),null);
  assert.equal(find('in the wake, of course', 'wake'),null);
});

test('vocabulary annotations handle inflections, overlap and saved custom expressions', () => {
  const vocab = vocabularyFor([row('turn',0),row('turn up',2),row('took',3),row('quiet morning',4)],index);
  const text = 'On a quiet morning, he turned up, taking turns. The undertaking continued.';
  const hits = vocabularyHits(text,index,vocab);
  assert.deepEqual(hits.map(h => text.slice(h.start,h.end)), ['quiet morning','turned up','taking','turns']);
  assert.equal(phraseAt(text, text.indexOf('morning'),index,vocab).key,'quiet morning');
  assert.deepEqual(vocabularyHits(text,index,vocabularyFor([],index)),[]);
});

test('encounters keep separate occurrences, including two within one sentence', () => {
  const rows = [row('bank',0),row('bank',10),row('banks',0,'b')];
  const prior = encounters(rows,'a',rows[0]);
  assert.deepEqual(prior,rows.slice(1));
  assert.equal(encounters(rows,'a',rows[2]).length,2);
  assert.equal(rows.length,3);
});

test('word groups retain each source, context groups follow document order', () => {
  const items = [row('took',12),row('Bank',5,'a','q'),row('taken',2,'b'),row('take',6)];
  const words = groupedEntries(items,'words',index);
  assert.deepEqual(words.map(g => g.title), ['bank','take']);
  assert.deepEqual(words[1].forms, ['took','taken']);
  assert.equal(words[1].rows.length,3);
  const contexts = groupedEntries(items,'contexts',index,[{id:'a',blocks:[{id:'q'},{id:'p'}]}]);
  assert.deepEqual(contexts[0].rows.map(r => r.text),['Bank','take','took']);
  assert.equal(contexts[1].rows[0].text,'taken');
  assert.equal(items[0].offset,12);
});

test('reading hints use the current note, then a local collocation, then the saved gloss', () => {
  const current = row('taken',0);
  current.dictionary = current.notes.press = 'v. 拿；接受；花费\nn. 看法';
  const vocab = vocabularyFor([current],index);
  function hint(text) {
    return readingHint(text, vocabularyHits(text,index,vocab)[0], current, index);
  }
  assert.equal(hint('taken the bus'),'乘坐');
  assert.equal(hint('takes a seat'),'坐下');
  assert.equal(hint('took into account'),'把……考虑在内');
  assert.equal(hint('take a book'),'拿');
  current.notes.press = '搭乘；乘坐';
  assert.equal(hint('taken the bus'),'搭乘');
  assert.equal(shortGloss('phr. 破例'),'破例');
});

test('partial PDF highlights recover one missing edge of a known word, including prior imports', () => {
  const context = 'He finished reading.';
  const term = highlightedTerm(context, 12, 18, index);
  assert.deepEqual(term, {text:'reading',offset:12});
  assert.deepEqual(highlightedTerm(context,13,19,index),term);
  assert.equal(highlightedTerm(context,12,17,index).text,'readi');
  const original = {...row('readin',12), contextOffset:12, context, page:1};
  assert.equal(entryTerm(original, index),'reading');
  assert.equal(entryTerm({...original, anchors:[]},index),'readin');
  assert.equal(vocabularyHits(context,index,vocabularyFor([original],index)).length,1);
  assert.equal(original.text,'readin');
  assert.equal(headword('walk-on parts',index),'walk-on part');
});

test('word coverage is based on unique lemmas and counts a saved phrase separately', () => {
  const vocab = vocabularyFor([row('took',0),row('takes',0),row('turn up',0)],index);
  const stats = readingStats([{text:'Take, took, taken. Turn up!'}, {text:'ignore this', unreadable:true}],index,vocab);
  assert.deepEqual(stats,{ total:5, distinct:3, matches:2, covered:1, average:3, count:2, long:0 });
  assert.equal(readingStats([{text:'测试 123'}],index,vocab).average,0);
  assert.equal(readingStats([{text:'reading '.repeat(25)}],index,vocab).long,1);
});
