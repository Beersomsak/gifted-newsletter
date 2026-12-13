(function (root) {
  'use strict';
  const NL = root.NL = root.NL || {};
  const LONG_EDGE = 1600;

  function dHash(gray) {
    let bits = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) bits += gray[r * 9 + c + 1] > gray[r * 9 + c] ? '1' : '0';
    }
    return bits;
  }

  function findDuplicates(photos) {
    const pairs = [];
    for (let i = 0; i < photos.length; i++) {
      for (let j = i + 1; j < photos.length; j++) {
        let distance = 0;
        for (let k = 0; k < 64; k++) if (photos[i].hash[k] !== photos[j].hash[k]) distance++;
        if (distance <= 5) pairs.push([i, j]);
      }
    }
    return pairs;
  }

  function canvasOf(source, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    return c;
  }

  async function loadPhoto(file) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      throw new Error(`เปิดรูปไม่ได้: ${file.name}`);
    }
    const scale = Math.min(1, LONG_EDGE / Math.max(bitmap.width, bitmap.height));
    const full = canvasOf(bitmap, Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
    const rgba = canvasOf(full, 9, 8).getContext('2d').getImageData(0, 0, 9, 8).data;
    const gray = Uint8Array.from({ length: 72 }, (_, i) =>
      0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
    bitmap.close();
    return { id: crypto.randomUUID(), name: file.name, dataUrl: full.toDataURL('image/jpeg', 0.88), hash: dHash(gray) };
  }

  Object.assign(NL, { dHash, findDuplicates, loadPhoto });
  if (typeof module !== 'undefined') module.exports = { dHash, findDuplicates };
})(typeof window !== 'undefined' ? window : globalThis);
