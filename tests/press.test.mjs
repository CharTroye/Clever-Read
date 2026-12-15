import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { definitionRows, compactRows, dictionaryLookup, pressContext, pressMessages,
  pressHistory, bookId, checkBookName, defaultBook } from '../public/press.mjs';
import { sameTarget } from '../public/reading-thread.mjs';
import { makeExtract } from '../public/spaces.mjs';

const lookup = key => {
  const data = readFileSync(new URL('../public/vendor/ecdict/' + key[0] + '.gz', import.meta.url));
  return JSON.parse(gunzipSync(data))[key];
};
const paragraph = text => ({id:'sample', blocks:[{id:'b',page:1,text}]});
const selected = (text, offset) => ({text,offset,blockId:'b',page:1});

test('compact dictionary groups verbs, preserves parenthetical senses and leaves full entries intact', () => {
  const rows = definitionRows('vi. 走, 前进\nvt. 前进；行使；推动\na. 轻的（重量少，易拿）, 淡的\nadv. 轻轻地');
  assert.deepEqual(compactRows(rows),[
    {pos:'v.',meaning:'走；前进；行使'},
    {pos:'adj.',meaning:'轻的（重量少，易拿）；淡的'},
    {pos:'adv.',meaning:'轻轻地'}
  ]);
  assert.match(rows[0].meaning,/推动/);
  assert.equal(compactRows(definitionRows('n. 名词\nadv. 副词\nv. 动词\nadj. 形容词\nprep. 介词')).length,4);
});
test('local inflections, irregular verbs, phrases and missing entries', async () => {
  const twitch = await dictionaryLookup('Twitched',lookup);
  assert.equal(twitch.lemma,'twitch');
  assert.equal(twitch.rows.length,2);
  assert.equal(twitch.value,'v. 抽动；轻拉\nn. 一阵抽动');
  assert.ok(twitch.full.length);
  assert.equal((await dictionaryLookup('taken',lookup)).lemma,'take');
  assert.ok((await dictionaryLookup('as long as',lookup)).value.includes('只要'));
  assert.equal(await dictionaryLookup('xxzzmissingquux',lookup),null);
  assert.equal(await dictionaryLookup('123',lookup),null);
});
test('common cases send only the selected sentence with the correct occurrence marked', () => {
  const text = 'PRIVATE. The bank financed a new hotel near the river bank last spring. PRIVATE.';
  const doc=paragraph(text), word=selected('bank',text.lastIndexOf('bank'));
  const excerpt=pressContext(doc,word);
  assert.equal(excerpt.count,1);
  const messages=pressMessages({brief:true, documentTitle:'PRIVATE',selected:word,contexts:[excerpt]},[{role:'assistant',content:'PRIVATE'}]);
  assert.equal(messages.length,2);
  assert.doesNotMatch(JSON.stringify(messages),/PRIVATE/);
  assert.match(messages[1].content,/river ⟦bank⟧/);
  assert.equal(sameTarget(word,selected('bank',text.indexOf('bank'))),false);
  const item=makeExtract(doc,word,'press');
  assert.equal(item.contextOffset,item.context.lastIndexOf('bank'));
});
test('short, ambiguous sentences get nearby evidence and optional extra context', () => {
  const doc=paragraph('A stranger came in. He set down a box. It was light. The lid moved. A mouse emerged. This stays out.');
  const word=selected('light');
  const auto=pressContext(doc,word), wide=pressContext(doc,word,true);
  assert.equal(auto.count,3);
  assert.equal(wide.count,5);
  assert.equal(auto.text,'He set down a box. It was light. The lid moved.');
  assert.equal(auto.text.slice(auto.focus,auto.focus+5),'light');
  assert.doesNotMatch(wide.text,/stays out/);
});
test('long contexts center on the word and refuse invalid offsets or oversized passages', () => {
  const doc=paragraph('start '.repeat(300)+'needle'+' end'.repeat(300));
  const target=selected('needle');
  for (const wide of [false,true]) {
    const context=pressContext(doc,target,wide);
    assert.equal(context.text.length,wide?1200:600);
    assert.equal(context.text.slice(context.focus,context.focus+6),'needle');
    assert.throws(()=>pressMessages({contexts:[{...context,focus:0}],selected:target},[]));
    assert.throws(()=>pressMessages({contexts:[{...context,text:context.text+'!'}],selected:target},[]));
  }
});
test('follow-up carries only two completed turns and never includes dictionary results', () => {
  const turns=['a','b','c'].map(q=>({question:q.repeat(130),result:{mode:'model',summary:q.repeat(900)}}));
  turns.push({result:{mode:'local',summary:'local'}},{status:'stopped',result:{mode:'model'}});
  const history=pressHistory(turns);
  assert.equal(history.length,4);
  assert.equal(history[0].content,'b'.repeat(100));
  assert.equal(history[3].content.length,200);
});
test('previous entries fall into the inbox and duplicate names are rejected', () => {
  assert.equal(bookId({}),defaultBook.id);
  const books=[defaultBook,{id:'2',name:'Music'}];
  assert.equal(checkBookName(books,'  小说  '),'小说');
  assert.throws(()=>checkBookName(books,' ｍｕｓｉｃ '));
  assert.throws(()=>checkBookName(books,' '));
  assert.equal(checkBookName(books,'Music','2'),'Music');
});
