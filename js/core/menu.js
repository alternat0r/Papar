// A small right-click menu, shared by document tabs and slide thumbnails.
import { el } from './util.js';
import { app } from './app.js';
import { icon, LABEL_ICONS } from './ui.js';

let open = null; // {node, returnFocus}

export function closeMenu(refocus) {
  if (!open) return;
  const { node, returnFocus } = open;
  open = null;
  node.remove();
  if (refocus) returnFocus?.()?.focus();
}

function entry({ label, hint, run, disabled, content, title }) {
  const item = el('button', { type: 'button', role: 'menuitem', disabled, title },
    content || [el('span.menu-label', LABEL_ICONS[label] ? icon(LABEL_ICONS[label][0]) : null, label), hint ? el('small', hint) : null]);
  if (content) item.setAttribute('aria-label', label);
  item.onclick = () => {
    closeMenu();
    run();
  };
  return item;
}

/**
 * items: {label, hint, run, disabled} rows, {heading}, {separator} or {grid: [rows]}.
 * returnFocus gives the element to focus again when the menu is dismissed with the keyboard.
 */
export function openMenu({ label, x, y, items, returnFocus }) {
  closeMenu();
  const node = el('div.menu', { role: 'menu', 'aria-label': label }, items.map((i) => {
    if (i.separator) return el('hr');
    if (i.heading) return el('div.menu-heading', i.heading);
    if (i.grid) return el('div.menu-grid', i.grid.map(entry));
    return entry(i);
  }));
  node.oncontextmenu = (e) => e.preventDefault();
  node.onkeydown = (e) => {
    const list = [...node.querySelectorAll('button:enabled')];
    const i = list.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: -1 }[e.key];
    e.stopPropagation(); // keys used in the menu must not reach the slide
    if (next !== undefined) list.at(next % list.length).focus();
    else if (e.key === 'Escape' || e.key === 'Tab') closeMenu(true);
    else return;
    e.preventDefault();
  };
  document.body.append(node);
  // Keep the whole menu on screen.
  node.style.left = Math.max(4, Math.min(x, window.innerWidth - node.offsetWidth - 4)) + 'px';
  node.style.top = Math.max(4, Math.min(y, window.innerHeight - node.offsetHeight - 4)) + 'px';
  open = { node, returnFocus };
  node.querySelector('button:enabled')?.focus();
}

/** Run `show(x, y)` on right-click, long-press, the menu key or Shift+F10. */
export function onMenuRequest(target, show) {
  const below = () => target.getBoundingClientRect();
  target.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    show(e.clientX || below().left, e.clientY || below().bottom);
  });
  target.addEventListener('keydown', (e) => {
    if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return;
    e.preventDefault();
    e.stopPropagation();
    show(below().left, below().bottom);
  });
}

document.addEventListener('pointerdown', (e) => open && !open.node.contains(e.target) && closeMenu(), true);
window.addEventListener('resize', () => closeMenu());
window.addEventListener('blur', () => closeMenu());
// The thing the menu was opened on may be redrawn or gone.
app.on('doc', () => closeMenu());
app.on('change', () => closeMenu());
