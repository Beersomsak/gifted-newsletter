const test = require('node:test');
const assert = require('node:assert/strict');
const { formatThaiRange, draftBody, nextBody, buildPrompt, dateProblem } = require('../js/text.js');

test('formats Thai date ranges', () => {
  assert.equal(formatThaiRange('2026-08-08', '2026-08-09'), '8 - 9 สิงหาคม 2569');
  assert.equal(formatThaiRange('2026-08-08', ''), '8 สิงหาคม 2569');
  assert.equal(formatThaiRange('2026-08-30', '2026-09-01'), '30 สิงหาคม - 1 กันยายน 2569');
  assert.equal(formatThaiRange('2026-12-31', '2027-01-01'), '31 ธันวาคม 2569 - 1 มกราคม 2570');
  assert.equal(formatThaiRange('', ''), '');
});

test('drafts a paragraph from the form fields', () => {
  const body = draftBody({ dateFrom: '2026-08-08', dateTo: '2026-08-09', title: 'ติวเข้ม', place: 'ห้องมรกตโสภิณ',
    director: 'ผอ.ก', chair: 'รอง ข', speakers: [{ name: 'ค', subject: 'เคมี' }], audience: 'นักเรียน', objective: 'เสริมทักษะ' });
  for (const s of ['วันที่ 8 - 9 สิงหาคม 2569', 'ผอ.ก', 'รอง ข', 'ค', 'เคมี', 'ห้องมรกตโสภิณ']) assert.ok(body.includes(s), s);
  assert.equal(body.split('\n').length, 2);
});

test('omits sentences whose fields are empty', () => {
  const body = draftBody({ title: 'x', speakers: [] });
  assert.doesNotMatch(body, /undefined|วิทยากร|มอบหมาย|วันที่/);
});

test('the body fills itself in until the user writes their own', () => {
  const issue = { title: 'ติว', chair: 'รอง ข', speakers: [] };
  const draft = draftBody(issue);
  assert.equal(nextBody('', '', issue), draft);
  assert.equal(nextBody(draft, draft, { ...issue, chair: 'รอง ค' }), draftBody({ ...issue, chair: 'รอง ค' }));
  assert.equal(nextBody('เขียนเอง', draft, issue), null);
  assert.equal(nextBody('', '', { chair: 'รอง ข', speakers: [] }), '');
});

test('the AI prompt carries the facts and the writing rules', () => {
  const prompt = buildPrompt({ dateFrom: '2026-08-08', dateTo: '2026-08-09', title: 'ติวเข้ม', director: 'ผอ.ก',
    speakers: [{ name: 'ค', subject: 'เคมี' }], details: 'ฝึกทำข้อสอบย้อนหลัง' });
  for (const s of ['8 - 9 สิงหาคม 2569', 'ติวเข้ม', 'ผอ.ก', 'ค (เคมี)', 'ฝึกทำข้อสอบย้อนหลัง', 'ห้ามแต่ง', 'โรงเรียนกุดชุมวิทยาคม']) assert.ok(prompt.includes(s), s);
});

test('the AI prompt leaves out empty fields', () => {
  const prompt = buildPrompt({ title: 'x', speakers: [{ name: ' ', subject: '' }] });
  assert.doesNotMatch(prompt, /undefined|วิทยากร:|สถานที่:|รายละเอียดกิจกรรม:|วันที่:/);
});

test('flags an end date before the start date', () => {
  assert.equal(dateProblem('2026-08-09', '2026-08-08'), 'วันที่สิ้นสุดอยู่ก่อนวันที่เริ่ม');
  assert.equal(dateProblem('2026-08-08', '2026-08-09'), '');
  assert.equal(dateProblem('2026-08-08', ''), '');
});
