// Printing, and pictures of slides: canvas rendering and PNG export.
import { el, download, loadImage } from '../core/util.js';
import { app } from '../core/app.js';
import { renderSlide } from '../core/render.js';
import { button, ribbonGroup, toast } from '../core/ui.js';

/** Print through the browser. `watermark` is an optional transparent picture laid over each page. */
export function printSlides(watermark) {
  if (!app.doc) return;
  app.flush();
  const doc = app.doc;
  const mm = (v) => ((v * 25.4) / 96).toFixed(2) + 'mm';
  const host = el('div#printHost', doc.slides.map((s) => el('div.print-page', { style: { width: doc.width + 'px', height: doc.height + 'px', position: 'relative' } },
    renderSlide(s, doc),
    watermark ? el('img', { src: watermark, alt: '', style: { position: 'absolute', inset: '0', width: '100%', height: '100%' } }) : null)));
  const page = el('style', `@page { size: ${mm(doc.width)} ${mm(doc.height)}; margin: 0; }
    #printHost { display: none; }
    @media print {
      body > *:not(#printHost) { display: none !important; }
      html, body { height: auto; background: none; }
      #printHost { display: block; }
      .print-page { overflow: hidden; break-after: page; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .print-page:last-child { break-after: auto; }
      .print-page * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }`);
  document.body.append(host, page);
  const clean = () => {
    host.remove();
    page.remove();
    window.removeEventListener('afterprint', clean);
  };
  window.addEventListener('afterprint', clean);
  toast('In the print dialog, choose “Save as PDF”.');
  setTimeout(() => window.print(), 100);
}

/** Draw one slide to a canvas by embedding its HTML in an SVG image. */
export async function slideToCanvas(slide, doc, scale = 2) {
  const css = await (await fetch('css/slide.css')).text();
  const node = renderSlide(slide, doc);
  const markup = new XMLSerializer().serializeToString(node);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.width * scale}" height="${doc.height * scale}" viewBox="0 0 ${doc.width} ${doc.height}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${css.replace(/</g, '')}</style>${markup}</div></foreignObject></svg>`;
  const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  await img.decode();
  const canvas = el('canvas', { width: Math.round(doc.width * scale), height: Math.round(doc.height * scale) });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function slideToPNG(slide, doc, scale = 2) {
  const canvas = await slideToCanvas(slide, doc, scale);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('No image produced'))), 'image/png'));
}

async function exportPNG(all) {
  if (!app.doc) return;
  app.flush();
  const doc = app.doc;
  try {
    if (!all) return download(await slideToPNG(app.slide, doc), `${doc.name} - slide ${app.slideIndex + 1}.png`);
    toast('Drawing all slides…');
    const zip = new window.JSZip();
    for (const [i, s] of doc.slides.entries()) zip.file(`slide ${String(i + 1).padStart(3, '0')}.png`, await slideToPNG(s, doc));
    download(await zip.generateAsync({ type: 'blob' }), `${doc.name} - slides.zip`);
  } catch (err) {
    console.error(err);
    toast('This browser could not export pictures. Use PDF export instead.', 'error');
  }
}

ribbonGroup('View', 'Export', [
  button('PNG (this slide)', () => exportPNG(false)),
  button('PNG (all, .zip)', () => exportPNG(true)),
], { order: 2 });
