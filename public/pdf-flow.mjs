import { paragraphMarkup } from './pdf-markup.mjs';

// All boxes use the unscaled page viewport (origin at the top left).
const union = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const near = (a, b, gap = 0) => a[0] <= b[2] + gap && b[0] <= a[2] + gap && a[1] <= b[3] + gap && b[1] <= a[3] + gap;

function plainRectangle(path) {
  // PDF.js DrawOPS: moveTo, three lineTo operations, closePath.
  if (path?.length !== 13 || path[0] !== 0 || path[3] !== 1 || path[6] !== 1 || path[9] !== 1 || path[12] !== 4) return false;
  return (path[1] === path[4] && path[5] === path[8] && path[7] === path[10] && path[11] === path[2]) ||
    (path[2] === path[5] && path[4] === path[7] && path[8] === path[11] && path[10] === path[1]);
}

export function graphicRegions(ops, library, viewport, links = []) {
  const { OPS, Util } = library, stack = [], shapes = [];
  let matrix = viewport.transform, lineWidth = 1, solid = true, paintedText = false;
  for (let i = 0; i < ops.fnArray.length; i++) {
    const op = ops.fnArray[i], args = ops.argsArray[i];
    let bounds, path, stroke = false;
    switch (op) {
      case OPS.save: case OPS.paintFormXObjectBegin:
        stack.push({ matrix, lineWidth, solid });
        if (op === OPS.paintFormXObjectBegin && args[0]) matrix = Util.transform(matrix, args[0]);
        continue;
      case OPS.restore: case OPS.paintFormXObjectEnd:
        if (!stack.length) return null;
        ({ matrix, lineWidth, solid } = stack.pop()); continue;
      case OPS.transform: matrix = Util.transform(matrix, args); continue;
      case OPS.setLineWidth: lineWidth = args[0]; continue;
      case OPS.setFillColorN: solid = false; continue;
      case OPS.setFillRGBColor: case OPS.setFillGray: case OPS.setFillCMYKColor: solid = true; continue;
      case OPS.paintImageXObject: case OPS.paintInlineImageXObject: case OPS.paintImageMaskXObject: case OPS.paintSolidColorImageMask:
        bounds = [0, 0, 1, 1]; break;
      case OPS.constructPath:
        if (args[0] === OPS.endPath) continue;
        bounds = args[2]; path = args[1]?.[0];
        if (!bounds) return null;
        stroke = ![OPS.fill, OPS.eoFill].includes(args[0]);
        break;
      case OPS.setTextRenderingMode: if (args[0] !== 0) return null; continue;
      case OPS.showText: case OPS.showSpacedText: case OPS.nextLineShowText: case OPS.nextLineSetSpacingShowText:
        paintedText = true; continue;
      case OPS.shadingFill: case OPS.beginGroup: case OPS.beginAnnotation:
      case OPS.paintXObject: case OPS.paintImageXObjectRepeat: case OPS.paintImageMaskXObjectRepeat:
      case OPS.paintImageMaskXObjectGroup: case OPS.paintInlineImageXObjectGroup:
        return null;
      default: continue;
    }
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    Util.axialAlignedBoundingBox(bounds, matrix, box);
    const [x, y, r, b] = box;
    if (!box.every(Number.isFinite)) return null;
    // Safari paints link underlines as one or more filled rectangles. Only
    // disregard a thin strip when the link rectangle confirms its location.
    if (path && !stroke && solid && b - y <= 2 && r - x > (b - y) * 3 &&
        links.some(([left, top, right, bottom]) => x >= left - 1 && r <= right + 1 && y >= top && b <= bottom + 1 &&
          (y >= bottom - (bottom - top) * .22 ||
           // A link wrapping to the next line may have a single enclosing rectangle.
           bottom - top > 24 && (Math.abs(x - left) < 1 || Math.abs(r - right) < 1)))) continue;
    if (!paintedText && !shapes.length && solid && !stroke && plainRectangle(path) && x <= 1 && y <= 1 && r >= viewport.width - 1 && b >= viewport.height - 1) continue;
    const pad = stroke ? Math.max(.6, lineWidth * Math.max(Math.hypot(matrix[0], matrix[1]), Math.hypot(matrix[2], matrix[3])) / 2) : 0;
    const clipped = [Math.max(0, x - pad), Math.max(0, y - pad), Math.min(viewport.width, r + pad), Math.min(viewport.height, b + pad)];
    if (clipped[2] <= clipped[0] || clipped[3] <= clipped[1]) continue;
    let shape = { box: clipped, rule: (stroke && path?.length === 6 && b - y < .3 || plainRectangle(path) && b - y <= 1.2) && r - x > viewport.width * .45 };
    for (let k = shapes.length - 1; k >= 0; k--) {
      if (near(shape.box, shapes[k].box, 3)) {
        shape = { box: union(shape.box, shapes[k].box), rule: false };
        shapes.splice(k, 1);
        k = shapes.length;
      }
    }
    shapes.push(shape);
    if (shapes.length > 96) return null;
  }
  return shapes;
}

