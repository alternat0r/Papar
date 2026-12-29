// One tab per open presentation; each keeps its own slide position and undo history.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { button, confirmDialog, showHome } from '../core/ui.js';

const strip = document.querySelector('#tabStrip');
strip.setAttribute('role', 'tablist');

/** Close several tabs at once, asking a single time about any unsaved work. */
async function closeMany(docs, keep) {
  app.flush();
  if (!docs.length) return;
  const unsaved = docs.filter((d) => app.session(d).unsaved);
  if (unsaved.length) {
    const names = unsaved.map((d) => `“${d.name}”`).join(', ');
    const ok = await confirmDialog(
      docs.length > 1 ? `Close ${docs.length} presentations` : 'Close presentation',
      `${names} ${unsaved.length > 1 ? 'have' : 'has'} changes that are not saved as a .pptx file. Close anyway?`,
      'Close');
    if (!ok) return;
  }
  // If the tab being viewed is going away, move to the one the menu was opened on.
  if (keep && docs.includes(app.doc)) app.activate(keep.id);
  for (const doc of docs) app.closeDoc(doc.id);
}
const close = (doc) => closeMany([doc]);

// ----- right-click menu -----
let menu = null;

function closeMenu(refocus) {
  if (!menu) return;
  const { node, docId } = menu;
  menu = null;
  node.remove();
  if (refocus) strip.querySelector(`[data-id="${docId}"]`)?.focus();
}

function openMenu(doc, x, y) {
  closeMenu();
  app.flush();
  const at = app.docs.indexOf(doc);
  const choices = [
    ['Close', [doc], 'Alt+W'],
    ['Close others', app.docs.filter((d) => d !== doc)],
    ['Close tabs to the left', app.docs.slice(0, at)],
    ['Close tabs to the right', app.docs.slice(at + 1)],
    ['Close saved tabs', app.docs.filter((d) => !app.session(d).unsaved)],
    ['Close all', [...app.docs]],
  ];
  const node = el('div.tabmenu', { role: 'menu', 'aria-label': `Close options for ${doc.name}` },
    choices.map(([label, docs, hint]) => {
      const item = el('button', { type: 'button', role: 'menuitem', disabled: !docs.length }, el('span', label), hint ? el('small', hint) : null);
      item.onclick = () => {
        closeMenu();
        closeMany(docs, docs.includes(doc) ? null : doc);
      };
      return item;
    }));
  node.oncontextmenu = (e) => e.preventDefault();
  node.onkeydown = (e) => {
    const items = [...node.querySelectorAll('button:enabled')];
    const i = items.indexOf(document.activeElement);
    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[e.key];
    e.stopPropagation(); // keys used in the menu must not reach the slide
    if (next !== undefined) items.at(next % items.length).focus();
    else if (e.key === 'Escape' || e.key === 'Tab') closeMenu(true);
    else return;
    e.preventDefault();
  };
  document.body.append(node);
  // Keep the whole menu on screen.
  node.style.left = Math.max(4, Math.min(x, window.innerWidth - node.offsetWidth - 4)) + 'px';
  node.style.top = Math.max(4, Math.min(y, window.innerHeight - node.offsetHeight - 4)) + 'px';
  menu = { node, docId: doc.id };
  node.querySelector('button:enabled').focus();
}

document.addEventListener('pointerdown', (e) => menu && !menu.node.contains(e.target) && closeMenu(), true);
window.addEventListener('resize', () => closeMenu());
window.addEventListener('blur', () => closeMenu());

function draw() {
  closeMenu();
  const nodes = app.docs.map((doc) => {
    const active = doc.id === app.doc?.id;
    const tab = el('div.doctab', { role: 'tab', tabIndex: 0, title: doc.name },
      el('span.name', doc.name),
      app.session(doc).unsaved ? el('span.dot', { title: 'Not saved to file' }, '●') : null,
      button('✕', (e) => { e.stopPropagation(); close(doc); }, { title: `Close ${doc.name}`, class: 'mini' }));
    tab.setAttribute('aria-selected', String(active));
    tab.setAttribute('aria-haspopup', 'menu');
    tab.dataset.id = doc.id;
    tab.oncontextmenu = (e) => {
      e.preventDefault();
      // The keyboard's menu key gives no pointer position, so place the menu under the tab.
      const box = tab.getBoundingClientRect();
      openMenu(doc, e.clientX || box.left, e.clientY || box.bottom);
    };
    tab.onclick = () => app.activate(doc.id);
    tab.onkeydown = (e) => {
      if (e.key === 'Enter') app.activate(doc.id);
      else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault();
        const box = tab.getBoundingClientRect();
        openMenu(doc, box.left, box.bottom);
      }
    };
    tab.onauxclick = (e) => e.button === 1 && close(doc);
    return tab;
  });
  strip.replaceChildren(...nodes, button('+', () => app.newDoc(), { title: 'New presentation in a new tab' }));
  strip.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

app.on('doc', draw);
app.on('change', draw);
app.on('saved', draw);

// From the home page, a shortcut back to whatever is still open.
const back = button('Back to editing', () => showHome(false), { class: 'outline', icon: 'play' });
back.style.order = 0;
document.querySelector('#heroActions').append(back);
const refresh = () => (back.hidden = !app.docs.length);
app.on('doc', refresh);
app.on('home', refresh);
refresh();

document.addEventListener('keydown', (e) => {
  if (!e.altKey || !app.docs.length || document.querySelector('#editor').hidden) return;
  const i = app.docs.findIndex((d) => d.id === app.doc.id);
  if (e.key === 'w') close(app.doc);
  else if (e.key === 'PageDown') app.activate(app.docs[(i + 1) % app.docs.length].id);
  else if (e.key === 'PageUp') app.activate(app.docs[(i + app.docs.length - 1) % app.docs.length].id);
  else return;
  e.preventDefault();
});
