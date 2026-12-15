import test from 'node:test';
import assert from 'node:assert/strict';
import { spaces, spaceId, partitionLibrary, moveBetweenShelves, makeExtract, extractKey, extractMarkdown } from '../public/spaces.mjs';
import { readingStyles, appearancePreferences } from '../public/appearance.mjs';

const doc = { id: 'book', title: '心理学', type: 'pdf', blocks: [
  { id: 'intro', page: 1, section: '第一章', text: 'Attention is selective.' },
  { id: 'concept', page: 2, section: '第二章', text: 'We test memory. We use memory to recall information.' }
] };

test('existing libraries and orphaned notes retain their original data in the default space', () => {
  assert.deepEqual(Object.values(spaces).map(s => s.name), ['文献阅读', '教科书学习', '外刊精读']);
  for (const unknown of ['__proto__', 'constructor', undefined, [], 'unknown']) assert.equal(spaceId(unknown), 'research');
  const { shelves } = partitionLibrary([doc], [{ docId: 'book' }, { docId: 'old' }], [], [{ id: 'old', space: 'missing' }]);
  assert.equal(shelves.research.documents[0], doc);
  assert.equal(shelves.research.records.length, 2);
  assert.deepEqual(shelves.study, { documents: [], records: [], extracts: [] });
  assert.deepEqual(shelves.press, shelves.study);
});

test('membership moves the document, reading state and only its own notes in both directions', () => {
  const book = { ...doc, readingState: { progress: .45, draft: '问题' } };
  const other = { ...doc, id: 'other' };
  const library = partitionLibrary([book, other], [{ docId: 'book', starred: true }, { docId: 'other' }], [
    { docId: 'book', notes: { research: '笔记' } }, { docId: 'deleted' }
  ], [{ id: 'book', space: 'study' }, { id: 'deleted', space: 'press' }]);
  const { study, research, press } = library.shelves;
  const rows = study.documents;
  for (const target of ['__proto__', 'none', 'study']) moveBetweenShelves(library, 'book', target);
  moveBetweenShelves(library, 'deleted', 'study');
  assert.equal(rows.length, 1);
  assert.equal(press.extracts.length, 1);
  moveBetweenShelves(library, 'book', 'press');
  assert.equal(rows.length, 0);
  assert.equal(press.documents[0], book);
  assert.equal(press.records[0].starred, true);
  assert.equal(library.index.get('book'), 'press');
  assert.deepEqual(research.records, [{ docId: 'other' }]);
  moveBetweenShelves(library, 'book', 'study');
  assert.equal(rows[0].readingState.draft, '问题');
  assert.equal(study.extracts[0].notes.research, '笔记');
  assert.deepEqual(press.extracts, [{ docId: 'deleted' }]);
});

test('highlight import deduplicates the same range while preserving repeated words in different sentences', () => {
  const selected = { blockId: 'concept', text: 'memory' };
  const first = makeExtract(doc, selected, 'press', '记忆');
  const second = makeExtract(doc, { ...selected, offset: doc.blocks[1].text.lastIndexOf('memory') }, 'press');
  assert.equal(first.context, 'We test memory.');
  assert.equal(second.context, 'We use memory to recall information.');
  assert.equal(second.location, '第二章 · 第 2 页');
  assert.notEqual(extractKey(first), extractKey(second));
  assert.equal(extractKey(first), extractKey(makeExtract(doc, { ...selected, text: ' memory ', offset: 8 }, 'press')));
  assert.equal(makeExtract(doc, { ...selected, includeImage: true, hasText: false }, 'press'), null);
  assert.equal(makeExtract(doc, { text: ' ' }, 'research'), null);
});

test('textbooks stay reading-only without collection navigation or card actions', () => {
  assert.equal(spaces.study.desk, undefined);
  assert.equal(spaces.study.add, undefined);
  assert.equal(makeExtract(doc, { blockId: 'intro', text: 'Attention' }, 'study'), null);
  assert.equal(extractMarkdown([], 'study'), '');
});

test('evidence retains chapter, paragraph and slide references', () => {
  const selected = { blockId: 'intro', text: 'Attention', chapter: '概论' };
  const card = makeExtract(doc, selected, 'research');
  assert.equal(card.location, '概论 · 第 1 页');
  assert.match(makeExtract({ ...doc, type: 'pptx' }, selected, 'research').location, /第 1 张/);
  const text = { ...doc, type: 'txt', blocks: [{ ...doc.blocks[0], page: null, section: '正文' }] };
  assert.equal(makeExtract(text, { ...selected, chapter: '' }, 'research').location, '第 1 段');
});

test('Markdown includes source and prior annotations after a move', () => {
  const item = makeExtract(doc, { blockId: 'intro', text: 'Attention' }, 'research', '论据');
  item.notes.press = '注意力';
  const md = extractMarkdown([item], 'press');
  assert.match(md, /外刊精读 · 我的词库/);
  assert.match(md, /心理学 · 第一章 · 第 1 页/);
  assert.match(md, /> Attention/);
  assert.match(md, /研究笔记.*论据/);
  assert.match(md, /语境释义.*注意力/);
  assert.doesNotMatch(md, /第二章/);
});

test('all registered styles can use both backgrounds and retain the previous green preference', () => {
  assert.equal(readingStyles.swiss.name, '墨绿渐变');
  for (const style of Object.keys(readingStyles)) for (const theme of ['gray', 'graphite']) {
    assert.deepEqual(appearancePreferences({ style, theme }), { style, theme, motion: true });
  }
});
