// Version history: snapshots on demand and on every save, restorable later.
import { el, debounce, uid } from '../core/util.js';
import { app } from '../core/app.js';
import { db } from '../core/db.js';
import { renderScaled } from '../core/render.js';
import { button, dialog, headerButton, ribbonGroup, toast } from '../core/ui.js';

const KEEP = 30;

const list = async (docId) => (await db.byDoc(docId)).sort((a, b) => b.number - a.number);

// Saves run one after another, so two triggers at once cannot take the same number.
let queue = Promise.resolve();

export function saveVersion(label, doc = app.doc, { named = false } = {}) {
  if (!doc) return Promise.resolve();
  app.flush();
  const data = app.snapshot(doc);
  const media = { ...doc.media };
  const result = queue.then(() => write(label, doc.id, data, media, named));
  queue = result.catch(() => {});
  return result;
}

async function write(label, docId, data, media, named) {
  const versions = await list(docId);
  if (versions[0]?.data === data) {
    // Nothing changed: keep one snapshot, but give it the name the user asked for.
    if (named) await db.put('versions', Object.assign(versions[0], { label }));
    return versions[0];
  }
  const number = (versions[0]?.number || 0) + 1;
  const entry = { key: uid(), docId, number, label, time: Date.now(), data, media };
  await db.put('versions', entry);
  for (const old of versions.slice(KEEP - 1)) await db.delete('versions', old.key);
  return entry;
}

const safely = (p) => p.catch((err) => {
  console.warn(err);
  toast('The version could not be stored in this browser.', 'error');
});

async function manualVersion() {
  if (!app.doc) return;
  const input = el('input', { type: 'text', placeholder: 'What changed? (optional)', style: { width: '100%' } });
  const ok = await dialog('Save a version', input, [{ label: 'Cancel', value: false }, { label: 'Save version', value: true, primary: true }]);
  if (!ok) return;
  const v = await safely(saveVersion(input.value.trim() || 'Saved by you', app.doc, { named: true }));
  if (v) toast(`Version ${v.number} saved.`);
}

async function history() {
  if (!app.doc) return;
  app.flush();
  const doc = app.doc;
  const versions = await list(doc.id);
  await dialog('Version history', (close) => {
    if (!versions.length) return el('p.muted', 'No versions yet. Use “Save version”, or save the file, to create one.');
    return el('div.versions', versions.map((v) => {
      const state = JSON.parse(v.data);
      return el('div.version',
        renderScaled(state.slides[0], { ...state, media: v.media }, 110),
        el('div.info', el('strong', `Version ${v.number}`), el('span', v.label), el('small.muted', `${new Date(v.time).toLocaleString()} · ${state.slides.length} slides`)),
        button('Restore', async () => {
          await safely(saveVersion('Before restoring', doc));
          app.activate(doc.id);
          app.commit((d) => {
            Object.assign(d.media, v.media);
            Object.assign(d, JSON.parse(v.data));
            app.session().slide = 0;
          });
          close();
          toast(`Version ${v.number} restored.`);
        }, { class: 'outline' }));
    }));
  }, [], { class: 'wide' });
}

app.on('saved', (doc) => safely(saveVersion('Saved to file', doc)));
// Keep the original of every document so the first edit can always be undone later.
app.on('opened', (doc) => safely(list(doc.id).then((v) => (v.length ? null : saveVersion('Opened', doc)))));
// While editing, take an automatic snapshot at most every five minutes.
const last = new Map();
const auto = debounce(() => {
  const doc = app.doc;
  if (!doc || Date.now() - (last.get(doc.id) || 0) < 5 * 60 * 1000) return;
  last.set(doc.id, Date.now());
  safely(saveVersion('Automatic', doc));
}, 3000);
app.on('opened', (doc) => last.set(doc.id, Date.now()));
app.on('change', auto);
app.on('forgotten', async (docId) => {
  if (app.docs.some((d) => d.id === docId)) return;
  for (const v of await db.byDoc(docId)) await db.delete('versions', v.key);
});

headerButton('editor', button('History', history, { icon: 'history', title: 'Version history' }), 20);
ribbonGroup('View', 'Versions', [button('Save version', manualVersion), button('Version history', history)], { order: 1 });
