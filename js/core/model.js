import { uid } from './util.js';

// Slide coordinates are CSS pixels at 96 dpi, so 1px = 9525 EMU in .pptx.
export const EMU = 9525;
export const A4 = { width: 10692000 / EMU, height: 7560000 / EMU }; // 297 x 210 mm

export const isA4 = (d) =>
  Math.abs(Math.max(d.width, d.height) - A4.width) < 1 && Math.abs(Math.min(d.width, d.height) - A4.height) < 1;

export const run = (t, extra) => ({ t, ...extra });
export const para = (text = '', extra = {}, runExtra = {}) => ({ align: 'left', ...extra, runs: [run(text, runExtra)] });

export function textBox(x, y, w, h, opts = {}) {
  const { text = '', size = 18, align = 'left', bold, color, placeholder, valign = 'top', bullet } = opts;
  return {
    id: uid(), type: 'text', x, y, w, h, rot: 0, valign, placeholder,
    paras: [para(text, { align, bullet }, { size, b: bold, color })],
  };
}

export const LAYOUTS = {
  title: 'Title slide',
  content: 'Title and content',
  section: 'Section header',
  two: 'Two columns',
  comparison: 'Comparison',
  caption: 'Content with caption',
  heading: 'Title only',
  blank: 'Blank',
};

export function makeSlide(layout = 'blank', width = A4.width, height = A4.height) {
  const m = width * 0.07;
  const inner = width - m * 2;
  const half = inner / 2 - 12;
  const right = m + inner / 2 + 12;
  const heading = () => textBox(m, height * 0.06, inner, height * 0.14, { size: 32, bold: true, valign: 'middle', placeholder: 'Click to add title' });
  const body = (x, w, y = 0.24, h = 0.66) => textBox(x, height * y, w, height * h, { size: 20, placeholder: 'Click to add text', bullet: 'bullet' });
  const label = (x) => textBox(x, height * 0.23, half, height * 0.09, { size: 22, bold: true, valign: 'bottom', placeholder: 'Click to add heading' });
  const objects = {
    title: () => [
      textBox(m, height * 0.27, inner, height * 0.24, { size: 44, bold: true, align: 'center', valign: 'bottom', placeholder: 'Click to add title' }),
      textBox(m, height * 0.54, inner, height * 0.14, { size: 22, align: 'center', placeholder: 'Click to add subtitle' }),
    ],
    content: () => [heading(), body(m, inner)],
    section: () => [
      textBox(m, height * 0.36, inner, height * 0.26, { size: 40, bold: true, valign: 'bottom', placeholder: 'Click to add section title' }),
      textBox(m, height * 0.65, inner, height * 0.14, { size: 20, placeholder: 'Click to add description' }),
    ],
    two: () => [heading(), body(m, half), body(right, half)],
    comparison: () => [heading(), label(m), label(right), body(m, half, 0.34, 0.56), body(right, half, 0.34, 0.56)],
    caption: () => [
      textBox(m, height * 0.1, inner * 0.34, height * 0.24, { size: 28, bold: true, valign: 'bottom', placeholder: 'Click to add title' }),
      textBox(m, height * 0.38, inner * 0.34, height * 0.5, { size: 16, placeholder: 'Click to add caption' }),
      body(m + inner * 0.4, inner * 0.6, 0.1, 0.8),
    ],
    heading: () => [heading()],
    blank: () => [],
  }[layout]();
  return { id: uid(), layout, bg: '#ffffff', notes: '', transition: 'none', objects };
}

export function newDoc(name = 'Untitled') {
  return {
    id: uid(), name, width: A4.width, height: A4.height,
    media: {}, // id -> data URL, kept out of undo snapshots
    slides: [makeSlide('title')],
  };
}

export const addMedia = (doc, dataURL) => {
  const found = Object.keys(doc.media).find((k) => doc.media[k] === dataURL);
  if (found) return found;
  const id = 'm' + uid();
  doc.media[id] = dataURL;
  return id;
};

/** Speaker notes are paragraphs; older documents stored them as one plain string. */
export const notesParas = (slide, size = 12) =>
  Array.isArray(slide?.notes) ? slide.notes : String(slide?.notes || '').split('\n').map((line) => para(line, {}, { size }));

export const paraText = (p) => p.runs.map((r) => r.t).join('');
export const parasText = (paras) => (paras || []).map(paraText).join('\n');
