const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPdf } = require('../js/pdf.js');

const jpeg = Uint8Array.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
const text = bytes => Buffer.from(bytes).toString('latin1');

test('builds a one-page A4 PDF around the JPEG', () => {
  const pdf = text(buildPdf(jpeg, 2828, 4000));
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.trimEnd().endsWith('%%EOF'));
  assert.match(pdf, /\/MediaBox \[0 0 595\.28 841\.89\]/);
  assert.match(pdf, /\/Width 2828 \/Height 4000/);
  assert.match(pdf, /\/Filter \/DCTDecode \/Length 7/);
  assert.equal((pdf.match(/\/Type \/Page\b/g) || []).length, 1);
  assert.ok(pdf.includes(text(jpeg)));
});

test('the cross-reference table points at every object', () => {
  const pdf = text(buildPdf(jpeg, 10, 10));
  const start = +/startxref\s+(\d+)/.exec(pdf)[1];
  assert.ok(pdf.startsWith('xref', start));
  const offsets = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map(m => +m[1]);
  assert.equal(offsets.length, 5);
  offsets.forEach((offset, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, offset), 'object ' + (i + 1)));
});
