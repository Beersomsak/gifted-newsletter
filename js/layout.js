(function (root) {
  'use strict';
  const NL = root.NL = root.NL || {};
  const words = new Intl.Segmenter('th', { granularity: 'word' });
  const graphemes = new Intl.Segmenter('th', { granularity: 'grapheme' });
  const MIN_PHOTOS = 9, MAX_PHOTOS = 12, BOTTOM = 1780, GAP_X = 8, GAP_Y = 18, MIN_CELL = 120, ASPECT = 227 / 335, MAX_ASPECT = 0.9, SMALL_CELL = 200;

  function tokens(text) {
    const out = [];
    for (const { segment } of words.segment(text)) {
      // Never start a line with a repetition mark, closing punctuation and the like.
      if (out.length && /^[ๆฯ.,:;!?)\]]+$/.test(segment)) out[out.length - 1] += segment;
      else out.push(segment);
    }
    return out;
  }

  function wrapThai(text, maxWidth, measure, firstIndent) {
    const lines = [];
    let line = '';
    const avail = () => maxWidth - (lines.length ? 0 : firstIndent || 0);
    const flush = () => { lines.push(line.trimEnd()); line = ''; };
    const add = token => {
      if (measure(line + token) <= avail()) { line += token; return true; }
      return false;
    };
    for (const token of tokens(text)) {
      if (!line && !token.trim()) continue;
      if (add(token)) continue;
      if (line) flush();
      if (!token.trim() || add(token)) continue;
      for (const { segment } of graphemes.segment(token)) {
        if (!add(segment)) { if (line) flush(); line = segment; }
      }
    }
    if (line.trim()) flush();
    return lines;
  }

  const columnsFor = n => n <= 3 ? n : n === 4 ? 2 : n <= 6 || n === 9 ? 3 : 4;

  function gridLayout(count, box) {
    if (count > MAX_PHOTOS) throw new Error(`ใส่รูปได้ไม่เกิน ${MAX_PHOTOS} รูป`);
    if (!count) return [];
    const cols = columnsFor(count), rows = Math.ceil(count / cols);
    let w = (box.w - GAP_X * (cols - 1)) / cols;
    // Cells may be taller than the example's (photos are center-cropped) to use the page.
    const h = Math.min(w * MAX_ASPECT, (box.h - GAP_Y * (rows - 1)) / rows);
    if (h < w * ASPECT) w = h / ASPECT;
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, count - row * cols);
      const left = box.x + (box.w - (inRow * w + (inRow - 1) * GAP_X)) / 2;
      return { x: left + (i % cols) * (w + GAP_X), y: box.y + row * (h + GAP_Y), w, h };
    });
  }

  function planPage(issue, measureAt) {
    const warnings = [];
    let headingLines = wrapThai(issue.title || '', 1190, s => measureAt(s, 29, 'bold'), 0);
    if (headingLines.length > 4) { headingLines = headingLines.slice(0, 4); warnings.push('title'); }
    const heading = { lines: headingLines, y: 405, lineHeight: 40 };
    const bodyY = heading.y + Math.max(0, headingLines.length - 1) * heading.lineHeight + 80;

    const count = (issue.photos || []).length;
    const rows = count ? Math.ceil(count / columnsFor(count)) : 0;
    const gridMin = rows ? rows * MIN_CELL + (rows - 1) * GAP_Y : 0;
    // Lowest baseline the body may use: room for the gallery title (40) and grid (24 + min) below it.
    const lastBaseline = rows ? BOTTOM - gridMin - 64 : BOTTOM - 40;

    let size, lineHeight, lines;
    for (size = 25; ; size--) {
      lineHeight = Math.round(size * 1.44);
      const measure = s => measureAt(s, size, 'normal');
      lines = (issue.body || '').split('\n').filter(p => p.trim()).flatMap(p =>
        wrapThai(p.trim(), 1334, measure, 88).map((text, i) => ({ text, indent: i ? 0 : 88 })));
      const fits = bodyY + (lines.length - 1) * lineHeight <= lastBaseline;
      if (fits || size === 19) break;
    }
    const maxLines = Math.max(0, Math.floor((lastBaseline - bodyY) / lineHeight) + 1);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); warnings.push('overflow'); }

    const bodyEnd = lines.length ? bodyY + (lines.length - 1) * lineHeight : bodyY - 40;
    const galleryTitleY = bodyEnd + 40;
    const top = galleryTitleY + 24;
    const cells = gridLayout(count, { x: 28, y: top, w: 1358, h: BOTTOM - top });
    if (cells.length && cells[0].h < SMALL_CELL) warnings.push('small-photos');
    return { heading, body: { lines, size, lineHeight, y: bodyY }, galleryTitleY, cells, warnings };
  }

  Object.assign(NL, { wrapThai, gridLayout, planPage, MIN_PHOTOS, MAX_PHOTOS });
  if (typeof module !== 'undefined') module.exports = { wrapThai, gridLayout, planPage };
})(typeof window !== 'undefined' ? window : globalThis);
