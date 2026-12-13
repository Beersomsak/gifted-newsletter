(function (root) {
  'use strict';
  const NL = root.NL = root.NL || {};
  // Leelawadee UI on Windows; the others are the Thai system fonts of macOS, iOS and Android.
  const FONT = '"Leelawadee UI", "Leelawadee", "Thonburi", "Sukhumvit Set", "Noto Sans Thai", sans-serif';
  const TEAL = '#0f6b5f', MAROON = '#9e3d3b', YELLOW = '#fbb300';
  const WIDTH = 1414, HEIGHT = 2000, SCALE = 2;

  const font = (size, weight) => `${weight === 'bold' ? 700 : 400} ${size}px ${FONT}`;

  let template;
  function loadTemplate() {
    template = template || new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('โหลด template ไม่ได้'));
      img.src = NL.TEMPLATE_DATA_URL;
    });
    return template;
  }

  function flower(ctx, x, y, r) {
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const px = x + Math.cos(a) * r * 0.68, py = y + Math.sin(a) * r * 0.68;
      ctx.moveTo(px + r * 0.34, py);
      ctx.arc(px, py, r * 0.34, 0, Math.PI * 2);
    }
    ctx.moveTo(x + r * 0.75, y);
    ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPhoto(ctx, img, cell) {
    const scale = Math.max(cell.w / img.width, cell.h / img.height);
    const sw = cell.w / scale, sh = cell.h / scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cell.x, cell.y, cell.w, cell.h, Math.min(28, cell.h / 4));
    ctx.clip();
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, cell.x, cell.y, cell.w, cell.h);
    ctx.restore();
  }

  async function renderPage(ctx, issue, images) {
    const background = await loadTemplate();
    const measureAt = (text, size, weight) => { ctx.font = font(size, weight); return ctx.measureText(text).width; };
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.textBaseline = 'alphabetic';
    const plan = NL.planPage(issue, measureAt);
    ctx.drawImage(background, 0, 0, WIDTH, HEIGHT);

    const text = (value, x, y, size, color, weight) => {
      ctx.font = font(size, weight);
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    };

    const date = NL.formatThaiRange(issue.dateFrom, issue.dateTo);
    const issueLine = [issue.number && `ฉบับที่ ${issue.number}`, date && `วันที่ ${date}`].filter(Boolean).join(' ');
    text(issueLine, 137, 285, 32, '#ffffff', 'normal');

    if (plan.heading.lines.length) flower(ctx, 92, 416, 40);
    plan.heading.lines.forEach((line, i) => text(line, 168, plan.heading.y + i * plan.heading.lineHeight, 29, TEAL, 'bold'));
    plan.body.lines.forEach((line, i) =>
      text(line.text, 40 + line.indent, plan.body.y + i * plan.body.lineHeight, plan.body.size, MAROON, 'normal'));

    if (plan.cells.length) {
      flower(ctx, 56, plan.galleryTitleY - 11, 15);
      text('ประมวลภาพกิจกรรม', 80, plan.galleryTitleY, 30, MAROON, 'bold');
      plan.cells.forEach((cell, i) => {
        const img = images.get(issue.photos[i].id);
        if (img) drawPhoto(ctx, img, cell);
      });
    }
    return plan.warnings;
  }

  Object.assign(NL, { renderPage });
})(window);
