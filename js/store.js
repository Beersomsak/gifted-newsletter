(function (root) {
  'use strict';
  const NL = root.NL = root.NL || {};
  const DRAFT = 'draft';

  const toBackup = issue => JSON.stringify({ version: 1, issue });

  function fromBackup(json) {
    let data;
    try { data = JSON.parse(json); } catch { throw new Error('ไฟล์สำรองอ่านไม่ได้'); }
    const issue = data && data.version === 1 && data.issue;
    const ok = issue && typeof issue.number === 'string' && Array.isArray(issue.speakers) && Array.isArray(issue.photos)
      && issue.speakers.every(s => s && typeof s === 'object')
      && issue.photos.every(p => p && typeof p.id === 'string' && typeof p.hash === 'string'
        && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/'));
    if (!ok) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองจดหมายข่าว');
    return issue;
  }

  function nextNumber(number) {
    const m = /^(\d+)\/(\d+)$/.exec((number || '').trim());
    return m ? `${+m[1] + 1}/${m[2]}` : '';
  }

  let opening;
  function open() {
    opening = opening || new Promise((resolve, reject) => {
      const request = indexedDB.open('newsletter-maker', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('issues', { keyPath: 'number' });
        request.result.createObjectStore('draft');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return opening;
  }

  async function run(store, mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = action(tx.objectStore(store));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }

  Object.assign(NL, {
    toBackup, fromBackup, nextNumber,
    saveIssue: issue => run('issues', 'readwrite', s => s.put(issue)),
    loadIssue: number => run('issues', 'readonly', s => s.get(number)),
    listIssues: () => run('issues', 'readonly', s => s.getAllKeys()),
    saveDraft: draft => run('draft', 'readwrite', s => s.put(draft, DRAFT)),
    loadDraft: () => run('draft', 'readonly', s => s.get(DRAFT)),
  });
  if (typeof module !== 'undefined') module.exports = { toBackup, fromBackup, nextNumber };
})(typeof window !== 'undefined' ? window : globalThis);
