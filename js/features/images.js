// Insert pictures and crop them. Cropping is non-destructive and can be redone at any time.
import { el, uid, clamp, readDataURL, loadImage } from '../core/util.js';
import { app } from '../core/app.js';
import { addMedia } from '../core/model.js';
import { registerRenderer } from '../core/render.js';
import { button, dialog, ribbonGroup, setTab, toast } from '../core/ui.js';

const NO_CROP = { l: 0, t: 0, r: 0, b: 0 };

registerRenderer('image', (obj, doc) => {
  const c = obj.crop || NO_CROP;
  const w = 100 / (1 - c.l - c.r);
  const h = 100 / (1 - c.t - c.b);
  return el('div', { style: { position: 'absolute', inset: '0', overflow: 'hidden' } },
    el('img', {
      src: doc.media[obj.media] || '', alt: obj.alt || '', draggable: false,
      style: { position: 'absolute', maxWidth: 'none', width: w + '%', height: h + '%', left: -c.l * w + '%', top: -c.t * h + '%' },
    }));
});

/** PowerPoint reads PNG, JPEG and GIF reliably, so other formats are converted to PNG. */
async function toSupported(file) {
  let data = await readDataURL(file);
  const img = await loadImage(data);
  if (!/^data:image\/(png|jpeg|gif);/.test(data)) {
    const canvas = el('canvas', { width: img.naturalWidth || 800, height: img.naturalHeight || 600 });
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    data = canvas.toDataURL('image/png');
  }
  return { data, w: img.naturalWidth || 800, h: img.naturalHeight || 600 };
}

export async function insertImage(file) {
  if (!app.doc) return;
  if (!file.type.startsWith('image/')) return toast('That file is not an image.', 'error');
  try {
    for (const guard of app.fileGuards) if (!(await guard(file))) return;
    const { data, w, h } = await toSupported(file);
    const k = Math.min(1, (app.doc.width * 0.6) / w, (app.doc.height * 0.6) / h);
    app.flush();
    const media = addMedia(app.doc, data);
    app.addObject({ id: uid(), type: 'image', media, alt: file.name, rot: 0, crop: { ...NO_CROP }, w: w * k, h: h * k, x: (app.doc.width - w * k) / 2, y: (app.doc.height - h * k) / 2 });
    setTab('Picture');
  } catch (err) {
    toast(err.message, 'error');
  }
}

const current = () => (app.selected.length === 1 && app.selected[0].type === 'image' ? app.selected[0] : null);

async function openCrop() {
  const obj = current();
  if (!obj) return;
  const rect = { ...(obj.crop || NO_CROP) };
  const img = el('img', { src: app.doc.media[obj.media], alt: 'Picture being cropped', draggable: false });
  const box = el('div.crop-box', ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => {
    const node = el('div.handle.' + h);
    node.dataset.h = h;
    return node;
  }));
  const area = el('div.crop-area', img, box);
  const paint = () => Object.assign(box.style, { left: rect.l * 100 + '%', top: rect.t * 100 + '%', right: rect.r * 100 + '%', bottom: rect.b * 100 + '%' });

  box.onpointerdown = (e) => {
    e.preventDefault();
    const handle = e.target.dataset.h;
    const start = { ...rect };
    const size = area.getBoundingClientRect();
    box.setPointerCapture(e.pointerId);
    box.onpointermove = (ev) => {
      let dx = (ev.clientX - e.clientX) / size.width;
      let dy = (ev.clientY - e.clientY) / size.height;
      if (!handle) {
        // Dragging inside the frame moves it without resizing.
        dx = clamp(dx, -start.l, start.r);
        dy = clamp(dy, -start.t, start.b);
        Object.assign(rect, { l: start.l + dx, r: start.r - dx, t: start.t + dy, b: start.b - dy });
      } else {
        if (handle.includes('w')) rect.l = clamp(start.l + dx, 0, 0.95 - rect.r);
        if (handle.includes('e')) rect.r = clamp(start.r - dx, 0, 0.95 - rect.l);
        if (handle.includes('n')) rect.t = clamp(start.t + dy, 0, 0.95 - rect.b);
        if (handle.includes('s')) rect.b = clamp(start.b - dy, 0, 0.95 - rect.t);
      }
      paint();
    };
    box.onpointerup = () => (box.onpointermove = null);
  };
  paint();

  const ratios = el('div.row', el('span.muted', 'Shape:'), [['Free', 0], ['1:1', 1], ['4:3', 4 / 3], ['16:9', 16 / 9]].map(([label, ratio]) =>
    button(label, () => {
      Object.assign(rect, NO_CROP);
      const actual = img.naturalWidth / img.naturalHeight;
      if (ratio && actual > ratio) rect.l = rect.r = (1 - ratio / actual) / 2;
      else if (ratio) rect.t = rect.b = (1 - actual / ratio) / 2;
      paint();
    }, { class: 'outline' })));

  const ok = await dialog('Crop picture', el('div', el('div.crop-stage', area), ratios),
    [{ label: 'Cancel', value: false }, { label: 'Apply crop', value: true, primary: true }]);
  if (!ok) return;
  const old = obj.crop || NO_CROP;
  app.commit(() => {
    // Keep the on-screen scale of the picture: the frame shrinks or grows with the crop.
    const fullW = obj.w / (1 - old.l - old.r);
    const fullH = obj.h / (1 - old.t - old.b);
    obj.x += (rect.l - old.l) * fullW;
    obj.y += (rect.t - old.t) * fullH;
    obj.w = fullW * (1 - rect.l - rect.r);
    obj.h = fullH * (1 - rect.t - rect.b);
    obj.crop = rect;
  });
}

const picker = el('input', { type: 'file', accept: 'image/*', hidden: true, id: 'imageInput' });
picker.onchange = async () => {
  if (picker.files[0]) await insertImage(picker.files[0]);
  picker.value = '';
};
document.body.append(picker);

ribbonGroup('Insert', 'Images', [button('Picture', () => picker.click())], { order: 5 });
ribbonGroup('Picture', 'Picture', [
  button('Crop', openCrop),
  button('Reset crop', () => app.updateSelected((o) => {
    const c = o.crop || NO_CROP;
    const fullW = o.w / (1 - c.l - c.r);
    const fullH = o.h / (1 - c.t - c.b);
    Object.assign(o, { x: o.x - c.l * fullW, y: o.y - c.t * fullH, w: fullW, h: fullH, crop: { ...NO_CROP } });
  })),
  button('Fill slide', () => app.updateSelected((o) => Object.assign(o, { x: 0, y: 0, w: app.doc.width, h: app.doc.height, rot: 0 }))),
], { when: () => !!current() });

// Crop on double-click, and accept pictures pasted from the clipboard.
document.querySelector('#stage').addEventListener('dblclick', (e) => e.target.closest('.obj[data-type="image"]') && openCrop());
document.addEventListener('paste', (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
  if (file && app.doc && !document.querySelector('#editor').hidden) {
    e.preventDefault();
    insertImage(file);
  }
});
