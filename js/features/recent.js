// Keeps the 20 most recently used presentations in this browser and saves edits automatically.
import { el, debounce } from '../core/util.js';
import { app } from '../core/app.js';
import { db } from '../core/db.js';
import { renderScaled } from '../core/render.js';
import { button, homeSection, confirmDialog, toast, showHome } from '../core/ui.js';

export const MAX_RECENT = 20;
const list = el('div.recent-grid');
const empty = el('p.muted', 'Presentations you create or open will appear here. They stay in this browser only.');
homeSection(el('section', el('h2', 'Recent documents'), empty, list), 10);

let warned = false;
const dirty = new Set();

async function store(doc) {
  try {
    await db.put('recent', { id: doc.id, updated: Date.now(), name: doc.name, doc: structuredClone(doc) });
    const all = (await db.all('recent')).sort((a, b) => b.updated - a.updated);
    for (const old of all.slice(MAX_RECENT)) {
      await db.delete('recent', old.id);
      app.emit('forgotten', old.id);
    }
    return true;
  } catch (err) {
    console.warn(err);
    if (!warned) toast('This browser has no room to keep a copy. Save as .pptx to keep your work.', 'error');
    warned = true;
    return false;
  }
}

async function flushSaves() {
  const ids = [...dirty];
  dirty.clear();
  for (const id of ids) {
    const doc = app.docs.find((d) => d.id === id);
    if (doc) await store(doc);
  }
}
const autosave = debounce(flushSaves, 800);

app.on('opened', (doc) => store(doc));
app.on('change', (doc) => {
  dirty.add(doc.id);
  autosave();
});
app.on('closed', (doc) => dirty.has(doc.id) && (dirty.delete(doc.id), store(doc)));
app.on('home', async () => {
  autosave.cancel();
  await flushSaves();
  draw();
});
document.addEventListener('visibilitychange', () => document.hidden && flushSaves());

// Before an update reload: store every open presentation and remember which were open.
const REOPEN = 'papar-reopen';
app.keepForReload = async () => {
  app.flush();
  autosave.cancel();
  dirty.clear();
  let stored = true;
  for (const doc of app.docs) stored = (await store(doc)) && stored;
  sessionStorage.setItem(REOPEN, JSON.stringify({
    active: app.doc?.id,
    atHome: document.querySelector('#editor').hidden,
    docs: app.docs.map((d) => ({ id: d.id, slide: app.session(d).slide, unsaved: app.session(d).unsaved })),
  }));
  // If something could not be stored, leave the browser's "unsaved changes" warning in place.
  app.reloading = stored;
};

app.on('ready', async () => {
  const kept = JSON.parse(sessionStorage.getItem(REOPEN) || 'null');
  sessionStorage.removeItem(REOPEN);
  if (!kept) return;
  for (const item of kept.docs) {
    const entry = await db.get('recent', item.id);
    if (!entry) continue;
    Object.assign(app.session(entry.doc), { slide: item.slide, unsaved: item.unsaved });
    app.openDoc(entry.doc);
  }
  if (app.docs.some((d) => d.id === kept.active)) app.activate(kept.active);
  if (kept.atHome) showHome(true);
});

async function openRecent(id) {
  if (app.docs.some((d) => d.id === id)) return app.activate(id);
  const entry = await db.get('recent', id);
  if (entry) app.openDoc(entry.doc);
}

function card(entry) {
  const first = entry.doc.slides[0];
  const open = el('button.recent-open', { type: 'button', title: `Open ${entry.name}`, onclick: () => openRecent(entry.id) },
    renderScaled(first, entry.doc, 170),
    el('strong', entry.name),
    el('small.muted', `${entry.doc.slides.length} slide${entry.doc.slides.length === 1 ? '' : 's'} · ${new Date(entry.updated).toLocaleString()}`));
  const remove = button('✕', async () => {
    if (!(await confirmDialog('Remove from Recent', `Remove “${entry.name}” and its version history from this browser?`, 'Remove'))) return;
    dirty.delete(entry.id);
    await db.delete('recent', entry.id);
    app.emit('forgotten', entry.id);
    draw();
  }, { title: `Remove ${entry.name} from Recent`, class: 'mini remove' });
  return el('div.recent-card', open, remove);
}

async function draw() {
  try {
    const all = (await db.all('recent')).sort((a, b) => b.updated - a.updated).slice(0, MAX_RECENT);
    empty.hidden = all.length > 0;
    list.replaceChildren(...all.map(card));
  } catch (err) {
    console.warn(err);
  }
}
draw();
