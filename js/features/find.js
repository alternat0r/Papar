// Find and replace across every slide, including shapes, tables and notes.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { button, dialog, ribbonGroup } from '../core/ui.js';

const parasOf = (o) => (o.paras ? o.paras : o.rows ? o.rows.flat().flatMap((c) => c.paras) : []);
const joined = (p) => p.runs.map((r) => r.t).join('');

function matches(query, matchCase) {
  const norm = (s) => (matchCase ? s : s.toLowerCase());
  const needle = norm(query);
  const found = [];
  if (!needle) return found;
  app.doc.slides.forEach((slide, index) => {
    for (const obj of slide.objects) {
      for (const p of parasOf(obj)) {
        const hay = norm(joined(p));
        for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + needle.length)) found.push({ index, obj, p, at });
      }
    }
  });
  return found;
}

/** Replace [at, at+length) in a paragraph; the new text takes the first character's format. */
function splice(p, at, length, text) {
  let pos = 0;
  let placed = false;
  for (const run of p.runs) {
    const start = pos;
    const end = (pos += run.t.length);
    if (end <= at || start >= at + length) continue;
    const head = run.t.slice(0, Math.max(0, at - start));
    const tail = run.t.slice(Math.max(0, at + length - start));
    run.t = head + (placed ? '' : text) + tail;
    placed = true;
  }
}

function open() {
  if (!app.doc) return;
  app.flush();
  const find = el('input', { type: 'search', placeholder: 'Find', autofocus: true });
  const replace = el('input', { type: 'text', placeholder: 'Replace with' });
  const matchCase = el('input', { type: 'checkbox' });
  const status = el('p.muted', { role: 'status' });
  let cursor = -1;

  const next = () => {
    const found = matches(find.value, matchCase.checked);
    if (!found.length) return (status.textContent = 'No matches.');
    cursor = (cursor + 1) % found.length;
    const hit = found[cursor];
    app.goto(hit.index);
    app.select([hit.obj.id]);
    status.textContent = `Match ${cursor + 1} of ${found.length}, on slide ${hit.index + 1}.`;
  };
  const replaceAll = () => {
    const found = matches(find.value, matchCase.checked);
    if (found.length) {
      // Work backwards so earlier positions stay valid.
      app.commit(() => [...found].reverse().forEach((m) => splice(m.p, m.at, find.value.length, replace.value)));
    }
    status.textContent = `Replaced ${found.length} match${found.length === 1 ? '' : 'es'}.`;
  };
  find.oninput = () => {
    cursor = -1;
    status.textContent = find.value ? `${matches(find.value, matchCase.checked).length} matches.` : '';
  };
  find.onkeydown = (e) => e.key === 'Enter' && next();

  dialog('Find and replace', el('div',
    el('div.row', find, button('Find next', next, { class: 'outline' })),
    el('div.row', replace, button('Replace all', replaceAll, { class: 'outline' })),
    el('label', matchCase, ' Match case'), status));
}

ribbonGroup('Home', 'Editing', [button('Find & replace', open, { icon: 'search', title: 'Find and replace (Ctrl+F)' })], { order: 70 });
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'f' && !document.querySelector('#editor').hidden && !document.querySelector('dialog[open]')) {
    e.preventDefault();
    open();
  }
});
