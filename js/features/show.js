// Full-screen slide show with transitions, presenter notes, and speaker notes editing.
import { el, debounce } from '../core/util.js';
import { app } from '../core/app.js';
import { renderSlide } from '../core/render.js';
import { button, select, headerButton, ribbonGroup } from '../core/ui.js';

// ----- speaker notes under the slide -----
const notes = el('textarea.notes', { placeholder: 'Speaker notes for this slide…' });
notes.setAttribute('aria-label', 'Speaker notes');

// A handle along the top edge changes the height; the choice is remembered.
const DEFAULT_HEIGHT = 56;
const MIN_HEIGHT = 32;
const main = document.querySelector('#main');
const handle = el('div.notes-handle', { role: 'separator', tabIndex: 0, title: 'Drag to resize notes (double-click to reset)' });
handle.setAttribute('aria-orientation', 'horizontal');
handle.setAttribute('aria-label', 'Notes height');
let wanted = Number(localStorage.getItem('papar-notes-height')) || DEFAULT_HEIGHT;

// Always leave some of the slide in view.
const maxHeight = () => (main.clientHeight ? Math.max(MIN_HEIGHT, main.clientHeight - 160) : Infinity);
function setHeight(px, remember = true) {
  const height = Math.round(Math.min(maxHeight(), Math.max(MIN_HEIGHT, px)));
  notes.style.height = height + 'px';
  handle.setAttribute('aria-valuenow', String(height));
  if (!remember) return;
  wanted = height;
  localStorage.setItem('papar-notes-height', String(height));
}

handle.onpointerdown = (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  const start = notes.offsetHeight;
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
  const next = { ArrowUp: notes.offsetHeight + step, ArrowDown: notes.offsetHeight - step, Home: MIN_HEIGHT, End: maxHeight() }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  e.stopPropagation(); // arrows here must not change slide
  setHeight(next);
};
document.querySelector('#notesArea').append(handle, notes);
setHeight(wanted, false);
// A smaller window squeezes the box without forgetting the preferred height.
new ResizeObserver(() => main.clientHeight && setHeight(wanted, false)).observe(main);
let before = null;
let owner = null;
notes.onfocus = () => {
  before = app.snapshot();
  owner = app.slide;
};
const commitNotes = () => {
  if (!owner || owner.notes === notes.value) return;
  app.checkpoint(before);
  owner.notes = notes.value;
  before = app.snapshot();
  app.session().unsaved = true;
  app.emit('notes');
  app.emit('change', app.doc);
};
const later = debounce(commitNotes, 600);
notes.oninput = later;
notes.onblur = () => {
  later.cancel();
  commitNotes();
  owner = null;
};
const fill = () => {
  if (document.activeElement !== notes) notes.value = app.slide?.notes || '';
};
for (const e of ['slide', 'editorShown', 'change']) app.on(e, fill);

// ----- transitions -----
const TRANSITIONS = [['none', 'None'], ['fade', 'Fade'], ['push', 'Push'], ['wipe', 'Wipe'], ['cover', 'Cover']];
const transition = select('Transition for this slide', TRANSITIONS, (v) => app.commit(() => (app.slide.transition = v)));
ribbonGroup('Slide Show', 'Transition', [
  transition,
  button('Apply to all', () => app.commit((d) => d.slides.forEach((s) => (s.transition = app.slide.transition)))),
], { order: 2, update: () => (transition.value = app.slide?.transition || 'none') });

// ----- the show -----
export function present(from = 0) {
  if (!app.doc) return;
  app.flush();
  document.activeElement?.blur();
  const doc = app.doc;
  let index = from;
  let showNotes = false;
  const stage = el('div.show-stage');
  const noteBox = el('div.show-notes', { hidden: true });
  const counter = el('span');
  const overlay = el('div.show', { tabIndex: 0, role: 'dialog', 'aria-label': 'Slide show' }, stage, noteBox,
    el('div.show-bar',
      button('◀', () => go(index - 1), { title: 'Previous slide' }), counter,
      button('▶', () => go(index + 1), { title: 'Next slide' }),
      button('Notes', () => toggleNotes(), { title: 'Show speaker notes (N)' }),
      button('End', () => end(), { title: 'End show (Esc)' })));

  const scale = () => Math.min(stage.clientWidth / doc.width, stage.clientHeight / doc.height);
  const fit = () => {
    for (const frame of stage.children) {
      const k = scale();
      Object.assign(frame.style, { width: doc.width * k + 'px', height: doc.height * k + 'px' });
      frame.firstChild.style.transform = `scale(${k})`;
    }
  };
  function draw(animate) {
    const slide = doc.slides[index];
    const frame = el('div.show-frame', renderSlide(slide, doc));
    if (animate && slide.transition !== 'none') frame.classList.add('t-' + slide.transition);
    const old = [...stage.children];
    stage.append(frame);
    fit();
    setTimeout(() => old.forEach((n) => n.remove()), animate ? 450 : 0);
    counter.textContent = `${index + 1} / ${doc.slides.length}`;
    noteBox.textContent = slide.notes || 'No notes for this slide.';
  }
  function go(i) {
    if (i >= doc.slides.length) return end();
    if (i < 0 || i === index) return;
    const forward = i > index;
    index = i;
    draw(forward);
  }
  function toggleNotes() {
    showNotes = !showNotes;
    noteBox.hidden = !showNotes;
    fit();
  }
  function end() {
    if (!overlay.isConnected) return;
    overlay.remove();
    document.removeEventListener('keydown', keys, true);
    document.removeEventListener('fullscreenchange', leftFullscreen);
    window.removeEventListener('resize', fit);
    if (document.fullscreenElement) document.exitFullscreen();
    app.goto(index);
  }
  const leftFullscreen = () => (document.fullscreenElement ? fit() : end());
  function keys(e) {
    const action = {
      ArrowRight: () => go(index + 1), ArrowDown: () => go(index + 1), PageDown: () => go(index + 1), ' ': () => go(index + 1), Enter: () => go(index + 1),
      ArrowLeft: () => go(index - 1), ArrowUp: () => go(index - 1), PageUp: () => go(index - 1), Backspace: () => go(index - 1),
      Home: () => go(0), End: () => go(doc.slides.length - 1), Escape: end, n: toggleNotes,
      b: () => overlay.classList.toggle('blank'),
    }[e.key];
    e.stopPropagation();
    if (action) {
      e.preventDefault();
      action();
    }
  }
  let touchX = null;
  stage.onpointerdown = (e) => (touchX = e.clientX);
  stage.onpointerup = (e) => go(index + (e.clientX - touchX > 50 ? -1 : 1));

  document.body.append(overlay);
  document.addEventListener('keydown', keys, true);
  window.addEventListener('resize', fit);
  overlay.focus();
  overlay.requestFullscreen?.().then(() => document.addEventListener('fullscreenchange', leftFullscreen)).catch(() => {});
  draw(false);
}

headerButton('editor', button('Present', () => present(app.slideIndex), { icon: 'play', title: 'Start slide show from this slide' }), 10);
ribbonGroup('Slide Show', 'Start', [
  button('From beginning', () => present(0)),
  button('From this slide', () => present(app.slideIndex)),
], { order: 1 });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'F5' || document.querySelector('#editor').hidden) return;
  e.preventDefault();
  present(e.shiftKey ? app.slideIndex : 0);
});
