const test = require('node:test');
const assert = require('node:assert/strict');
const { toBackup, fromBackup, nextNumber } = require('../js/store.js');

test('backup round-trips an issue', () => {
  const issue = { number: '8/2569', title: 't', speakers: [], photos: [] };
  assert.equal(fromBackup(toBackup(issue)).number, '8/2569');
});

test('rejects invalid backups', () => {
  assert.throws(() => fromBackup('{bad'));
  assert.throws(() => fromBackup('{"version":1}'));
  assert.throws(() => fromBackup('{"version":1,"issue":{"number":"1","photos":[{"dataUrl":"http://x"}],"speakers":[]}}'));
});

test('increments the issue number', () => {
  assert.equal(nextNumber('8/2569'), '9/2569');
  assert.equal(nextNumber(''), '');
});

test('rejects backups with damaged speakers or photos', () => {
  const wrap = extra => JSON.stringify({ version: 1, issue: { number: '1', speakers: [], photos: [], ...extra } });
  assert.throws(() => fromBackup(wrap({ speakers: [null] })));
  assert.throws(() => fromBackup(wrap({ photos: [{ dataUrl: 'data:image/png;base64,AA', hash: '0' }] })));
});
