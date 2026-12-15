import { sentences } from './core.mjs';
import { dictionaryLookup, lookupKey } from './press.mjs';

// Editorial glosses for frequent constructions, including gaps in ECDICT.
// These are dictionary senses, never an automatic claim about a particular sentence.
const common = new Map(Object.entries({
  'life drawing': '人体写生', 'life-drawing': '人体写生', 'book nook': '阅读角',
  'walk-on part': '龙套角色', 'spate of': '一连串；大量', 'a spate of': '一连串；大量',
  'turn up': '出现；到场；调高', 'turn down': '拒绝；调低', 'turn out': '结果是；证明是',
  'make an exception': '破例', 'make a difference': '产生影响', 'make sense': '讲得通；有意义',
  'make sense of': '理解；弄懂', 'make use of': '利用', 'make up for': '弥补',
  'take into account': '把……考虑在内', 'take account of': '考虑到', 'take note of': '注意到',
  'take place': '发生；举行', 'take part in': '参加', 'take advantage of': '利用；占……的便宜',
  'take over': '接管；接替', 'take care of': '照料；处理', 'take on': '承担；呈现；雇用',
  'in the wake of': '紧随……之后；受……影响', 'in light of': '鉴于', 'in the light of': '鉴于',
  'in the face of': '面对', 'in response to': '回应；应对', 'in terms of': '就……而言',
  'in the long run': '从长远看', 'in the short term': '短期内', 'in the meantime': '与此同时',
  'in the event of': '万一发生', 'in spite of': '尽管', 'in other words': '换句话说',
  'in addition to': '除……之外还', 'in line with': '与……一致', 'in contrast to': '与……形成对比',
  'in favour of': '支持；赞成', 'in favor of': '支持；赞成', 'in charge of': '负责；主管',
  'on behalf of': '代表；为了', 'on the other hand': '另一方面', 'on the verge of': '濒临；即将',
  'on the basis of': '以……为依据', 'on the contrary': '恰恰相反', 'on the grounds that': '理由是',
  'as a result': '因此；结果', 'as a result of': '由于', 'as opposed to': '与……相对',
  'as well as': '以及；和……一样好', 'as far as': '就……而言；远至', 'as long as': '只要',
  'as soon as': '一……就', 'as a matter of fact': '事实上', 'at odds with': '与……不一致',
  'at the expense of': '以……为代价', 'at stake': '处于危险中；成败攸关',
  'by contrast': '相比之下', 'by no means': '绝不', 'by and large': '总的来说',
  'with regard to': '关于', 'with respect to': '关于；就……而言', 'for the sake of': '为了',
  'for instance': '例如', 'for example': '例如', 'rather than': '而非', 'according to': '据……所述；按照',
  'due to': '由于', 'thanks to': '多亏；由于', 'regardless of': '不管；不顾',
  'come up with': '想出；提出', 'come across': '偶遇；无意中发现', 'come to terms with': '逐渐接受',
  'look forward to': '期待', 'look into': '调查；研究', 'look up': '查阅；好转；抬头',
  'bring about': '引起；促成', 'carry out': '实施；执行', 'give up': '放弃；戒掉',
  'give rise to': '引起；导致', 'point out': '指出', 'rule out': '排除', 'set up': '建立；设立',
  'put up with': '忍受；容忍', 'put forward': '提出', 'put off': '推迟；使反感', 'pay off': '取得回报；还清',
  'fall short of': '未达到', 'run out of': '用尽', 'account for': '占；解释', 'result in': '导致',
  'deal with': '处理；涉及', 'cope with': '应对', 'rely on': '依赖；信赖', 'lead to': '导致；通往',
  'focus on': '集中于；关注', 'depend on': '取决于；依靠', 'refer to': '指的是；提及；查阅'
}));

export function readingIndex({ forms = {}, phrases = [] } = {}) {
  const lemma = new Map(Object.entries(forms));
  for (const word of ['am','is','are','was','were','been','being']) lemma.set(word, 'be');
  const dictionary = new Set([...common.keys(), ...phrases]);
  dictionary.delete('as if as');
  return { lemma, dictionary, starts: new Set(Array.from(dictionary, key => key.split(' ')[0])) };
}

let loading;
export function loadReadingIndex() {
  loading ??= fetch('/vendor/ecdict/reading.gz').then(async response => {
    if (!response.ok) throw new Error('词形索引不可用');
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
    return readingIndex(data);
  }).catch(error => { loading = null; throw error; });
  return loading;
}

function lemma(word, index) {
  return index.lemma.get(word) || word;
}

