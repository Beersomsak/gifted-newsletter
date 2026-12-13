(function (root) {
  'use strict';
  const NL = root.NL = root.NL || {};
  const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const SCHOOL = 'โรงเรียนกุดชุมวิทยาคม';

  function parse(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? { y: +m[1] + 543, m: +m[2], d: +m[3] } : null;
  }

  function formatThaiRange(from, to) {
    let a = parse(from), b = parse(to);
    if (!a) { a = b; b = null; }
    if (!a) return '';
    const full = p => `${p.d} ${MONTHS[p.m - 1]} ${p.y}`;
    if (!b || full(a) === full(b)) return full(a);
    if (a.y !== b.y) return `${full(a)} - ${full(b)}`;
    if (a.m !== b.m) return `${a.d} ${MONTHS[a.m - 1]} - ${full(b)}`;
    return `${a.d} - ${full(b)}`;
  }

  function draftBody(issue) {
    const get = k => (issue[k] || '').trim();
    const date = formatThaiRange(issue.dateFrom, issue.dateTo);
    const title = get('title'), director = get('director'), chair = get('chair');
    const lead = date ? `วันที่ ${date} ` : '';
    const out = [];

    if (chair && director) out.push(`${lead}${director} ผู้อำนวยการ${SCHOOL} มอบหมายให้ ${chair} เป็นประธานในพิธีเปิด ${title}`.trim());
    else if (chair) out.push(`${lead}${chair} เป็นประธานในพิธีเปิด ${title}`.trim());
    else if (title) out.push(`${lead}${SCHOOL}จัด ${title}`);

    const speakers = (issue.speakers || []).filter(s => (s.name || '').trim());
    if (speakers.length) {
      const list = speakers.map(s => (s.subject || '').trim()
        ? `${s.name.trim()} ติวรายวิชา${s.subject.trim()}` : s.name.trim());
      if (list.length > 1) list[list.length - 1] = 'และ' + list[list.length - 1];
      const sentence = (`โดยได้รับเกียรติจากวิทยากร ${speakers.length} ท่าน คือ ${list.join(' ')}`);
      // Keep it in the opening paragraph: a paragraph starting with "โดย" reads as a fragment.
      out.push(out.length ? `${out.pop()} ${sentence}` : sentence);
    }

    const tail = [];
    if (get('audience')) tail.push(`ผู้เข้าร่วมกิจกรรมคือ${get('audience')}`);
    if (get('objective')) tail.push(`เพื่อ${get('objective')}`);
    if (get('place')) tail.push(`ณ ${get('place')} ${SCHOOL}`);
    if (tail.length) out.push(tail.join(' '));
    return out.join('\n');
  }

  // null means the user has written their own text, which is left alone.
  function nextBody(current, lastDraft, issue) {
    if (current.trim() && current !== lastDraft) return null;
    return (issue.title || '').trim() ? draftBody(issue) : '';
  }

  Object.assign(NL, { formatThaiRange, draftBody, nextBody });
  if (typeof module !== 'undefined') module.exports = { formatThaiRange, draftBody, nextBody };
})(typeof window !== 'undefined' ? window : globalThis);