function largestGap(nodes, axis) {
  const sorted = [...nodes].sort((a, b) => a.box[axis] - b.box[axis]);
  let end = sorted[0].box[axis + 2], gap = 0, index = 0;
  for (let i = 1; i < sorted.length; i++) {
    const start = sorted[i].box[axis];
    if (start - end > gap) { gap = start - end; index = i; }
    end = Math.max(end, sorted[i].box[axis + 2]);
  }
  return { sorted, gap, index };
}

// A full-width heading, footnote or folio can mask an otherwise clean gutter.
// Only split where both sides contain several lines at overlapping heights.
function columnBand(nodes, em) {
  if (nodes.length < 5) return null;
  const lines = nodes.filter(n => n.kind === 'line');
  const candidates = new Map();
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1], b = lines[i];
    if (Math.abs(a.y - b.y) > em * .5 || b.box[0] - a.box[2] < em) continue;
    const key = Math.round(b.box[0] / em);
    candidates.set(key, (candidates.get(key) || 0) + 1);
  }
  const [edge, hits] = [...candidates].sort((a, b) => b[1] - a[1])[0] || [];
  if (!edge || hits < 2) return null;
  const cut = (edge - .7) * em;
  const cross = nodes.filter(n => n.box[0] < cut && n.box[2] > cut);
  if (!cross.length) return null;
  // Split off a spanning heading, graphic or footer, then find the gutter again.
  for (const span of cross) {
    const above = nodes.filter(n => n.box[3] <= span.box[1]);
    const below = nodes.filter(n => n.box[1] >= span.box[3]);
    if (above.length + below.length + 1 === nodes.length) return { above, span, below };
  }
  return null;
}

// Divide at whitespace before joining lines. A column is read through to its end.
function ordered(nodes, em) {
  if (nodes.length < 2) return nodes;
  const x = largestGap(nodes, 0), y = largestGap(nodes, 1);
  const columns = x.gap > em && x.index >= 2 && nodes.length - x.index >= 2 &&
    x.sorted[x.index - 1].box[0] < x.sorted[x.index].box[0] &&
    Math.max(...x.sorted.slice(0, x.index).map(n => n.box[3])) > Math.min(...x.sorted.slice(x.index).map(n => n.box[1])) &&
    Math.max(...x.sorted.slice(x.index).map(n => n.box[3])) > Math.min(...x.sorted.slice(0, x.index).map(n => n.box[1]));
  if (columns) return [...ordered(x.sorted.slice(0, x.index), em), ...ordered(x.sorted.slice(x.index), em)];
  const band = columnBand(nodes, em);
  if (band) return [...ordered(band.above, em), band.span, ...ordered(band.below, em)];
  for (const node of nodes) {
    if (node.kind === 'line') continue;
    const above = [], below = [];
    for (const other of nodes) {
      if (other === node) continue;
      if (other.box[3] <= node.box[1] + .2) above.push(other);
      else if (other.box[1] >= node.box[3] - .2) below.push(other);
      else break;
    }
    if (above.length + below.length === nodes.length - 1) return [...ordered(above, em), node, ...ordered(below, em)];
  }
  const cut = y.gap > 0 ? y : x.gap > em ? x : null;
  if (!cut) return nodes.sort((a, b) => Math.abs(a.box[1] - b.box[1]) < em * .45 ? a.box[0] - b.box[0] : a.box[1] - b.box[1]);
  return [...ordered(cut.sorted.slice(0, cut.index), em), ...ordered(cut.sorted.slice(cut.index), em)];
}

