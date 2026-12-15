import test from 'node:test';
import assert from 'node:assert/strict';
import { articleParts, graphicRegions, resolvePdfSelection } from '../public/pdf-flow.mjs';
import { locateMarkup, pageMarkup } from '../public/pdf-markup.mjs';
import { articleBlocks, pdfPageText } from '../public/documents.mjs';

const view = { width: 500, height: 600, scale: 1, userUnit: 1, convertToViewportPoint: (x, y) => [x, 600 - y] };
const run = (str, x, y, width, em = 12) => ({
  str, width, height: em, dir: 'ltr', transform: [em, 0, 0, em, x, y]
});

test('a cropped illustration keeps its labels and its two caption columns read in order', () => {
  const items = [run('Bank erosion', 20, 565, 165, 24), run('A', 50, 400, 7),
    run('Outer bank', 20, 250, 76, 16), run('Inner bank', 280, 250, 76, 16),
    run('Water scours the bank.', 20, 232, 145), run('Sand settles here.', 280, 232, 120)];
  const parts = articleParts(items, [{ box: [20, 70, 480, 310] }], view, pdfPageText);
  assert.deepEqual(parts.map(p => p.text || p.labels), ['Bank erosion', 'A', 'Outer bank', 'Water scours the bank.', 'Inner bank', 'Sand settles here.']);
  assert.deepEqual(parts[1].box, [20, 70, 480, 310]);
});

test('scans, partial overlaps and formula exponents retain the original geometry', () => {
  const shape = [{ box: [30, 30, 400, 260] }];
  assert.equal(articleParts([], shape, view, pdfPageText), null);
  assert.equal(articleParts([run('Caption', 12, 530, 66)], shape, view, pdfPageText), null);
  assert.equal(articleParts([run('E = mc', 30, 450, 43), run('2', 75, 458, 6, 8)], [], view, pdfPageText), null);
});

test('legacy quotes keep their text and resolve against the new native paragraph on the same page', () => {
  const doc = { type: 'pdf', blocks: [{ id: 'a', page: 2, text: 'Figure 1' }, { id: 'b', page: 2, text: 'Sand settles here.' }] };
  const saved = { blockId: 'pdf-2-1', text: 'Sand settles', page: 2 };
  assert.deepEqual(resolvePdfSelection(doc, saved), { ...saved, blockId: 'b' });
});

const analyze = (items, shapes = []) => articleParts(items, shapes, view, pdfPageText);

test('a print title and closely spaced byline above a photo reflow without the browser bands', () => {
  const print = [
    run('A newspaper article', 12, 583, 185, 7), run('2026/12/9 10:02', 400, 583, 72, 7),
    run('https://example.org/reading', 12, 28, 136, 7), run('第 1/10 ⻚', 425, 28, 48, 7)
  ];
  const content = [
    run('A newspaper', 30, 538, 156, 24), run('article', 30, 509, 69, 24),
    run('The author', 30, 487, 61), run('The first paragraph of the article.', 30, 204, 290)
  ];
  const parts = analyze([...print, ...content], [{ box: [42, 130, 420, 374] }]);
  assert.deepEqual(parts.filter(p => p.kind !== 'print').map(p => p.kind), ['title', 'byline', 'figure', 'body']);
  assert.deepEqual(articleBlocks({ parts }, 1).map(b => b.text), ['A newspaper article', 'The author', 'The first paragraph of the article.']);
  assert.equal(analyze([...content, print[2]]).at(-1).text, print[2].str);
});

test('only thin painted strips inside matching links are treated as wrapped underlines', () => {
  const OPS = { constructPath: 1, fill: 2 };
  const Util = { axialAlignedBoundingBox: (input, matrix, box) => input.forEach((n, i) => box[i] = n) };
  const { links } = pageMarkup([{ subtype: 'Link', rect: [30, 450, 450, 492] }], view);
  const argsArray = [[420, 124, 450, 125.2], [30, 147, 85, 148.2], [30, 181, 85, 182], [30, 121, 66, 142]]
    .map(box => [OPS.fill, [[0]], box]);
  const regions = graphicRegions({ fnArray: [1,1,1,1], argsArray }, { OPS, Util }, view, links);
  assert.deepEqual(regions.map(s => s.box), [[30, 181, 85, 182], [30, 121, 66, 142]]);
});

test('PDF highlight and underline follow proportional glyphs and remain separate from user marks', () => {
  const items = [run('Wiii', 25, 490, 24), run('after', 53, 490, 40)];
  const { marks } = pageMarkup([
    { subtype:'Highlight', color:new Uint8Array([255,245,110]), quadPoints:new Float32Array([39,501,49,501,39,487,49,487]) },
    { subtype:'Popup' }, { subtype:'Underline', rect:[25,487,93,501] }
  ], view);
  const ops = { fnArray:[42], argsArray:[[[...'Wiiiafter'].map(unicode => ({ unicode, width: unicode === 'W' ? 1000 : 200 }))]] };
  const mapping = locateMarkup(items, marks, ops, { showText:42 }, view);
  const parts = articleParts(items, [], view, pdfPageText, mapping);
  const [block] = articleBlocks({ parts }, 1);
  assert.deepEqual(block.markup.map(m => [m.kind, block.text.slice(m.start, m.end)]), [['highlight','iii'], ['underline','Wiii after']]);
  assert.equal(block.markup[0].color, '#fff56e');
  assert.equal(pageMarkup([{ subtype:'Ink' }], view), null);
  assert.equal(locateMarkup(items, [{ box:[0,5,12,20] }], ops, { showText:42 }, view), null);
});

