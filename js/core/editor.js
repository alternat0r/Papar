// The editing canvas: fit-to-width zoom, selection, move/resize/rotate, text editing and shortcuts.
import { el, clamp, clone, uid } from './util.js';
import { app } from './app.js';
import { renderSlide } from './render.js';
import { fromDOM } from './richtext.js';
import { paraText } from './model.js';
import { button, ribbonGroup, refreshRibbon, showHome } from './ui.js';

const $ = (s) => document.querySelector(s);
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const SNAP = 6;

let stage, holder, slideEl, overlay, zoomLabel;
let zoom = 'fit';
let scale = 1;
let editing = null; // {id, key, node, before}
let clipboard = [];

export const editor = {
  get scale() {
    return scale;
  },
  get editing() {
    return editing;
  },
  setZoom(z) {
    zoom = z === 'fit' ? 'fit' : clamp(z, 0.2, 3);
    layout();
  },
};

const objById = (id) => app.slide?.objects.find((o) => o.id === id);
const nodeById = (id) => slideEl?.querySelector(`.obj[data-id="${id}"]`);
const getParas = (obj, key) => {
  if (key === 'text') return obj.paras;
  const [r, c] = key.split(',').map(Number);
  return obj.rows[r][c].paras;
};
const setParas = (obj, key, paras) => {
  if (key === 'text') obj.paras = paras;
  else {
    const [r, c] = key.split(',').map(Number);
    obj.rows[r][c].paras = paras;
  }
};

export function render() {
  if (!app.doc || $('#editor').hidden) return;
  endEdit();
  slideEl = renderSlide(app.slide, app.doc, { interactive: true });
  overlay = el('div.overlay');
  holder.replaceChildren(slideEl, overlay);
  layout();
}

/** Default zoom fills the available width, whatever the screen size. */
function layout() {
  if (!slideEl || !app.doc) return;
  const pad = window.innerWidth < 700 ? 16 : 48;
  scale = zoom === 'fit' ? Math.max(0.1, (stage.clientWidth - pad) / app.doc.width) : zoom;
  holder.style.width = app.doc.width * scale + 'px';
  holder.style.height = app.doc.height * scale + 'px';
  slideEl.style.transform = `scale(${scale})`;
  zoomLabel.textContent = Math.round(scale * 100) + '%';
  drawSelection();
}

function drawSelection() {
  if (!overlay) return;
  overlay.textContent = '';
  const items = app.selected;
  for (const obj of items) {
    const box = el('div.sel', {
      style: {
        left: obj.x * scale + 'px', top: obj.y * scale + 'px',
        width: obj.w * scale + 'px', height: obj.h * scale + 'px',
        transform: obj.rot ? `rotate(${obj.rot}deg)` : '',
      },
    });
    if (items.length === 1 && !editing) {
      for (const h of HANDLES) {
        const handle = el('div.handle.' + h);
        handle.onpointerdown = (e) => startResize(e, obj, h);
        box.append(handle);
      }
      const rotate = el('div.handle.rotate', { title: 'Rotate' });
      rotate.onpointerdown = (e) => startRotate(e, obj);
      box.append(rotate);
    }
    if (editing?.id === obj.id) box.classList.add('typing');
    overlay.append(box);
  }
}

// ---------- pointer interaction ----------
/**
 * Dragging cancels the browser's own focus change, so drop focus from thumbnails and fields by
 * hand. Otherwise Delete would still act on whatever was focused before (such as a whole slide).
 */
function releaseFocus(target) {
  const active = document.activeElement;
  if (active && active !== document.body && !editing?.node.contains(target) && active !== editing?.node) active.blur();
}

