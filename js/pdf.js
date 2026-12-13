(function (root) {
  'use strict';
  const NL = root.NL = root.NL || {};
  const A4 = '595.28 841.89';

  // One A4 page showing a full-page JPEG, so no PDF library is needed.
  function buildPdf(jpeg, width, height) {
    const chunks = [], offsets = [];
    let length = 0;
    const put = part => {
      const bytes = typeof part === 'string' ? Uint8Array.from(part, c => c.charCodeAt(0)) : part;
      chunks.push(bytes);
      length += bytes.length;
    };
    const object = (body, stream) => {
      offsets.push(length);
      put(`${offsets.length} 0 obj\n${body}\n`);
      if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); }
      put('endobj\n');
    };
    const draw = `q ${A4.replace(' ', ' 0 0 ')} 0 0 cm /Im0 Do Q`;

    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    object('<< /Type /Catalog /Pages 2 0 R >>');
    object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
    object(`<< /Length ${draw.length} >>`, draw);
    object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
    const xref = length;
    put(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
    offsets.forEach(offset => put(`${String(offset).padStart(10, '0')} 00000 n \n`));
    put(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    const out = new Uint8Array(length);
    let at = 0;
    for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
    return out;
  }

  Object.assign(NL, { buildPdf });
  if (typeof module !== 'undefined') module.exports = { buildPdf };
})(typeof window !== 'undefined' ? window : globalThis);