function bodySize(words) {
  // Weight by visible characters so one title and a handful of page numbers
  // do not set the type scale for a whole page of prose.
  const weights = new Map();
  for (const { em, run } of words) {
    const size = Math.round(em * 2) / 2 || em;
    weights.set(size, (weights.get(size) || 0) + Math.min(80, run.str.trim().length));
  }
  return [...weights].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

const listItem = /^(?:[•●▪◦◆‣–—-]\s*|[（(]?[一二三四五六七八九十\d]{1,3}[)）、]|\d{1,3}\.\s)/u;
const chapter = /^(?:第[\d一二三四五六七八九十百零〇]+[章篇部节]|(?:chapter|section|part|appendix)\s+[\dIVX]+\b|\d{1,2}(?:\.\d{1,2}){1,3}\s+\S)/i;
const caption = /^(?:(?:fig(?:ure)?\.?|table|plate)\s*\d|[图表]\s*[\d一二三四五六七八九十])/i;

function lineRole(node, text, em, viewport) {
  const short = text.length <= 140;
  const edge = node.y < viewport.height * .08 || node.y > viewport.height * .92;
  if (short && edge && /^(?:[-–—· ]*\d{1,5}[-–—· ]*|第\s*\d+\s*页|page\s+\d+(?:\s+of\s+\d+)?)$/i.test(text)) return 'folio';
  if (short && caption.test(text) && node.em <= em * 1.15) return 'caption';
  if (short && node.em >= em * 1.8) return 'title';
  if (short && (node.em >= em * 1.23 || chapter.test(text) && !/[。！？.!?]$/.test(text))) return 'heading';
  if (node.metadata || node.em <= em * .83 || short && /^[A-Z\d][A-Z\d .\/–-]{4,}$/.test(text)) return 'caption';
  return 'body';
}

// Some print drivers encode ordinary Chinese characters as Kangxi radicals.
// Limit compatibility folding to those glyphs, leaving exponents and units alone.
export const pdfCharacters = text => text.replace(/[\u2f00-\u2fd5]/gu, c => c.normalize('NFKC'));

function preservesCharacters(items, parts) {
  const counts = new Map();
  const count = (text, step) => {
    for (const c of pdfCharacters(text).replace(/[\s\u00ad]/gu, '')) {
      counts.set(c, (counts.get(c) || 0) + step);
    }
  };
  for (const item of items) if (item.str) count(item.str, 1);
  for (const part of parts) count(part.text || part.labels || '', -1);
  return [...counts.values()].every(value => value === 0);
}

// Browser-printed headers are identified by the matching URL + page counter
// in the footer, and a timestamp in the header. Never strip arbitrary small text.
function printMargins(lines, viewport, em, pageText) {
  const margins = new Set();
  const small = lines.filter(line => line.em <= em * .75);
  const text = line => pageText(line.runs).replace(/\s/g, '');
  const url = small.find(n => n.y > viewport.height * .92 && /^https?:\/\//i.test(text(n)));
  if (!url) return margins;
  const counter = small.find(n => Math.abs(n.y - url.y) < 2 && /^(?:第|page)?\d+(?:\/|of)\d+[页⻚頁]?$/i.test(text(n)));
  if (!counter) return margins;
  margins.add(url); margins.add(counter);
  const stamp = small.find(n => n.y < viewport.height * .06 && /\d+[./-]\d+[./-]\d+.*\d+:\d{2}/.test(text(n)));
  if (stamp) for (const n of small) if (Math.abs(n.y - stamp.y) < 2 && Math.abs(n.em - stamp.em) < .5) margins.add(n);
  return margins;
}

export function articleParts(items, graphics, viewport, pageText, mapped) {
  if (!graphics || items.length > 4500) return null;
  const words = [], drawings = graphics.map(s => ({ ...s, kind: s.rule ? 'rule' : 'figure', labels: [] }));
  for (const run of items) {
    if (!run.str?.trim()) continue;
    const m = run.transform;
    if (run.dir !== 'ltr' || !m || m[0] <= 0 || m[3] <= 0 || Math.abs(m[1]) + Math.abs(m[2]) > .1) return null;
    const [x, y] = viewport.convertToViewportPoint(m[4], m[5]);
    const em = run.height * viewport.scale * (viewport.userUnit || 1);
    const width = run.width * viewport.scale * (viewport.userUnit || 1);
    if (![x, y, em, width].every(Number.isFinite) || em <= 0 || width <= 0) return null;
    const box = [x, y - em * .82, x + width, y + em * .14];
    const graphic = drawings.find(s => !s.rule && near(box, s.box));
    if (graphic) {
      if (box[0] < graphic.box[0] - 2 || box[1] < graphic.box[1] - 2 || box[2] > graphic.box[2] + 2 || box[3] > graphic.box[3] + 2) return null;
      graphic.labels.push(run); continue;
    }
    if (/[\uFFFD∑∫√∏∂⎛⎡]/u.test(run.str)) return null;
    words.push({ box, y, em, run });
  }
  if (!words.length) return null;
  // On a short last page the printed URL can be longer than the article text.
  const interior = words.filter(n => n.y > viewport.height * .06 && n.y < viewport.height * .92);
  const em = bodySize(interior.length ? interior : words);
  words.sort((a, b) => a.y - b.y || a.box[0] - b.box[0]);
  const lines = [], pairedValues = new Map();
  for (let i = 0; i < words.length;) {
    const row = [], base = words[i];
    while (i < words.length && words[i].y - base.y <= Math.min(base.em, words[i].em) * .18) row.push(words[i++]);
    row.sort((a, b) => a.box[0] - b.box[0]);
    const rowStart = lines.length;
    let line;
    for (const word of row) {
      if (!line || word.box[0] - line.box[2] > Math.min(word.em, line.em) * 1.1) {
        line = { kind: 'line', box: word.box, em: word.em, runs: [], y: word.y };
        lines.push(line);
      } else if (word.box[0] < line.box[2] - word.em * .35) return null;
      line.box = union(line.box, word.box); line.runs.push(word.run);
    }
    const cells = lines.slice(rowStart);
    // Several aligned values or offset baselines can carry table or formula semantics.
    if (cells.length >= 3) return null;
    if (cells.length === 2 && cells.some(cell => /^[+−$€£\d.,%±\s-]+$/.test(pageText(cell.runs)))) {
      const key = Math.round(cells[1].box[0] / em);
      pairedValues.set(key, (pairedValues.get(key) || 0) + 1);
      if (pairedValues.get(key) >= 2) return null;
    }
    const preceding = lines[rowStart - 1];
    if (preceding) {
      const larger = Math.max(base.em, preceding.em), smaller = Math.min(base.em, preceding.em);
      const baselineGap = larger > smaller * 1.2 ? larger * .96 : smaller * .68;
      const belowTitle = preceding.em >= em * 1.5 && base.em <= em * 1.1 &&
        base.box[1] > preceding.box[3] && Math.abs(base.box[0] - preceding.box[0]) <= em;
      if (!belowTitle && base.y - preceding.y < baselineGap && cells.some(cell => near(cell.box, preceding.box, smaller))) return null;
    }
    if (cells.length > 1 && cells.every(cell => cell.em <= em * 1.1 && /^[A-Z\d ./–-]+$/.test(pageText(cell.runs))) &&
        (base.em <= em * .85 || cells[1].box[0] - cells[0].box[2] < em * 4 || base.y < viewport.height * .09 || base.y > viewport.height * .91)) {
      lines.splice(rowStart);
      lines.push({ ...cells[0], box: cells.reduce((box, cell) => union(box, cell.box), cells[0].box),
        metadata: cells.map(cell => pageText(cell.runs)).join('\u2003'), runs: cells.flatMap(cell => cell.runs) });
    }
  }
  if (lines.length > 550) return null;
  const margins = printMargins(lines, viewport, em, pageText);
  const parts = [];
  let last;
  const sequence = ordered([...drawings, ...lines], em);
  for (const [index, node] of sequence.entries()) {
    if (node.kind !== 'line') {
      parts.push({ kind: node.kind, box: node.box, labels: pageText(node.labels) });
      last = null; continue;
    }
    const text = node.metadata || pageText(node.runs);
    if (margins.has(node) && !node.runs.some(run => mapped?.has(run))) {
      parts.push({ ...node, kind: 'print' });
      last = null;
      continue;
    }
    let kind = lineRole(node, text, em, viewport);
    // A short, isolated opening line may be set in the same face and size as the prose.
    const next = sequence[index + 1];
    if (last?.kind === 'title' && kind === 'body' && text.length < 75 &&
        (next?.kind === 'figure' || next?.y - node.y > 2 * em) && !/[。！？.!?]$/.test(text)) kind = 'byline';
    if (!index && kind === 'body' && node.y < viewport.height * .2 && next?.kind === 'line' &&
        next.y - node.y >= node.em * 1.3 && Math.abs(next.box[0] - node.box[0]) <= node.em * .6 &&
        next.box[2] - next.box[0] > 1.5 * (node.box[2] - node.box[0]) && Math.abs(next.em - node.em) < .1 * em &&
        /^[\p{Lu}\p{Script=Han}].{1,68}[\p{L}\d]$/u.test(text)) kind = 'heading';
    const dy = last ? node.y - last.y : 0;
    const dx = last ? (node.box[0] - last.box[0]) / node.em : 0;
    const newParagraph = listItem.test(text) || caption.test(text) || chapter.test(text) ||
      dx > .8 && !last?.list || /^[\u3000]{1,2}/.test(node.runs[0].str) ||
      last && /[。！？.!?]["”’）)]?$/.test(last.tail) && last.box[2] < node.box[2] - 3 * em;
    if (last && !newParagraph && !last.metadata && !node.metadata && last.kind === kind && kind !== 'folio' &&
        dy > node.em * .55 && dy <= node.em * 1.85 && Math.abs(dx) <= 2.5 && Math.abs(node.em - last.em) < node.em * .1) {
      last.runs.push(...node.runs);
      last.y = node.y; last.box = node.box; last.tail = text;
    } else {
      last = { ...node, kind, tail: text, list: listItem.test(text), runs: [...node.runs] };
      parts.push(last);
    }
  }
  const result = parts.map(p => {
    if (!p.runs) return p;
    const text = p.metadata || pageText(p.runs);
    const markup = paragraphMarkup(p.runs, text, mapped);
    return { kind: p.kind, text, ...(markup.length ? { markup } : {}) };
  });
  // Source run order can differ from reading order. Check character coverage
  // independently before accepting text, including labels retained in crops.
  return result.some(p => p.kind !== 'print' && p.text) && preservesCharacters(items, result) ? result : null;
}

export function resolvePdfSelection(doc, selected) {
  if (!selected?.blockId || doc?.type !== 'pdf' || doc.blocks.some(b => b.id === selected.blockId)) return selected;
  const page = selected.page || Number(/^pdf-(?:flow-)?(\d+)-/.exec(selected.blockId)?.[1]);
  const candidates = doc.blocks.filter(b => b.page === page && !b.unreadable);
  const compact = value => pdfCharacters(value).toLowerCase().replace(/\s/g, '');
  const needle = compact(selected.text || '');
  const block = candidates.find(b => compact(b.text).includes(needle)) || candidates.find(b => compact(b.text).includes(needle.slice(0, 24))) || candidates[0];
  if (!block) return selected;
  const endPage = Number(/^pdf-(?:flow-)?(\d+)-/.exec(selected.endBlockId || '')?.[1]);
  const end = endPage && endPage !== page ? doc.blocks.findLast(b => b.page === endPage && !b.unreadable) : block;
  return { ...selected, page, blockId: block.id, ...(selected.endBlockId ? { endBlockId: end?.id || block.id } : {}) };
}
