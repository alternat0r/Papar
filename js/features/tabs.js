// One tab per open presentation; each keeps its own slide position and undo history.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { button, confirmDialog, showHome } from '../core/ui.js';

const strip = document.querySelector('#tabStrip');
strip.setAttribute('role', 'tablist');

async function close(doc) {
  app.flush();
  if (app.session(doc).unsaved) {
    const ok = await confirmDialog('Close presentation', `“${doc.name}” has changes that are not saved as a .pptx file. Close it anyway?`, 'Close');
    if (!ok) return;
  }
  app.closeDoc(doc.id);
}

function draw() {
  const nodes = app.docs.map((doc) => {
    const active = doc.id === app.doc?.id;
    const tab = el('div.doctab', { role: 'tab', tabIndex: 0, title: doc.name },
      el('span.name', doc.name),
      app.session(doc).unsaved ? el('span.dot', { title: 'Not saved to file' }, '●') : null,
      button('✕', (e) => { e.stopPropagation(); close(doc); }, { title: `Close ${doc.name}`, class: 'mini' }));
    tab.setAttribute('aria-selected', String(active));
    tab.onclick = () => app.activate(doc.id);
    tab.onkeydown = (e) => e.key === 'Enter' && app.activate(doc.id);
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
