import { normalizeText, sentences } from './core.mjs';

export const spaces = {
  research: {
    name: '文献阅读', desk: '证据摘录', add: '摘录证据', icon: 'note',
    hint: '选取论据，记录观点，回到原文核对出处。',
    guide: '在文献里选中一段话，点「摘录证据」。摘录会附带文档名、页码或段落位置，可补写研究笔记。',
    field: '研究笔记', placeholder: '这段材料支持或质疑哪个观点？'
  },
  study: {
    name: '教科书学习', icon: 'layers',
    hint: '按目录阅读，从上次停下的地方继续。',
    guide: '导入教材后，可以从目录跳到章节。阅读位置和高亮会自动保存在本机。'
  },
  press: {
    name: '外刊精读', desk: '我的词库', add: '加入词库', icon: 'bookmark',
    hint: '点词查义，选句看译文，按需查看 AI 语境释义。',
    guide: '选词后点「加入词库」，连同原句和出处一起保存。也可以从 PDF 原有高亮批量收录。',
    field: '语境释义', placeholder: '填写这个词在原句里的意思或常用搭配'
  }
};

export function spaceId(value) {
  return typeof value === 'string' && Object.hasOwn(spaces, value) ? value : 'research';
}

// A document owns its history and study material. Keep the membership after
// removing a document so its archived notes remain in the right space.
export function partitionLibrary(documents, records, extracts, memberships) {
  const index = new Map(memberships.map(m => [m.id, spaceId(m.space)]));
  const shelves = Object.fromEntries(Object.keys(spaces).map(key => [key, { documents: [], records: [], extracts: [] }]));
  const shelf = id => shelves[index.get(id) || 'research'];
  for (const doc of documents) shelf(doc.id).documents.push(doc);
  for (const record of records) shelf(record.docId).records.push(record);
  for (const item of extracts) shelf(item.docId).extracts.push(item);
  return { shelves, index };
}

export function moveBetweenShelves(library, docId, target) {
  if (!Object.hasOwn(spaces, target)) return;
  const from = library.shelves[library.index.get(docId) || 'research'];
  const to = library.shelves[target];
  if (from === to || !from.documents.some(doc => doc.id === docId)) return;
  for (const name of ['documents', 'records', 'extracts']) {
    const rows = from[name];
    for (let i = rows.length - 1; i >= 0; --i) {
      if ((name === 'documents' ? rows[i].id : rows[i].docId) === docId) to[name].push(...rows.splice(i, 1));
    }
    to[name].sort((a, b) => b.createdAt - a.createdAt);
  }
  library.index.set(docId, target);
}

export function makeExtract(doc, selected, space, note = '', knownBlock) {
  if (!spaces[space]?.add) return null;
  const text = normalizeText(selected.text);
  if (!text || selected.includeImage && !selected.hasText) return null;
  const block = knownBlock || doc.blocks.find(b => b.id === selected.blockId) ||
    doc.blocks.find(b => b.page === selected.page && !b.unreadable && b.text.includes(text));
  const paragraph = normalizeText(block?.text || text);
  const at = Number.isInteger(selected.offset) && selected.offset >= 0 && paragraph.startsWith(text, selected.offset) ? selected.offset : paragraph.indexOf(text);
  let context = text, cursor = 0, contextOffset = 0;
  for (const sentence of sentences(paragraph)) {
    const start = paragraph.indexOf(sentence, cursor);
    if (start < 0) continue;
    cursor = start + sentence.length;
    if (at >= start && at + text.length <= cursor) { context = sentence; contextOffset = at - start; break; }
  }
  if (context === text && at >= 0) {
    context = paragraph.slice(Math.max(0, at - 100), at + text.length + 100);
    contextOffset = Math.min(at, 100);
  }
  const page = selected.page || block?.page;
  const section = selected.chapter || (block?.section && block.section !== '正文' && block.section !== '第 ' + page + ' 页' ? block.section : '');
  const location = page ? '第 ' + page + (['ppt','pptx'].includes(doc.type) ? ' 张' : ' 页') :
    block ? '第 ' + (doc.blocks.indexOf(block) + 1) + ' 段' : '';
  return { id: crypto.randomUUID(), docId: doc.id, docTitle: doc.title, text, context, contextOffset, page, blockId: block?.id, section, offset: at,
    location: [section, location].filter(Boolean).join(' · '), notes: { [space]: note }, createdAt: Date.now() };
}

export const extractKey = item => JSON.stringify([item.docId, item.page || '', item.blockId || '', item.text, item.offset]);
export function extractMarkdown(items, space) {
  const data = spaces[space];
  if (!data?.desk) return '';
  return '# ' + data.name + ' · ' + data.desk + '\n\n' + items.map(item => {
    const source = [item.docTitle,item.location].filter(Boolean).join(' · ');
    const notes = Object.entries(item.notes).filter(([key, value]) => Object.hasOwn(spaces, key) && value)
      .map(([key, value]) => '**' + (spaces[key].field || '附注') + '**　' + value);
    return ['## ' + source, '> ' + item.text.replace(/\n/g, '\n> '),
      item.context !== item.text ? item.context : '', ...notes].filter(Boolean).join('\n\n');
  }).join('\n\n---\n\n');
}
