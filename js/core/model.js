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
  two: 'Two columns',
  heading: 'Title only',
  blank: 'Blank',
};

export function makeSlide(layout = 'blank', width = A4.width, height = A4.height) {
  const m = width * 0.07;
  const inner = width - m * 2;
  const heading = () => textBox(m, height * 0.06, inner, height * 0.14, { size: 32, bold: true, valign: 'middle', placeholder: 'Click to add title' });
  const body = (x, w) => textBox(x, height * 0.24, w, height * 0.66, { size: 20, placeholder: 'Click to add text', bullet: 'bullet' });
  const objects = {
    title: () => [
      textBox(m, height * 0.27, inner, height * 0.24, { size: 44, bold: true, align: 'center', valign: 'bottom', placeholder: 'Click to add title' }),
      textBox(m, height * 0.54, inner, height * 0.14, { size: 22, align: 'center', placeholder: 'Click to add subtitle' }),
    ],
    content: () => [heading(), body(m, inner)],
    two: () => [heading(), body(m, inner / 2 - 12), body(m + inner / 2 + 12, inner / 2 - 12)],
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

export const paraText = (p) => p.runs.map((r) => r.t).join('');
export const parasText = (paras) => (paras || []).map(paraText).join('\n');
