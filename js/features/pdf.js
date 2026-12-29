// Save as PDF, with an optional password and watermark.
import { el, download } from '../core/util.js';
import { app } from '../core/app.js';
import { buildPDF } from '../core/pdf.js';
import { button, dialog, headerButton, ribbonGroup, toast } from '../core/ui.js';
import { slideToCanvas, printSlides } from './export.js';

const OPACITY = { light: 0.12, medium: 0.25, strong: 0.45 };
const COLORS = { grey: '#666666', maroon: '#800000', black: '#000000', white: '#ffffff' };
let lastMark = { text: '', style: 'diagonal', strength: 'medium', color: 'grey' };

/** Paint the watermark over a slide-sized canvas. */
export function drawWatermark(canvas, { text, style, strength, color }) {
  if (!text.trim()) return canvas;
  const g = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const font = (px) => (g.font = `700 ${px}px "Segoe UI", Arial, sans-serif`);
  g.save();
  g.globalAlpha = OPACITY[strength];
  g.fillStyle = COLORS[color];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  /** Largest size up to `px` at which the text is no wider than `max`. */
  const fit = (px, max) => {
    font(px);
    font(Math.min(px, (px * max) / g.measureText(text).width));
  };
  if (style === 'diagonal') {
    const angle = Math.atan2(h, w);
    g.translate(w / 2, h / 2);
    g.rotate(-angle);
    fit(h * 0.2, Math.hypot(w, h) * 0.75);
    g.fillText(text, 0, 0);
  } else if (style === 'tiled') {
    fit(h * 0.05, w * 0.6);
    const stepX = g.measureText(text).width + h * 0.12;
    const stepY = h * 0.2;
    const reach = Math.hypot(w, h) / 2;
    g.translate(w / 2, h / 2);
    g.rotate(-Math.PI / 6);
    for (let y = -reach, row = 0; y <= reach; y += stepY, row++) {
      for (let x = -reach - (row % 2) * (stepX / 2); x <= reach + stepX; x += stepX) g.fillText(text, x, y);
    }
  } else {
    fit(h * 0.04, w * 0.8);
    g.textAlign = 'right';
    g.fillText(text, w - h * 0.03, h - h * 0.045);
  }
  g.restore();
  return canvas;
}

async function save({ password, mark }) {
  const doc = app.doc;
  toast('Making the PDF…');
  try {
    const pages = [];
    for (const slide of doc.slides) {
      const canvas = drawWatermark(await slideToCanvas(slide, doc, 2), mark);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
      pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), pixelWidth: canvas.width, pixelHeight: canvas.height });
    }
    const pdf = await buildPDF({ pages, width: doc.width * 0.75, height: doc.height * 0.75, title: doc.name, password });
    download(pdf, doc.name.replace(/[\\/:*?"<>|]+/g, '_') + '.pdf');
    toast(password ? 'Password-protected PDF saved to your downloads.' : 'PDF saved to your downloads.');
  } catch (err) {
    console.error(err);
    toast('This browser could not build the PDF. Use “Print” in the same window instead.', 'error');
  }
}

export async function savePDFDialog() {
  if (!app.doc) return;
  app.flush();
  const doc = app.doc;
  const text = el('input', { type: 'text', id: 'wmText', value: lastMark.text, placeholder: 'e.g. CONFIDENTIAL', maxLength: 60 });
  const pick = (id, options, value) => el('select', { id }, options.map(([v, label]) => el('option', { value: v, selected: v === value }, label)));
  const style = pick('wmStyle', [['diagonal', 'Diagonal across'], ['tiled', 'Repeated'], ['corner', 'Bottom corner']], lastMark.style);
  const strength = pick('wmStrength', [['light', 'Light'], ['medium', 'Medium'], ['strong', 'Strong']], lastMark.strength);
  const color = pick('wmColor', [['grey', 'Grey'], ['maroon', 'Maroon'], ['black', 'Black'], ['white', 'White']], lastMark.color);
  const pass = el('input', { type: 'password', id: 'pdfPass', autocomplete: 'new-password', placeholder: 'Leave empty for none' });
  const again = el('input', { type: 'password', id: 'pdfPass2', autocomplete: 'new-password', placeholder: 'Type it again' });
  const reveal = el('input', { type: 'checkbox', onchange: () => (pass.type = again.type = reveal.checked ? 'text' : 'password') });
  const error = el('p.pdf-error', { role: 'alert' });
  const preview = el('div.pdf-preview');
  const mark = () => (lastMark = { text: text.value, style: style.value, strength: strength.value, color: color.value });

  let base = null;
  const paint = () => {
    if (!base) return;
    const canvas = el('canvas', { width: base.width, height: base.height });
    canvas.getContext('2d').drawImage(base, 0, 0);
    preview.replaceChildren(drawWatermark(canvas, mark()));
  };
  slideToCanvas(app.slide, doc, 420 / doc.width).then((c) => ((base = c), paint())).catch(() => preview.remove());
  for (const control of [text, style, strength, color]) control.addEventListener('input', paint);

  pass.oninput = again.oninput = () => (error.textContent = '');

  const choice = await dialog('Save as PDF', (close) => {
    const check = () => {
      if (pass.value !== again.value) {
        error.textContent = 'The two passwords do not match.';
        again.focus();
        return;
      }
      close('save');
    };
    return el('div.pdf-form',
      preview,
      el('fieldset', el('legend', 'Watermark'),
        el('label', 'Text', text),
        el('div.row', el('label', 'Layout', style), el('label', 'Strength', strength), el('label', 'Colour', color))),
      el('fieldset', el('legend', 'Password'),
        el('label', 'Password to open the PDF', pass),
        el('label', 'Confirm password', again),
        el('label.inline', reveal, 'Show password'),
        el('p.muted', 'Encrypted with AES-256. There is no way to recover a forgotten password.')),
      error,
      el('div.pdf-actions',
        button('Print', () => close('print'), { title: 'Use the print dialog: keeps text selectable, but cannot set a password' }),
        el('span.spacer'),
        button('Cancel', () => close()),
        button('Save PDF', check, { class: 'primary' })));
  });

  if (!choice) return;
  const chosen = mark();
  if (choice === 'save') return save({ password: pass.value, mark: chosen });
  if (pass.value) toast('Printing cannot set a password. Use “Save PDF” for that.', 'error');
  let overlay = null;
  if (chosen.text.trim()) overlay = drawWatermark(el('canvas', { width: doc.width * 2, height: doc.height * 2 }), chosen).toDataURL();
  printSlides(overlay);
}

headerButton('editor', button('PDF', savePDFDialog, { icon: 'pdf', title: 'Save as PDF with password or watermark (Ctrl+P)' }), 4);
ribbonGroup('View', 'PDF', [button('Save as PDF', savePDFDialog)], { order: 1.5 });
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'p' && !document.querySelector('#editor').hidden) {
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) savePDFDialog();
  }
});
