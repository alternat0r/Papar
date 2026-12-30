// Full-screen slide show with transitions and presenter notes.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { renderSlide } from '../core/render.js';
import { notesParas, parasText } from '../core/model.js';
import { toDOM } from '../core/richtext.js';
import { button, select, headerButton, ribbonGroup } from '../core/ui.js';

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
  const noteBox = el('div.show-notes.tx', { hidden: true });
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
    const notes = notesParas(slide);
    if (parasText(notes).trim()) toDOM(notes, noteBox);
    else noteBox.textContent = 'No notes for this slide.';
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
