// Instant tooltips in the app's own style, for anything that carries a `title`.
import { el } from './util.js';

const tip = el('div.tooltip', { role: 'tooltip', id: 'tooltip' });
tip.setAttribute('popover', 'manual'); // the top layer keeps it above dialogs and the slide show
document.body.append(tip);
let target = null;

/** Take over the title so the browser's own delayed tooltip never appears. */
function adopt(node) {
  const title = node.getAttribute('title');
  if (title === null) return node.dataset.tip;
  node.removeAttribute('title');
  node.dataset.tip = title;
  // The title may have been the element's only accessible name.
  if (!node.hasAttribute('aria-label') && !node.textContent.trim()) node.setAttribute('aria-label', title);
  return title;
}

function hide() {
  if (!target) return;
  target = null;
  if (tip.matches(':popover-open')) tip.hidePopover();
}

function show(node) {
  const text = adopt(node);
  if (!text) return hide();
  target = node;
  tip.textContent = text;
  // Re-opening puts it above any dialog opened since last time.
  if (tip.matches(':popover-open')) tip.hidePopover();
  tip.showPopover();
  const box = node.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = tip;
  const below = box.bottom + 8 + h < window.innerHeight;
  const centre = box.left + box.width / 2;
  const left = Math.max(6, Math.min(centre - w / 2, window.innerWidth - w - 6));
  tip.style.left = left + 'px';
  tip.style.top = (below ? box.bottom + 8 : box.top - h - 8) + 'px';
  tip.style.setProperty('--arrow', centre - left + 'px');
  tip.classList.toggle('above', !below);
}

const subject = (node) => (node instanceof Element ? node.closest('[title], [data-tip]') : null);

if (tip.showPopover) {
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const node = subject(e.target);
    if (!node) hide();
    else if (node !== target || node.hasAttribute('title')) show(node);
  });
  document.addEventListener('pointerout', (e) => !e.relatedTarget && hide());
  // Keyboard users get the same hints when they Tab to a control.
  document.addEventListener('focusin', (e) => {
    const node = subject(e.target);
    if (node && e.target.matches(':focus-visible')) show(node);
  });
  document.addEventListener('focusout', hide);
  for (const name of ['pointerdown', 'keydown', 'wheel', 'dragstart']) document.addEventListener(name, hide, true);
  window.addEventListener('scroll', hide, true);
  window.addEventListener('blur', hide);
}
