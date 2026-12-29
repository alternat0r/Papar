// Draws a slide as DOM at its natural size; callers scale it with CSS transforms.
import { el } from './util.js';
import { toDOM } from './richtext.js';
import { parasText } from './model.js';

const renderers = {};
export const registerRenderer = (type, fn) => (renderers[type] = fn);

/** A paragraph container. `key` identifies the text for the editor. */
export function textElement(paras, key, placeholder) {
  const box = el('div.tx');
  box.dataset.edit = key;
  toDOM(paras, box);
  if (placeholder && !parasText(paras)) {
    box.classList.add('empty');
    box.dataset.placeholder = placeholder;
  }
  return box;
}

registerRenderer('text', (obj, doc, opts) => {
  const node = textElement(obj.paras, 'text', opts.interactive ? obj.placeholder : '');
  const wrap = el('div.body', { style: { justifyContent: { middle: 'center', bottom: 'flex-end' }[obj.valign] || 'flex-start' } }, node);
  if (obj.fill) wrap.style.background = obj.fill;
  if (obj.line) wrap.style.outline = `${obj.lineWidth || 1}px solid ${obj.line}`;
  return wrap;
});

export function renderObject(obj, doc, opts = {}) {
  const node = el('div.obj', {
    style: {
      left: obj.x + 'px', top: obj.y + 'px', width: obj.w + 'px', height: obj.h + 'px',
      transform: obj.rot ? `rotate(${obj.rot}deg)` : '',
    },
  });
  node.dataset.id = obj.id;
  node.dataset.type = obj.type;
  const content = renderers[obj.type]?.(obj, doc, opts);
  if (content) node.append(content);
  return node;
}

export function renderSlide(slide, doc, opts = {}) {
  const node = el('div.slide', { style: { width: doc.width + 'px', height: doc.height + 'px', background: slide.bg || '#fff' } });
  for (const obj of slide.objects) node.append(renderObject(obj, doc, opts));
  return node;
}

/** A slide scaled to `width` px, wrapped so it takes up only the scaled size. */
export function renderScaled(slide, doc, width) {
  const scale = width / doc.width;
  const inner = renderSlide(slide, doc);
  inner.style.transform = `scale(${scale})`;
  return el('div.scaled', { style: { width: width + 'px', height: doc.height * scale + 'px' } }, inner);
}
