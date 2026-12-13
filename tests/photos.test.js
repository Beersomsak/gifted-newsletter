const test = require('node:test');
const assert = require('node:assert/strict');
const { dHash, findDuplicates } = require('../js/photos.js');

test('dHash marks each rising neighbour', () => {
  const up = Uint8Array.from({ length: 72 }, (_, i) => i % 9);
  assert.equal(dHash(up), '1'.repeat(64));
});

test('findDuplicates pairs hashes within distance 5', () => {
  const a = '0'.repeat(64), b = '111' + '0'.repeat(61), c = '1'.repeat(64);
  assert.deepEqual(findDuplicates([{ hash: a }, { hash: b }, { hash: c }]), [[0, 1]]);
});
