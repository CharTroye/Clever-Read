// PDF annotations use page coordinates, with the origin normally at the bottom left.
function bounds(points, viewport) {
  const xs = [], ys = [];
  for (let i = 0; i < points.length; i += 2) {
    const [x, y] = viewport.convertToViewportPoint(points[i], points[i + 1]);
    xs.push(x); ys.push(y);
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export function pageMarkup(annotations, viewport) {
  const links = [], marks = [];
  for (const a of annotations) {
    if (a.annotationFlags & 0x23 || a.subtype === 'Popup') continue; // Invisible, hidden, or not for display.
    if (a.subtype === 'Link') {
      if (a.rect) links.push(bounds(a.rect, viewport));
      continue;
    }
    if (!['Highlight', 'Underline'].includes(a.subtype)) return null;
    const points = a.quadPoints, stride = points?.length ? 8 : 4;
    const coords = stride === 8 ? points : a.rect;
    if (!coords?.length || coords.length % stride) return null;
    const color = a.color?.length === 3 ? '#' + Array.from(a.color, c => c.toString(16).padStart(2, '0')).join('') : null;
    for (let i = 0; i < coords.length; i += stride) {
      const box = bounds(coords.slice(i, i + stride), viewport);
      if (!box.every(Number.isFinite) || box[0] >= box[2] || box[1] >= box[3]) return null;
      marks.push({ box, color, kind: a.subtype === 'Highlight' ? 'highlight' : 'underline' });
    }
  }
  return { links, marks };
}

// PDF.js joins glyphs into runs. Recover the relative widths of the characters
// in each run so a highlight over e.g. "ill" isn't widened to the next word.
function glyphWidths(ops, OPS, items) {
  const weights = [];
  let source = '';
  for (let i = 0; i < ops.fnArray.length; i++) {
    if (ops.fnArray[i] !== OPS.showText) continue;
    for (const glyph of ops.argsArray[i][0]) {
      if (typeof glyph === 'number') {
        if (weights.length) weights[weights.length - 1] -= glyph;
        continue;
      }
      if (!glyph.unicode) continue;
      const text = glyph.unicode.normalize('NFKC').replace(/[\s\u00ad]/g, '');
      source += text;
      for (let j = 0; j < text.length; j++) weights.push(glyph.width / text.length);
    }
  }
  const expected = items.map(run => run.str).join('').normalize('NFKC').replace(/[\s\u00ad]/g, '');
  return source === expected ? weights : null;
}

// Keep offsets local to each run until the reading order has been resolved.
export function locateMarkup(items, marks, ops, OPS, viewport) {
  if (!marks.length) return new Map();
  if (marks.length > 2000 || items.length > 4500) return null;
  const widths = glyphWidths(ops, OPS, items);
  const mapped = new Map(), matched = new Set();
  let offset = 0;
  for (const run of items) {
    if (!run.str?.trim()) continue;
    const [x, y] = viewport.convertToViewportPoint(run.transform[4], run.transform[5]);
    const scale = viewport.scale * (viewport.userUnit || 1), em = run.height * scale, width = run.width * scale;
    const row = marks.filter(({ box: [l, t, r, b] }) => x < r && x + width > l && y - em * .35 >= t && y - em * .35 <= b);
    if (!row.length) {
      offset += run.str.normalize('NFKC').replace(/[\s\u00ad]/g, '').length;
      continue;
    }
    const chars = [];
    let total = 0;
    for (const char of run.str) {
      if (char === '\u00ad') continue;
      const space = /\s/.test(char);
      const length = space ? 0 : char.normalize('NFKC').length;
      const advance = space ? 270 : widths?.slice(offset, offset + length).reduce((a,b) => a + b, 0);
      const weight = advance > 0 ? advance : 500;
      if (!space) chars.push({ mid: total + weight / 2 });
      total += weight;
      offset += length;
    }
    for (const mark of row) {
      const [left,, right] = mark.box;
      // Without per-character metrics only an entire run is unambiguous.
      if (!widths && (left > x + 1 || right < x + width - 1)) continue;
      const start = chars.findIndex(c => x + c.mid / total * width >= left);
      const end = chars.findLastIndex(c => x + c.mid / total * width <= right);
      if (start < 0 || end < start) continue;
      if (!mapped.has(run)) mapped.set(run, []);
      mapped.get(run).push({ start, end, mark });
      matched.add(mark);
    }
  }
  return matched.size === marks.length ? mapped : null;
}

export function paragraphMarkup(runs, text, mapped) {
  if (!mapped?.size || !runs.some(run => mapped.has(run))) return [];
  const positions = [...text.matchAll(/[^\s\u00ad]/gu)];
  const spans = new Map();
  let base = 0;
  for (const run of runs) {
    for (const { start, end, mark } of mapped.get(run) || []) {
      const first = positions[base + start], last = positions[base + end];
      if (!first || !last) throw new Error('PDF annotation does not match its paragraph');
      spans.set(mark, { kind: mark.kind, color: mark.color, start: spans.get(mark)?.start ?? first.index, end: last.index + last[0].length });
    }
    base += Array.from(run.str.replace(/[\s\u00ad]/gu, '')).length;
  }
  return [...spans.values()];
}