test('punctuation drawn in a separate font does not gain a space', () => {
  assert.equal(pdfPageText([run('“Shall we', 30, 500, 65), run('?', 95, 500, 8), run('” he asked.', 103, 500, 72)]), '“Shall we?” he asked.');
});

test('a short opening heading can share the body size without merging with the following lines', () => {
  const parts = analyze([run('PDF Reading Test', 20, 540, 100), run('Self-attention uses queries, keys and values.', 20, 522, 280)]);
  assert.deepEqual(parts.map(p => p.kind), ['heading', 'body']);
});

test('print-driver radicals are searchable as Han text, leaving units and superscripts intact', () => {
  assert.equal(analyze([run('⽔⾯', 20, 550, 24), run('⼀共 30 m²', 20, 536, 60)])[0].text, '水面一共 30 m²');
  assert.equal(articleParts([run('ABC', 20, 400, 40)], [], view, () => 'ABB'), null);
});

test('plain pages use the same native titles, subheads, paragraphs and folios as illustrated pages', () => {
  const parts = analyze([
    run('第一章 山谷', 30, 535, 132, 24),
    run('清晨的河面与岸边的树林', 30, 488, 132),
    run('在阳光下连成了一片。', 30, 469, 120),
    run('1.1 水流的方向', 30, 415, 123, 16),
    run('第一段文字从这里开始。', 30, 385, 132),
    run('另一段落从这里开始。', 54, 366, 120),
    run('123', 230, 22, 16, 9)
  ]);
  assert.deepEqual(parts.map(p => p.kind), ['title', 'body', 'heading', 'body', 'body', 'folio']);
  assert.equal(parts[1].text, '清晨的河面与岸边的树林在阳光下连成了一片。');
});

test('a heading across two columns, paragraph gaps and a centered footer preserve column order', () => {
  const parts = analyze([
    run('A wide heading spanning both of the columns', 30, 550, 414, 24),
    run('Left opening paragraph.', 30, 505, 192), run('Right opening paragraph.', 244, 505, 192),
    run('Still on the left.', 30, 490, 190), run('Still on the right.', 244, 490, 192),
    run('Left final paragraph.', 30, 430, 175), run('Right final paragraph.', 244, 430, 170),
    run('8', 245, 22, 8, 10)
  ]);
  assert.deepEqual(parts.map(p => p.text), [
    'A wide heading spanning both of the columns',
    'Left opening paragraph. Still on the left.', 'Left final paragraph.',
    'Right opening paragraph. Still on the right.', 'Right final paragraph.', '8'
  ]);
});

test('ordered lists and actual hyphens survive reflow without losing text', () => {
  const parts = analyze([run('This is a self-', 30, 490, 180), run('contained document.', 30, 474, 165),
    run('1. First entry', 30, 440, 80), run('2. Second entry', 30, 424, 92)]);
  assert.deepEqual(parts.map(p => p.text), ['This is a self-contained document.', '1. First entry', '2. Second entry']);
});

test('captions follow their cropped graphic and labels remain available', () => {
  const parts = analyze([run('A paragraph setting up the diagram immediately below.', 20, 540, 345),
    run('Alpha', 55, 415, 42), run('Figure 2. A caption', 20, 249, 102, 11)],
    [{ box: [20, 94, 470, 312] }]);
  assert.deepEqual(parts.map(p => p.kind), ['body','figure','caption']);
  assert.equal(parts[1].labels, 'Alpha');
});

test('ambiguous two-column measurements, grids, rotated scripts and incomplete output keep the source page', () => {
  assert.equal(analyze([run('A', 30, 500, 50), run('19.5', 155, 500, 30), run('B', 30, 482, 50), run('20.5', 155, 482, 30)]), null);
  assert.equal(analyze([run('City', 20, 500, 38), run('Region', 130, 500, 45), run('Country', 320, 500, 48)]), null);
  assert.equal(analyze([{ ...run('Vertical', 30, 480, 77), dir:'ttb' }]), null);
  assert.equal(articleParts([run('Missing text', 20, 400, 100)], [], view, () => 'Missing'), null);
});

test('old article block selections resolve after the page structure changes', () => {
  const doc = { type: 'pdf', blocks: [{ id: 'top', page: 8, text: 'Overview' }, { id: 'current', page: 8, text: '沿着河道前行' }] };
  const quote = { blockId: 'pdf-flow-8-5', text: '沿着 河道' };
  assert.equal(resolvePdfSelection(doc, quote).blockId, 'current');
});
