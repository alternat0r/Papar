// Left pane: a thumbnail for every slide, with add, duplicate, delete and drag-to-reorder.
import { el, clone, uid } from '../core/util.js';
import { app } from '../core/app.js';
import { makeSlide, LAYOUTS } from '../core/model.js';
import { renderScaled } from '../core/render.js';
import { button, select, ribbonGroup } from '../core/ui.js';

const WIDTH = 148;
const side = document.querySelector('#side');
const list = el('div#thumbs', { role: 'listbox', 'aria-label': 'Slides' });
const count = el('div.thumb-count');
side.append(count, list, el('div.thumb-actions',
  button('New slide', () => addSlide(), { icon: 'plus', class: 'outline' })));

export function addSlide(layout) {
  app.flush();
  if (!app.doc) return;
  const at = app.slideIndex + 1;
  app.commit((d) => d.slides.splice(at, 0, makeSlide(layout || (d.slides.length ? 'content' : 'title'), d.width, d.height)));
  app.goto(at);
}

function duplicate(i) {
  app.flush();
  const copy = clone(app.doc.slides[i]);
  copy.id = uid();
  copy.objects.forEach((o) => (o.id = uid()));
  app.commit((d) => d.slides.splice(i + 1, 0, copy));
  app.goto(i + 1);
}

function remove(i) {
  app.flush();
  if (app.doc.slides.length === 1) return;
  app.commit((d) => {
    d.slides.splice(i, 1);
    const s = app.session();
    s.slide = Math.min(s.slide, d.slides.length - 1);
  });
}

function move(from, to) {
  if (from === to || to < 0 || to >= app.doc.slides.length) return;
  app.flush();
  const current = app.slide.id;
  app.commit((d) => {
    d.slides.splice(to, 0, ...d.slides.splice(from, 1));
    app.session().slide = d.slides.findIndex((s) => s.id === current);
  });
}

function item(slide, i) {
  const node = el('div.thumb', { role: 'option', tabIndex: 0, draggable: true, title: `Slide ${i + 1}` },
    el('span.num', String(i + 1)), renderScaled(slide, app.doc, WIDTH),
    el('div.tools',
      button('⧉', (e) => { e.stopPropagation(); duplicate(i); }, { title: 'Duplicate slide', class: 'mini' }),
      button('✕', (e) => { e.stopPropagation(); remove(i); }, { title: 'Delete slide', class: 'mini' })));
  node.dataset.id = slide.id;
  node.onclick = () => app.goto(i);
  node.onkeydown = (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (step && e.altKey) move(i, i + step);
    else if (step) app.goto(i + step);
    else if (e.key === 'Delete') remove(i);
    else if (e.key === 'Enter') app.goto(i);
    else return;
    e.preventDefault();
    e.stopPropagation();
    list.querySelector('[aria-selected="true"]')?.focus();
  };
  node.ondragstart = (e) => e.dataTransfer.setData('application/x-papar-slide', String(i));
  node.ondragover = (e) => e.dataTransfer.types.includes('application/x-papar-slide') && e.preventDefault();
  node.ondrop = (e) => {
    const from = e.dataTransfer.getData('application/x-papar-slide');
    if (from !== '') {
      e.preventDefault();
      move(Number(from), i);
    }
  };
  return node;
}

function mark() {
  [...list.children].forEach((n, i) => n.setAttribute('aria-selected', String(i === app.slideIndex)));
  list.children[app.slideIndex]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function draw() {
  if (!app.doc) return;
  const scroll = list.scrollTop;
  list.replaceChildren(...app.doc.slides.map(item));
  list.scrollTop = scroll;
  const n = app.doc.slides.length;
  count.textContent = `${n} slide${n === 1 ? '' : 's'}`;
  mark();
}

app.on('doc', draw);
app.on('change', draw);
app.on('slide', mark);

const layouts = select('New slide layout', [['', 'New slide…'], ...Object.entries(LAYOUTS)], (v) => {
  if (v) addSlide(v);
  layouts.value = '';
});
ribbonGroup('Home', 'Slides', [layouts, button('Duplicate slide', () => duplicate(app.slideIndex))], { order: 5 });
