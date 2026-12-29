// One tab per open presentation; each keeps its own slide position and undo history.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { openMenu, onMenuRequest } from '../core/menu.js';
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
function tabMenu(doc, x, y) {
  app.flush();
  const at = app.docs.indexOf(doc);
  const choice = (label, docs, hint) => ({
    label, hint, disabled: !docs.length,
    run: () => closeMany(docs, docs.includes(doc) ? null : doc),
  });
  openMenu({
    label: `Close options for ${doc.name}`, x, y,
    returnFocus: () => strip.querySelector(`[data-id="${doc.id}"]`),
    items: [
      choice('Close', [doc], 'Alt+W'),
      choice('Close others', app.docs.filter((d) => d !== doc)),
      choice('Close tabs to the left', app.docs.slice(0, at)),
      choice('Close tabs to the right', app.docs.slice(at + 1)),
      choice('Close saved tabs', app.docs.filter((d) => !app.session(d).unsaved)),
      choice('Close all', [...app.docs]),
    ],
  });
}

function draw() {
  const nodes = app.docs.map((doc) => {
    const active = doc.id === app.doc?.id;
    const tab = el('div.doctab', { role: 'tab', tabIndex: 0, title: `${doc.name}: right-click for close options` },
      el('span.name', doc.name),
      app.session(doc).unsaved ? el('span.dot', { title: 'Not saved to file' }, '●') : null,
      button('✕', (e) => { e.stopPropagation(); close(doc); }, { title: `Close ${doc.name}`, class: 'mini' }));
    tab.setAttribute('aria-selected', String(active));
    tab.setAttribute('aria-haspopup', 'menu');
    tab.dataset.id = doc.id;
    tab.onclick = () => app.activate(doc.id);
    tab.onkeydown = (e) => e.key === 'Enter' && app.activate(doc.id);
    onMenuRequest(tab, (x, y) => tabMenu(doc, x, y));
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