export function headword(text, index) {
  const key = lookupKey(text);
  if (/^[a-z'-]+$/.test(key)) return lemma(key, index);
  if (index.dictionary.has(key)) return key;
  const base = key.replace(/^[a-z'-]+/, word => lemma(word, index));
  if (index.dictionary.has(base)) return base;
  const singular = key.replace(/ [a-z-]+$/, suffix => ' ' + lemma(suffix.slice(1), index));
  return index.dictionary.has(singular) ? singular : key || text.trim().toLowerCase();
}

export async function readingLookup(text, index) {
  const key = headword(text, index);
  if (!index.dictionary.has(key) || !/^[a-z'’\s-]+[.,;!?]?$/i.test(text)) return dictionaryLookup(text);
  const meaning = common.get(key);
  const entry = meaning ? { rows:[{ pos:'phr.', meaning }], value:'phr. ' + meaning } : await dictionaryLookup(key);
  return entry && { ...entry, lemma: lookupKey(text) === key ? '' : key };
}

function tokens(text, index) {
  return Array.from(text.matchAll(/[a-z]+(?:['’-][a-z]+)*/gi), match => {
    const key = match[0].toLowerCase().replaceAll('’', "'");
    return { key, base:lemma(key, index), start:match.index, end:match.index + match[0].length };
  });
}

// Only cross whitespace. Never join two sentences or turn a comma into a phrase.
function expression(text, words, i, index, candidates) {
  const first = words[i];
  if (!candidates.starts.has(first.key) && !candidates.starts.has(first.base)) return null;
  let key = first.key, best = null;
  for (let j = i + 1; j < Math.min(i + 6, words.length); j++) {
    if (!/^\s+$/.test(text.slice(words[j-1].end, words[j].start))) break;
    key += ' ' + words[j].key;
    const normal = headword(key, index);
    if (candidates.dictionary.has(normal)) best = { key:normal, start:first.start, end:words[j].end, last:j };
  }
  return best;
}

export function phraseAt(text, offset, index, vocabulary) {
  const words = tokens(text, index);
  const at = words.findIndex(w => w.start <= offset && offset < w.end);
  if (at < 0) return null;
  let best = null;
  for (let i = Math.max(0, at - 5); i <= at; i++) {
    for (const candidates of [index, vocabulary]) {
      if (!candidates) continue;
      const hit = expression(text, words, i, index, candidates);
      if (hit && hit.last >= at && (!best || hit.end - hit.start > best.end - best.start)) best = hit;
    }
  }
  return best && { ...best, text:text.slice(best.start, best.end) };
}

// A PDF highlighter can stop one glyph short. Expand only one-letter
// edge gaps in known inflections, without changing the PDF's original mark.
export function highlightedTerm(text, start, end, index) {
  const value = text.slice(start, end);
  if (/^[a-z]{4,}$/i.test(value)) {
    const left = /[a-z]/i.test(text[start - 1] || '') ? start - 1 : start;
    const right = /[a-z]/i.test(text[end] || '') ? end + 1 : end;
    if (right - left === value.length + 1 && !/[a-z]/i.test((text[left - 1] || '') + (text[right] || ''))) {
      const full = text.slice(left, right);
      if (index.lemma.has(full.toLowerCase())) return { text:full, offset:left };
    }
  }
  return { text:value, offset:start };
}

export function entryTerm(item, index) {
  const at = item.contextOffset;
  if (!item.page || item.anchors || !Number.isInteger(at) || !item.context?.startsWith(item.text, at)) return item.text;
  return highlightedTerm(item.context, at, at + item.text.length, index).text;
}

export function vocabularyFor(items, index) {
  const entries = new Map(), starts = new Set(), dictionary = new Set();
  for (const item of items) {
    const key = headword(entryTerm(item, index), index);
    if (!entries.has(key)) entries.set(key, []);
    entries.get(key).push(item);
    if (/^[a-z'-]+(?: [a-z'-]+){1,5}$/.test(key) && !/[.!?。！？]$/.test(item.text.trim())) {
      starts.add(key.split(' ')[0]);
      dictionary.add(key);
    }
  }
  return { entries, starts, dictionary };
}

export function shortGloss(value) {
  const brief = (value || '').trim().replace(/^(?:[a-z]+\.\s*(?:\/\s*)?)+/i, '').split(/[\n；;，,。]/)[0].trim();
  return brief.length > 10 ? brief.slice(0, 9) + '…' : brief;
}

// Only use a local context cue when it is specific enough to override the
// dictionary's first sense. A note for this exact occurrence always wins.
const cues = new Map([
  ['take', [
    [/^\s+(?:(?:an?|the)\s+)?(?:\w+\s+)?(?:bus|train|taxi|subway|metro|tram|ferry|flight|plane)\b/i, '乘坐'],
    [/^\s+(?:a|your|his|her|the)\s+seat\b/i, '坐下'],
    [/^\s+(?:(?:an?|the|some)\s+)?(?:time|hours?|minutes?|days?|weeks?|months?|years?)\b/i, '花费'],
    [/^\s+(?:(?:a|the|some)\s+)?(?:photo|picture|photos|pictures)\b/i, '拍摄'],
    [/^\s+(?:a|the)\s+(?:step|action|measures?)\b/i, '采取']
  ]],
  ['turn up', [[/^\s+(?:the\s+)?(?:volume|radio|music|heat|sound)\b/i, '调高']]],
  ['bank', [[/^\s+of\s+(?:the\s+|a\s+)?(?:river|stream|lake)\b/i, '岸边']]],
  ['light', [[/^\s+(?:a|the)\s+(?:candle|fire|match|lamp)\b/i, '点燃']]]
]);

export function readingHint(text, hit, source, index) {
  const here = hit.entries.find(i => i.docId === source.docId && i.blockId === source.blockId && i.offset === source.offset);
  if (here?.notes.press && here.notes.press !== here.dictionary) return shortGloss(here.notes.press);
  const tail = text.slice(hit.end, hit.end + 64);
  const cue = cues.get(hit.key)?.find(([pattern]) => pattern.test(tail));
  if (cue) return cue[1];
  if (!hit.key.includes(' ')) {
    const nearby = text.slice(hit.start, hit.end + 80);
    const phrase = phraseAt(nearby, 0, index);
    if (common.has(phrase?.key)) return shortGloss(common.get(phrase.key));
  }
  return shortGloss(here?.notes.press || hit.entries.find(i => i.notes.press)?.notes.press);
}

export function vocabularyHits(text, index, vocabulary) {
  if (!vocabulary.entries.size) return [];
  const hits = [], words = tokens(text, index);
  for (let i = 0; i < words.length; i++) {
    const word = words[i], phrase = expression(text, words, i, index, vocabulary);
    const key = phrase?.key || word.base, entries = vocabulary.entries.get(key);
    if (!entries) continue;
    hits.push({ start:word.start, end:phrase?.end ?? word.end, entries, key });
    if (phrase) i = phrase.last;
  }
  return hits;
}

export function encounters(items, docId, selected) {
  return items.filter(item => item.docId !== docId || item.blockId !== selected.blockId ||
    (Number.isInteger(selected.offset) && Number.isInteger(item.offset) && selected.offset !== item.offset))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function readingStats(blocks, index, vocabulary) {
  let total = 0, count = 0, long = 0;
  const distinct = new Set(), matches = new Set();
  for (const block of blocks) {
    if (block.unreadable) continue;
    const words = tokens(block.text, index);
    total += words.length;
    for (const { base } of words) distinct.add(base);
    if (words.length) for (const sentence of sentences(block.text)) {
      const length = sentence.match(/[a-z]+(?:['’-][a-z]+)*/gi)?.length || 0;
      if (length) count++;
      if (length >= 25) long++;
    }
    for (const hit of vocabularyHits(block.text, index, vocabulary)) matches.add(hit.key);
  }
  let covered = 0;
  for (const key of distinct) if (vocabulary.entries.has(key)) { covered++; matches.add(key); }
  return { total, distinct:distinct.size, matches:matches.size, covered, average:count ? Math.round(total / count) : 0, count, long };
}

export function groupedEntries(items, view, index, documents) {
  if (view === 'words') {
    return Array.from(vocabularyFor(items, index).entries, ([title, rows]) => ({
      title, rows, forms:[...new Set(rows.map(row => row.text))].filter(word => word.toLowerCase() !== title)
    })).sort((a, b) => a.title.localeCompare(b.title, 'en'));
  }
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.docId)) groups.set(item.docId, { title:item.docTitle, rows:[] });
    groups.get(item.docId).rows.push(item);
  }
  for (const [id, { rows }] of groups) {
    const order = new Map(documents.find(doc => doc.id === id)?.blocks.map((block, i) => [block.id, i]));
    rows.sort((a,b) => (order.get(a.blockId) ?? Infinity) - (order.get(b.blockId) ?? Infinity) ||
      (a.page || 0) - (b.page || 0) || (a.offset || 0) - (b.offset || 0));
  }
  return [...groups.values()];
}