function track(e, onMove, onUp) {
  e.preventDefault();
  e.stopPropagation();
  releaseFocus(e.target);
  const before = app.snapshot();
  let moved = false;
  const move = (ev) => {
    if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
    moved = true;
    onMove(ev, (ev.clientX - e.clientX) / scale, (ev.clientY - e.clientY) / scale);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    clearGuides();
    if (moved) {
      app.checkpoint(before);
      app.changed();
    }
    onUp?.(moved);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

function place(obj) {
  const node = nodeById(obj.id);
  Object.assign(node.style, { left: obj.x + 'px', top: obj.y + 'px', width: obj.w + 'px', height: obj.h + 'px', transform: obj.rot ? `rotate(${obj.rot}deg)` : '' });
}

const clearGuides = () => holder.querySelectorAll('.guide').forEach((g) => g.remove());

/** Snap the dragged box to slide centre/edges and to other objects. */
function snap(box, moving) {
  clearGuides();
  const out = { dx: 0, dy: 0 };
  for (const [axis, pos, size, key] of [['x', 'x', 'w', 'dx'], ['y', 'y', 'h', 'dy']]) {
    const total = axis === 'x' ? app.doc.width : app.doc.height;
    const targets = [0, total / 2, total];
    for (const o of app.slide.objects) if (!moving.has(o.id)) targets.push(o[pos], o[pos] + o[size] / 2, o[pos] + o[size]);
    let best = null;
    for (const edge of [box[pos], box[pos] + box[size] / 2, box[pos] + box[size]]) {
      for (const t of targets) {
        const d = t - edge;
        if (Math.abs(d) < SNAP / scale && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
      }
    }
    if (best) {
      out[key] = best.d;
      holder.append(el('div.guide.' + axis, { style: { [axis === 'x' ? 'left' : 'top']: best.t * scale + 'px' } }));
    }
  }
  return out;
}

function startMove(e) {
  const objs = app.selected;
  const origin = objs.map((o) => ({ x: o.x, y: o.y }));
  track(e, (ev, dx, dy) => {
    let sx = 0;
    let sy = 0;
    if (!ev.altKey) {
      const lead = objs[0];
      ({ dx: sx, dy: sy } = snap({ ...lead, x: origin[0].x + dx, y: origin[0].y + dy }, app.selection));
    }
    objs.forEach((o, i) => {
      o.x = origin[i].x + dx + sx;
      o.y = origin[i].y + dy + sy;
      place(o);
    });
    drawSelection();
  });
}

function startResize(e, obj, handle) {
  const o = { ...obj };
  const angle = ((o.rot || 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  track(e, (ev, dx, dy) => {
    // Work in the object's own (rotated) axes.
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    let w = o.w + (handle.includes('e') ? lx : handle.includes('w') ? -lx : 0);
    let h = o.h + (handle.includes('s') ? ly : handle.includes('n') ? -ly : 0);
    const keep = (obj.type === 'image') !== ev.shiftKey && handle.length === 2;
    if (keep) {
      const r = Math.max(w / o.w, h / o.h);
      w = o.w * r;
      h = o.h * r;
    }
    w = Math.max(12, w);
    h = Math.max(obj.type === 'shape' && obj.shape.startsWith('line') ? 1 : 12, h);
    // Keep the opposite side fixed.
    const sx = handle.includes('w') ? -1 : handle.includes('e') ? 1 : 0;
    const sy = handle.includes('n') ? -1 : handle.includes('s') ? 1 : 0;
    const cx = o.x + o.w / 2 + (sx * (w - o.w) * cos) / 2 - (sy * (h - o.h) * sin) / 2;
    const cy = o.y + o.h / 2 + (sx * (w - o.w) * sin) / 2 + (sy * (h - o.h) * cos) / 2;
    Object.assign(obj, { w, h, x: cx - w / 2, y: cy - h / 2 });
    app.emit('resizing', { obj, start: o });
    place(obj);
    drawSelection();
  }, (moved) => moved && render());
}

function startRotate(e, obj) {
  const rect = nodeById(obj.id).getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  track(e, (ev) => {
    let deg = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
    if (!ev.shiftKey) deg = Math.round(deg / 5) * 5;
    obj.rot = (Math.round(deg) + 360) % 360;
    place(obj);
    drawSelection();
  });
}

function onPointerDown(e) {
  if (e.button !== 0) return;
  const node = e.target.closest('.obj');
  const inside = !!node && holder.contains(node);
  releaseFocus(e.target);
  if (!inside) {
    if (e.target.closest('.handle')) return;
    endEdit();
    app.select([]);
    return;
  }
  const id = node.dataset.id;
  if (editing) {
    // Clicks inside the text being edited behave like a normal text field.
    if (editing.node.contains(e.target)) return;
    const same = editing.id === id;
    endEdit();
    if (same) return beginEdit(id, e.target.closest('[data-edit]')?.dataset.edit, e);
  }
  if (e.shiftKey) {
    const next = new Set(app.selection);
    next.has(id) ? next.delete(id) : next.add(id);
    app.select(next);
    return;
  }
  const already = app.selection.size === 1 && app.selection.has(id);
  if (!app.selection.has(id)) app.select([id]);
  const key = e.target.closest('[data-edit]')?.dataset.edit;
  const x = e.clientX;
  const y = e.clientY;
  // A second click on a selected box starts typing; dragging moves it.
  if (already && key) {
    window.addEventListener('pointerup', (up) => {
      if (Math.hypot(up.clientX - x, up.clientY - y) < 3) beginEdit(id, key, up);
    }, { once: true });
  }
  startMove(e);
}

// ---------- text editing ----------
export function beginEdit(id, key, point) {
  endEdit();
  const obj = objById(id);
  if (!obj) return;
  key ||= obj.type === 'table' ? '0,0' : obj.paras ? 'text' : null;
  if (!key) return;
  let node = nodeById(id).querySelector(`[data-edit="${key}"]`);
  if (!node) return;
  app.selection = new Set([id]);
  editing = { id, key, node, html: node.innerHTML };
  node.classList.remove('empty');
  node.contentEditable = 'true';
  node.focus({ preventScroll: true });
  const range = document.caretRangeFromPoint && point ? document.caretRangeFromPoint(point.clientX, point.clientY) : null;
  const sel = getSelection();
  sel.removeAllRanges();
  if (range && node.contains(range.startContainer)) sel.addRange(range);
  else {
    sel.selectAllChildren(node);
    if (paraText({ runs: getParas(obj, key).flatMap((p) => p.runs) })) sel.collapseToEnd();
  }
  app.emit('selection');
  app.emit('editstart');
}

export function endEdit() {
  if (!editing) return;
  const { id, key, node, html } = editing;
  editing = null;
  node.contentEditable = 'false';
  getSelection().removeAllRanges();
  const obj = objById(id);
  if (obj && node.innerHTML !== html) {
    app.checkpoint();
    setParas(obj, key, fromDOM(node, getParas(obj, key)));
    if (obj.type === 'table') obj.h = node.closest('table').offsetHeight;
    app.changed();
  } else {
    render();
  }
  app.emit('editend');
}

// ---------- commands ----------
export const commands = {
  delete() {
    if (!app.selected.length) return;
    app.commit(() => (app.slide.objects = app.slide.objects.filter((o) => !app.selection.has(o.id))));
    app.select([]);
  },
  copy() {
    if (app.selected.length) clipboard = clone(app.selected).map((o) => ({ o, media: o.media && app.doc.media[o.media] }));
  },
  paste() {
    if (!clipboard.length) return;
    for (const c of clipboard) if (c.media) app.doc.media[c.o.media] = c.media;
    app.duplicateObjects(clipboard.map((c) => c.o));
  },
  duplicate() {
    if (app.selected.length) app.duplicateObjects(app.selected);
  },
  order(front) {
    app.updateSelected((o) => {
      const list = app.slide.objects;
      list.splice(list.indexOf(o), 1);
      front ? list.push(o) : list.unshift(o);
    });
  },
};

function onKey(e) {
  if ($('#editor').hidden || !app.doc || document.querySelector('dialog[open], .show')) return;
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (editing) {
    if (e.key === 'Escape') {
      e.preventDefault();
      endEdit();
      app.emit('selection');
    }
    return;
  }
  if (e.target.isContentEditable || e.target.matches('input, select, textarea') || (e.target.matches('button') && (key === 'enter' || key === ' '))) return;
  const nudge = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
  let handled = true;
  if (mod && key === 'z') app.step(e.shiftKey ? 1 : -1);
  else if (mod && key === 'y') app.step(1);
  else if (mod && key === 'c') commands.copy();
  else if (mod && key === 'x') { commands.copy(); commands.delete(); }
  else if (mod && key === 'v' && clipboard.length) commands.paste();
  else if (mod && key === 'd') commands.duplicate();
  else if (mod && key === 'a') app.select(app.slide.objects.map((o) => o.id));
  else if (key === 'delete' || key === 'backspace') commands.delete();
  else if (key === 'escape') app.select([]);
  else if (nudge && app.selected.length) app.updateSelected((o) => { o.x += nudge[0] * (e.shiftKey ? 10 : 1); o.y += nudge[1] * (e.shiftKey ? 10 : 1); });
  else if (key === 'pagedown' || (nudge && nudge[1] > 0)) app.goto(app.slideIndex + 1);
  else if (key === 'pageup' || (nudge && nudge[1] < 0)) app.goto(app.slideIndex - 1);
  else if ((key === 'enter' || key === 'f2') && app.selected.length === 1) beginEdit(app.selected[0].id);
  else handled = false;
  if (handled) e.preventDefault();
}

export function initEditor() {
  stage = $('#stage');
  holder = $('#holder');
  app.flush = endEdit;

  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('dblclick', (e) => {
    const node = e.target.closest('.obj');
    if (node && !editing) beginEdit(node.dataset.id, e.target.closest('[data-edit]')?.dataset.edit, e);
  });
  // Paste as plain text so foreign markup never enters a slide.
  stage.addEventListener('paste', (e) => {
    if (!editing) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });
  stage.addEventListener('drop', (e) => editing && e.preventDefault());
  document.addEventListener('keydown', onKey);
  let width = 0;
  new ResizeObserver(() => {
    if (stage.clientWidth !== width) {
      width = stage.clientWidth;
      layout();
    }
  }).observe(stage);

  app.on('doc', () => showHome(!app.doc));
  app.on('editorShown', () => { render(); refreshRibbon(); });
  app.on('slide', () => { render(); refreshRibbon(); });
  app.on('change', () => { render(); refreshRibbon(); });
  app.on('selection', () => { drawSelection(); refreshRibbon(); });

  zoomLabel = el('span.zoom');
  $('#statusBar').append(
    el('span#slideStatus'),
    el('span.spacer'),
    button('−', () => editor.setZoom(scale - 0.1), { title: 'Zoom out' }),
    zoomLabel,
    button('+', () => editor.setZoom(scale + 0.1), { title: 'Zoom in' }),
    button('Fit width', () => editor.setZoom('fit'), { title: 'Fit slide to screen width' }),
  );
  const status = () => app.doc && ($('#slideStatus').textContent = `Slide ${app.slideIndex + 1} of ${app.doc.slides.length}`);
  app.on('slide', status);
  app.on('change', status);
  app.on('editorShown', status);

  ribbonGroup('Home', 'History', [
    button('Undo', () => app.step(-1), { icon: 'undo', class: 'compact' }),
    button('Redo', () => app.step(1), { icon: 'redo', class: 'compact' }),
  ], { order: 1 });
  ribbonGroup('Home', 'Arrange', [
    button('To front', () => commands.order(true), { class: 'compact' }),
    button('To back', () => commands.order(false), { class: 'compact' }),
    button('Duplicate', commands.duplicate, { class: 'compact' }),
    button('Delete', commands.delete, { class: 'compact' }),
  ], { order: 60 });
  ribbonGroup('Insert', 'Text', [
    button('Text box', () => app.doc && app.addObject({
      id: uid(), type: 'text', x: app.doc.width * 0.3, y: app.doc.height * 0.4, w: app.doc.width * 0.4, h: 48, rot: 0, valign: 'top',
      paras: [{ align: 'left', runs: [{ t: 'Text', size: 20 }] }],
    })),
  ], { order: 1 });
}
