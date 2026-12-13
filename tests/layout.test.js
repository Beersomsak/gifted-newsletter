const test = require('node:test');
const assert = require('node:assert/strict');
const { wrapThai, gridLayout, planPage } = require('../js/layout.js');
const measure = s => [...s].length * 10;

test('wraps Thai text within the width without losing characters', () => {
  const text = 'นักเรียนห้องเรียนพิเศษ'.repeat(5);
  const lines = wrapThai(text, 120, measure, 0);
  assert.ok(lines.every(l => measure(l) <= 120));
  assert.equal(lines.join(''), text);
});

test('splits a token wider than the line', () => {
  assert.ok(wrapThai('a'.repeat(50), 100, measure, 0).every(l => measure(l) <= 100));
});

test('first line respects the indent', () => {
  const lines = wrapThai('a'.repeat(30), 100, measure, 40);
  assert.equal(lines[0].length, 6);
});

test('lays out photo grids', () => {
  const box = { x: 28, y: 788, w: 1358, h: 962 };
  assert.equal(gridLayout(0, box).length, 0);
  assert.equal(gridLayout(12, box).length, 12);
  assert.equal(new Set(gridLayout(12, box).map(c => c.x)).size, 4);
  const five = gridLayout(5, box);
  assert.ok(five[3].x > five[0].x);
  for (const n of [1, 5, 9, 10, 11, 12]) {
    assert.ok(gridLayout(n, box).every(c => c.y + c.h <= box.y + box.h + 0.01 && c.x >= box.x - 0.01 && c.x + c.w <= box.x + box.w + 0.01), 'n=' + n);
  }
  assert.throws(() => gridLayout(13, box));
});

test('shrinks then truncates text that is too long', () => {
  const at = (s, z) => [...s].length * z * 0.5;
  const long = planPage({ title: 't', body: 'ก '.repeat(4000), photos: [] }, at);
  assert.equal(long.body.size, 19);
  assert.ok(long.warnings.includes('overflow'));
  assert.ok(long.body.y + long.body.lines.length * long.body.lineHeight <= 1780);
  const ok = planPage({ title: 't', body: 'สั้น', photos: new Array(12).fill({}) }, at);
  assert.equal(ok.body.size, 25);
  assert.deepEqual(ok.warnings, []);
  assert.equal(ok.cells.length, 12);
});

test('long body with photos still keeps everything above the footer', () => {
  const at = (s, z) => [...s].length * z * 0.5;
  const p = planPage({ title: 't', body: 'ก '.repeat(4000), photos: new Array(12).fill({}) }, at);
  assert.ok(p.cells.every(c => c.y + c.h <= 1780.01 && c.h >= 119));
});

test('a pasted-in huge title is capped and nothing gets a negative size', () => {
  const at = (s, z) => [...s].length * z * 0.5;
  const p = planPage({ title: 'ก '.repeat(3000), body: 'สั้น', photos: new Array(12).fill({}) }, at);
  assert.equal(p.heading.lines.length, 4);
  assert.ok(p.warnings.includes('title'));
  assert.ok(p.cells.every(c => c.w > 0 && c.h > 0 && c.y + c.h <= 1780.01));
});

test('9 photos make a 3x3 grid, 10 to 12 use four columns', () => {
  const box = { x: 28, y: 788, w: 1358, h: 992 };
  const columns = n => new Set(gridLayout(n, box).filter(c => c.y === box.y).map(c => c.x)).size;
  assert.deepEqual([9, 10, 11, 12].map(columns), [3, 4, 4, 4]);
});

test('cells grow to use the page, without getting taller than 0.9 of their width', () => {
  const box = { x: 28, y: 788, w: 1358, h: 992 };
  for (const n of [9, 10, 11, 12]) {
    const cells = gridLayout(n, box);
    const last = cells[cells.length - 1];
    assert.ok(box.y + box.h - (last.y + last.h) <= 80, 'n=' + n);
    assert.ok(last.h / last.w <= 0.9001, 'n=' + n);
  }
});

test('warns when a long body squeezes the photos', () => {
  const at = (s, z) => [...s].length * z * 0.45;
  const photos = new Array(12).fill({});
  assert.ok(!planPage({ title: 't', body: 'ก'.repeat(800), photos }, at).warnings.includes('small-photos'));
  const long = planPage({ title: 't', body: 'ก'.repeat(3500), photos }, at);
  assert.ok(long.cells[0].h < 200);
  assert.ok(long.warnings.includes('small-photos'));
});
