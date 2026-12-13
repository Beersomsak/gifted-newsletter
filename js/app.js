(function () {
  'use strict';
  const NL = window.NL;
  const $ = id => document.getElementById(id);
  const form = $('form'), canvas = $('page'), ctx = canvas.getContext('2d');
  const FIELDS = ['number', 'dateFrom', 'dateTo', 'title', 'place', 'director', 'chair', 'audience', 'objective', 'details', 'body'];
  const KEPT = ['director', 'chair', 'place', 'audience'];

  const images = new Map();
  let photos = [];
  let currentNumber = '';   // saved issue now being edited
  let lastDraft = '';
  let layoutWarnings = [];
  let errors = [];
  let timer, rendering = Promise.resolve(), saving = Promise.resolve();

  const el = (tag, props) => Object.assign(document.createElement(tag), props);

  function showMessages() {
    const list = [...errors];
    if (layoutWarnings.includes('title')) list.push('หัวเรื่องยาวเกิน 4 บรรทัด ส่วนที่เกินถูกตัดออก');
    if (layoutWarnings.includes('small-photos')) list.push('เนื้อข่าวยาว ทำให้รูปเล็กลงมาก ควรย่อข้อความให้สั้นลง');
    if (layoutWarnings.includes('overflow')) list.push('เนื้อข่าวยาวเกินพื้นที่ ส่วนท้ายถูกตัดออก ย่อข้อความหรือลดจำนวนรูป');
    if (photos.length < NL.MIN_PHOTOS) {
      list.push(`ใส่รูป ${NL.MIN_PHOTOS}-${NL.MAX_PHOTOS} รูป (ตอนนี้ ${photos.length}) จึงจะดาวน์โหลดได้`);
    }
    const pairs = NL.findDuplicates(photos);
    if (pairs.length) list.push('รูปคล้ายกัน: ' + pairs.map(([i, j]) => `รูปที่ ${i + 1} กับ ${j + 1}`).join(', '));
    $('messages').replaceChildren(...list.map(text => el('li', { textContent: text })));
  }

  function fail(error, prefix = '') {
    errors.push(prefix + (error && error.message ? error.message : String(error)));
    showMessages();
  }

  function addSpeaker(speaker = {}) {
    const row = el('div', { className: 'speaker' });
    const name = el('input', { placeholder: 'ชื่อ-สกุล', value: speaker.name || '' });
    const subject = el('input', { placeholder: 'วิชา', value: speaker.subject || '' });
    const remove = el('button', { type: 'button', textContent: 'ลบ' });
    remove.onclick = () => { row.remove(); changed(); };
    row.append(name, subject, remove);
    $('speakers').append(row);
  }

  function readIssue() {
    const issue = {};
    for (const key of FIELDS) issue[key] = form.elements[key].value;
    issue.speakers = [...$('speakers').children].map(row => {
      const [name, subject] = row.querySelectorAll('input');
      return { name: name.value, subject: subject.value };
    });
    issue.photos = photos;
    return issue;
  }

  async function addImage(photo) {
    const img = new Image();
    img.src = photo.dataUrl;
    await img.decode();
    images.set(photo.id, img);
  }

  async function show(issue) {
    for (const key of FIELDS) form.elements[key].value = issue[key] || '';
    $('speakers').replaceChildren();
    (issue.speakers || []).forEach(addSpeaker);
    images.clear();
    photos = [];
    for (const photo of (issue.photos || []).slice(0, NL.MAX_PHOTOS)) {
      try { await addImage(photo); photos.push(photo); } catch { fail(`เปิดรูปไม่ได้: ${photo.name}`); }
    }
    if ((issue.photos || []).length > NL.MAX_PHOTOS) {
      fail(`ฉบับนี้มีรูปเกิน ${NL.MAX_PHOTOS} รูป แสดงเฉพาะ ${NL.MAX_PHOTOS} รูปแรก`);
    }
    lastDraft = NL.draftBody(readIssue());
    drawThumbs();
    changed();
  }

  function drawThumbs() {
    const duplicates = new Set(NL.findDuplicates(photos).flat());
    $('thumbs').replaceChildren(...photos.map((photo, i) => {
      const item = el('li', { className: duplicates.has(i) ? 'dup' : '' });
      item.append(el('img', { src: photo.dataUrl, alt: photo.name }));
      if (duplicates.has(i)) item.append(el('span', { textContent: 'รูปคล้ายกัน' }));
      const button = (text, label, disabled, action) => {
        const b = el('button', { type: 'button', textContent: text, title: label, disabled });
        b.onclick = () => { action(); drawThumbs(); changed(); };
        item.append(b);
      };
      const swap = j => { [photos[i], photos[j]] = [photos[j], photos[i]]; };
      button('◀', 'เลื่อนไปก่อน', i === 0, () => swap(i - 1));
      button('▶', 'เลื่อนไปหลัง', i === photos.length - 1, () => swap(i + 1));
      button('✕', 'ลบรูป', false, () => { images.delete(photo.id); photos.splice(i, 1); });
      return item;
    }));
  }

  // Adding, saving, exporting and replacing the issue run one at a time, so that
  // none of them can see (or overwrite) a half-loaded set of photos.
  let work = Promise.resolve();
  function queue(task) {
    work = work.then(task).catch(error => fail(error));
    return work;
  }

  function addFiles(files) {
    const list = [...files];
    return queue(async () => {
      errors = [];
      for (const file of list) {
        if (photos.length >= NL.MAX_PHOTOS) { fail(`ใส่รูปได้ไม่เกิน ${NL.MAX_PHOTOS} รูป รูปที่เกินไม่ถูกเพิ่ม`); break; }
        try {
          const photo = await NL.loadPhoto(file);
          await addImage(photo);
          photos.push(photo);
        } catch (error) { fail(error); }
      }
      drawThumbs();
      changed();
    });
  }

  function render() {
    rendering = rendering.then(async () => {
      layoutWarnings = await NL.renderPage(ctx, readIssue(), images);
      showMessages();
    }).catch(error => fail(error));
    return rendering;
  }

  function saveDraft() {
    const draft = { issue: readIssue(), currentNumber };
    saving = saving.then(() => NL.saveDraft(draft)).catch(error => fail(error, 'บันทึกอัตโนมัติไม่สำเร็จ: '));
    return saving;
  }

  function fillBody() {
    const next = NL.nextBody(form.elements.body.value, lastDraft, readIssue());
    if (next !== null) form.elements.body.value = lastDraft = next;
  }

  // Typing or clearing the body itself never brings the draft back, so a pasted
  // answer cannot end up appended to it; other fields keep an untouched draft current.
  function changed(event) {
    if (!event || event.target !== form.elements.body) fillBody();
    clearTimeout(timer);
    timer = setTimeout(() => { render(); saveDraft(); }, 150);
  }

  async function flush() {
    clearTimeout(timer);
    await render();
    saveDraft();
  }

  async function refreshSaved() {
    const numbers = await NL.listIssues();
    numbers.sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));
    $('saved').replaceChildren(el('option', { value: '', textContent: 'เปิดฉบับที่บันทึกไว้…' }),
      ...numbers.map(n => el('option', { value: n, textContent: `ฉบับที่ ${n}` })));
  }

  function download(href, name) {
    el('a', { href, download: name }).click();
  }
  const fileName = (ext) => `จดหมายข่าว-${(form.elements.number.value.trim() || 'ร่าง').replace(/[\\/:*?"<>|]/g, '-')}.${ext}`;

  form.addEventListener('input', changed);
  form.addEventListener('submit', event => event.preventDefault());
  $('addSpeaker').onclick = () => { addSpeaker(); changed(); };

  $('draft').onclick = () => {
    const current = form.elements.body.value;
    if (current.trim() && current !== lastDraft && !confirm('แทนที่เนื้อข่าวเดิมด้วยร่างใหม่?')) return;
    lastDraft = NL.draftBody(readIssue());
    form.elements.body.value = lastDraft;
    changed();
  };

  $('prompt').onclick = async () => {
    const text = NL.buildPrompt(readIssue());
    const box = $('promptText');
    try {
      await navigator.clipboard.writeText(text);
      box.hidden = true;
      $('promptStatus').textContent = 'ก๊อปแล้ว วางในแชต AI แล้วนำคำตอบมาวางทับในช่องเนื้อข่าว';
    } catch {
      box.value = text;
      box.hidden = false;
      box.select();
      $('promptStatus').textContent = 'ก๊อปอัตโนมัติไม่ได้ กด Ctrl+C เพื่อก๊อปข้อความด้านล่าง';
    }
  };

  $('files').onchange = event => { addFiles(event.target.files); event.target.value = ''; };
  const drop = $('drop');
  for (const type of ['dragover', 'drop']) {
    document.addEventListener(type, event => event.preventDefault());
  }
  drop.ondragover = () => drop.classList.add('over');
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = event => { drop.classList.remove('over'); addFiles(event.dataTransfer.files); };

  $('save').onclick = () => queue(async () => {
    errors = [];
    const issue = readIssue();
    issue.number = issue.number.trim();
    if (!issue.number) return fail('ใส่เลขฉบับก่อนบันทึก');
    try {
      if (issue.number !== currentNumber && await NL.loadIssue(issue.number)
        && !confirm(`มีฉบับที่ ${issue.number} อยู่แล้ว บันทึกทับ?`)) return;
      await NL.saveIssue(issue);
      currentNumber = issue.number;
      await refreshSaved();
      saveDraft();
      showMessages();
    } catch (error) { fail(error, 'บันทึกไม่สำเร็จ: '); }
  });

  $('saved').onchange = event => {
    const number = event.target.value;
    event.target.value = '';
    queue(async () => {
    if (!number || !confirm(`เปิดฉบับที่ ${number}? งานที่ยังไม่กด "บันทึกฉบับ" จะถูกแทนที่`)) return;
    errors = [];
    try {
      const issue = await NL.loadIssue(number);
      if (issue) { currentNumber = number; await show(issue); }
    } catch (error) { fail(error, 'เปิดฉบับไม่สำเร็จ: '); }
    });
  };

  $('new').onclick = () => queue(async () => {
    if (!confirm('เริ่มฉบับใหม่? งานที่ยังไม่กด "บันทึกฉบับ" จะหายไป')) return;
    errors = [];
    const old = readIssue();
    const next = { number: NL.nextNumber(old.number), speakers: [], photos: [] };
    for (const key of KEPT) next[key] = old[key];
    currentNumber = '';
    await show(next);
  });

  $('export').onclick = () => queue(() => {
    const url = URL.createObjectURL(new Blob([NL.toBackup(readIssue())], { type: 'application/json' }));
    download(url, fileName('json'));
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });

  $('import').onchange = event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    queue(async () => {
    errors = [];
    try {
      const issue = NL.fromBackup(await file.text());
      if (!confirm('แทนที่งานปัจจุบันด้วยไฟล์สำรอง?')) return;
      currentNumber = '';
      await show(issue);
    } catch (error) { fail(error); }
    });
  };

  function enoughPhotos() {
    if (photos.length >= NL.MIN_PHOTOS) return true;
    alert(`ใส่รูปอย่างน้อย ${NL.MIN_PHOTOS} รูปก่อน (ตอนนี้ ${photos.length})`);
    return false;
  }

  $('png').onclick = () => queue(async () => {
    if (!enoughPhotos()) return;
    await flush();
    canvas.toBlob(blob => {
      if (!blob) return fail('สร้างไฟล์ PNG ไม่สำเร็จ');
      const url = URL.createObjectURL(blob);
      download(url, fileName('png'));
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }, 'image/png');
  });

  $('pdf').onclick = () => queue(async () => {
    if (!enoughPhotos()) return;
    await flush();
    const image = $('printImage');
    image.src = canvas.toDataURL('image/png');
    await image.decode();
    window.print();
  });

  queue(async () => {
    let draft;
    try {
      draft = await NL.loadDraft();
      await refreshSaved();
    } catch (error) { fail(error, 'เปิดข้อมูลที่บันทึกไว้ไม่ได้: '); }
    currentNumber = (draft && draft.currentNumber) || '';
    await show((draft && draft.issue) || {});
    await flush();
    document.body.dataset.ready = '1';
  });
})();
