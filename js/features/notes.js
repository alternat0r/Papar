// Speaker notes under each slide: formatted text, with an adjustable height.
import { el, debounce } from '../core/util.js';
import { app } from '../core/app.js';
import { notesParas, parasText } from '../core/model.js';
import { toDOM, fromDOM } from '../core/richtext.js';
import { button, colorPicker } from '../core/ui.js';

export const NOTES_SIZE = 12;
const BASE = [{ runs: [{ size: NOTES_SIZE }] }];

const main = document.querySelector('#main');
const area = document.querySelector('#notesArea');
const box = el('div.notes.tx', { role: 'textbox', spellcheck: true });
box.contentEditable = 'true';
box.setAttribute('aria-multiline', 'true');
box.setAttribute('aria-label', 'Speaker notes');
box.dataset.placeholder = 'Speaker notes for this slide…';

// ----- saving -----
let owner = null; // slide being typed on
let before = null; // document before this round of typing
let saved = null; // last text selection, restored after using a colour picker

const value = () => {
  const paras = fromDOM(box, BASE);
  return parasText(paras).trim() || paras.some((p) => p.bullet) ? paras : '';
};
const markEmpty = () => box.classList.toggle('empty', !box.textContent && !box.querySelector('[data-bullet]'));

function commit() {
  later.cancel();
  if (!owner || box.dataset.shown === box.innerHTML) return;
  box.dataset.shown = box.innerHTML;
  const next = value();
  if (JSON.stringify(next) === JSON.stringify(owner.notes)) return;
  app.checkpoint(before);
  owner.notes = next;
  before = app.snapshot();
  app.changed();
}
const later = debounce(commit, 600);

function fill() {
  if (area.contains(document.activeElement) && owner === app.slide) return;
  toDOM(notesParas(app.slide, NOTES_SIZE), box);
  box.dataset.shown = box.innerHTML;
  owner = null;
  saved = null;
  markEmpty();
}
for (const e of ['slide', 'editorShown', 'change']) app.on(e, fill);

function begin() {
  if (owner === app.slide) return;
  owner = app.slide;
  before = app.snapshot();
}
box.addEventListener('focus', begin);
area.addEventListener('focusout', (e) => {
  // Moving to the notes toolbar is still editing the notes.
  if (area.contains(e.relatedTarget)) return;
  commit();
  owner = null;
});
// Make sure typing reaches the document before saving, switching slide and the like.
app.on('ready', () => {
  const flush = app.flush;
  app.flush = () => {
    commit();
    flush();
  };
});

function renumber() {
  let n = 0;
  for (const line of box.children) {
    n = line.dataset.bullet === 'number' ? n + 1 : 0;
    if (n) line.dataset.num = n + '.';
  }
}
box.addEventListener('input', () => {
  begin();
  renumber();
  markEmpty();
  later();
});
box.addEventListener('paste', (e) => {
  e.preventDefault();
  e.stopPropagation(); // never add a picture to the slide from here
  document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
});
box.addEventListener('drop', (e) => e.preventDefault());

// ----- formatting -----
document.addEventListener('selectionchange', () => {
  const sel = getSelection();
  if (sel.rangeCount && box.contains(sel.anchorNode)) saved = sel.getRangeAt(0).cloneRange();
});
function restore() {
  box.focus({ preventScroll: true });
  if (!saved) return;
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(saved);
}
function exec(command, arg) {
  restore();
  document.execCommand('styleWithCSS', false, true);
  document.execCommand(command, false, arg);
  later();
}
function list(kind) {
  restore();
  // Text typed into an emptied box has no line wrapper yet.
  if ([...box.childNodes].some((n) => !n.classList?.contains('p'))) {
    toDOM(fromDOM(box, BASE), box);
    saved = null;
  }
  const lines = [...box.children];
  const hit = saved ? lines.filter((l) => saved.intersectsNode(l)) : [];
  const chosen = hit.length ? hit : lines;
  const off = chosen.every((l) => l.dataset.bullet === kind);
  chosen.forEach((l) => (off ? delete l.dataset.bullet : (l.dataset.bullet = kind)));
  renumber();
  markEmpty();
  later();
}

const tools = el('div.notes-tools', { role: 'toolbar' },
  button('B', () => exec('bold'), { title: 'Bold notes (Ctrl+B)', class: 'fmt-b' }),
  button('I', () => exec('italic'), { title: 'Italic notes (Ctrl+I)', class: 'fmt-i' }),
  button('U', () => exec('underline'), { title: 'Underline notes (Ctrl+U)', class: 'fmt-u' }),
  button('S', () => exec('strikeThrough'), { title: 'Strikethrough notes', class: 'fmt-s' }),
  button('• List', () => list('bullet'), { title: 'Bulleted list in notes' }),
  button('1. List', () => list('number'), { title: 'Numbered list in notes' }),
  colorPicker('Text', '#800000', (v) => exec('foreColor', v)),
  colorPicker('Marker', '#ffe066', (v) => exec('hiliteColor', v)),
  button('Clear', () => exec('removeFormat'), { title: 'Remove formatting from the selected notes', class: 'compact' }));

// ----- height -----
// A handle along the top edge changes the height; the choice is remembered.
const DEFAULT_HEIGHT = 56;
const MIN_HEIGHT = 32;
const handle = el('div.notes-handle', { role: 'separator', tabIndex: 0, title: 'Drag to resize notes (double-click to reset)' });
handle.setAttribute('aria-orientation', 'horizontal');
handle.setAttribute('aria-label', 'Notes height');
let wanted = Number(localStorage.getItem('papar-notes-height')) || DEFAULT_HEIGHT;

// Always leave some of the slide in view.
const maxHeight = () => (main.clientHeight ? Math.max(MIN_HEIGHT, main.clientHeight - 190) : Infinity);
function setHeight(px, remember = true) {
  const height = Math.round(Math.min(maxHeight(), Math.max(MIN_HEIGHT, px)));
  box.style.height = height + 'px';
  handle.setAttribute('aria-valuenow', String(height));
  if (!remember) return;
  wanted = height;
  localStorage.setItem('papar-notes-height', String(height));
}

handle.onpointerdown = (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  const start = box.offsetHeight;
  handle.setPointerCapture(e.pointerId);
  handle.classList.add('dragging');
  handle.onpointermove = (ev) => setHeight(start + e.clientY - ev.clientY);
  handle.onlostpointercapture = () => {
    handle.onpointermove = null;
    handle.classList.remove('dragging');
  };
};
handle.ondblclick = () => setHeight(DEFAULT_HEIGHT);
handle.onkeydown = (e) => {
  const step = e.shiftKey ? 80 : 20;
  const next = { ArrowUp: box.offsetHeight + step, ArrowDown: box.offsetHeight - step, Home: MIN_HEIGHT, End: maxHeight() }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  e.stopPropagation(); // arrows here must not change slide
  setHeight(next);
};

area.append(handle, tools, box);
setHeight(wanted, false);
// A smaller window squeezes the box without forgetting the preferred height.
new ResizeObserver(() => main.clientHeight && setHeight(wanted, false)).observe(main);
