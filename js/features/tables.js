// Tables with preset styles, chosen when inserting and changeable while editing.
import { el, uid, clone } from '../core/util.js';
import { app } from '../core/app.js';
import { editor, beginEdit } from '../core/editor.js';
import { registerRenderer, textElement } from '../core/render.js';
import { TABLE_STYLES, cellLook } from '../core/tablestyles.js';
import { button, dialog, ribbonGroup, setTab } from '../core/ui.js';

registerRenderer('table', (obj) => {
  const table = el('table.ptable');
  table.style.width = obj.w + 'px';
  table.append(el('colgroup', obj.colW.map((w) => el('col', { style: { width: (w / obj.colW.reduce((a, b) => a + b, 0)) * 100 + '%' } }))));
  obj.rows.forEach((row, r) => {
    const tr = el('tr', { style: { height: obj.rowH[r] + 'px' } });
    row.forEach((cell, c) => {
      if (cell.merged) return;
      const look = cellLook(obj, r, c);
      const text = textElement(cell.paras, `${r},${c}`, '');
      const td = el('td', { colSpan: cell.cs || 1, rowSpan: cell.rs || 1 }, text);
      td.style.background = look.fill || 'transparent';
      td.style.color = look.color || '';
      if (look.bold) td.style.fontWeight = '700';
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        const b = look.borders[side];
        td.style['border' + side] = b ? `${b.width}px solid ${b.color}` : '0 solid transparent';
      }
      // Preset bold applies to runs that have not chosen their own weight.
      if (look.bold) text.querySelectorAll('span').forEach((s) => (s.style.fontWeight = '700'));
      tr.append(td);
    });
    table.append(tr);
  });
  return table;
});

const newCell = () => ({ paras: [{ align: 'left', runs: [{ t: '', size: 16 }] }] });

export function makeTable(rows, cols, style) {
  const w = app.doc.width * 0.8;
  const h = rows * 36;
  return {
    id: uid(), type: 'table', rot: 0, x: (app.doc.width - w) / 2, y: Math.max(20, (app.doc.height - h) / 2), w, h,
    style, header: true, banded: true,
    colW: Array(cols).fill(w / cols), rowH: Array(rows).fill(36),
    rows: Array.from({ length: rows }, () => Array.from({ length: cols }, newCell)),
  };
}

/** A grid of small previews; `onpick` receives the preset id. */
function gallery(current, onpick) {
  const box = el('div.table-gallery', { role: 'listbox', 'aria-label': 'Table styles' });
  for (const [id, style] of Object.entries(TABLE_STYLES)) {
    const sample = { style: id, header: true, banded: true, rows: [[{}, {}, {}], [{}, {}, {}], [{}, {}, {}]] };
    const grid = el('table', sample.rows.map((row, r) => el('tr', row.map((_, c) => {
      const look = cellLook(sample, r, c);
      const td = el('td', el('i', { style: { background: look.color || '#333' } }));
      td.style.background = look.fill || '#fff';
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        const b = look.borders[side];
        td.style['border' + side] = b ? `1px solid ${b.color}` : '0';
      }
      return td;
    }))));
    const btn = button('', () => {
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      onpick(id);
    }, { title: style.name });
    btn.dataset.style = id;
    btn.setAttribute('aria-selected', String(id === current));
    btn.append(grid);
    box.append(btn);
  }
  return box;
}

async function insertTable() {
  if (!app.doc) return;
  let style = 'maroon';
  const rows = el('input', { type: 'number', value: 4, min: 1, max: 30 });
  const cols = el('input', { type: 'number', value: 4, min: 1, max: 15 });
  const body = el('div',
    el('div.row', el('label', 'Rows ', rows), el('label', 'Columns ', cols)),
    el('p.muted', 'Choose a style'),
    gallery(style, (id) => (style = id)));
  const ok = await dialog('Insert table', body, [{ label: 'Cancel', value: false }, { label: 'Insert', value: true, primary: true }]);
  if (!ok) return;
  const n = (input, max) => Math.max(1, Math.min(max, Math.round(Number(input.value)) || 1));
  app.addObject(makeTable(n(rows, 30), n(cols, 15), style));
  setTab('Table');
}

const current = () => (app.selected.length === 1 && app.selected[0].type === 'table' ? app.selected[0] : null);

/** Cell the user is typing in, falling back to the last one they used. */
let lastCell = [0, 0];
app.on('editstart', () => {
  const key = editor.editing?.key;
  if (key?.includes(',')) lastCell = key.split(',').map(Number);
});

function change(fn) {
  app.flush();
  const table = current();
  if (!table) return;
  app.commit(() => {
    fn(table);
    table.w = table.colW.reduce((a, b) => a + b, 0);
    table.h = table.rowH.reduce((a, b) => a + b, 0);
  });
}

// Splitting merged cells first keeps row and column edits predictable.
const unmerge = (t) => t.rows.flat().forEach((c) => { delete c.cs; delete c.rs; delete c.merged; });
const blankLike = (cell) => {
  const copy = clone(cell || newCell());
  copy.paras = [{ ...copy.paras[0], runs: [{ ...copy.paras[0].runs[0], t: '' }] }];
  return copy;
};

const addRow = (after) => change((t) => {
  unmerge(t);
  const r = Math.min(lastCell[0], t.rows.length - 1);
  t.rows.splice(r + after, 0, t.rows[r].map(blankLike));
  t.rowH.splice(r + after, 0, t.rowH[r]);
});
const addCol = (after) => change((t) => {
  unmerge(t);
  const c = Math.min(lastCell[1], t.colW.length - 1);
  const total = t.w;
  t.rows.forEach((row) => row.splice(c + after, 0, blankLike(row[c])));
  t.colW.splice(c + after, 0, t.colW[c]);
  const k = total / t.colW.reduce((a, b) => a + b, 0);
  t.colW = t.colW.map((v) => v * k);
});
const delRow = () => change((t) => {
  if (t.rows.length < 2) return;
  unmerge(t);
  const r = Math.min(lastCell[0], t.rows.length - 1);
  t.rows.splice(r, 1);
  t.rowH.splice(r, 1);
});
const delCol = () => change((t) => {
  if (t.colW.length < 2) return;
  unmerge(t);
  const c = Math.min(lastCell[1], t.colW.length - 1);
  t.rows.forEach((row) => row.splice(c, 1));
  t.colW.splice(c, 1);
});

app.on('resizing', ({ obj, start }) => {
  if (obj.type !== 'table') return;
  obj.colW = obj.colW.map((v) => (v * obj.w) / (obj.colW.reduce((a, b) => a + b, 0) || start.w));
  const total = obj.rowH.reduce((a, b) => a + b, 0);
  obj.rowH = obj.rowH.map((v) => (v * obj.h) / total);
});

const applyStyle = (id) => change((t) => {
  t.style = id;
  t.rows.flat().forEach((c) => delete c.fill);
});

const contextual = { when: () => !!current() };
let shown = '';
const galleryHost = el('div.ribbon-gallery');
ribbonGroup('Table', 'Table styles', [galleryHost], {
  ...contextual, order: 1,
  update: () => {
    const t = current();
    if (!t) return;
    header.setAttribute('aria-pressed', String(!!t.header));
    banded.setAttribute('aria-pressed', String(!!t.banded));
    if (shown === t.style && galleryHost.firstChild) return;
    shown = t.style;
    galleryHost.replaceChildren(gallery(t.style, applyStyle));
  },
});
const header = button('Header row', () => change((t) => (t.header = !t.header)));
const banded = button('Banded rows', () => change((t) => (t.banded = !t.banded)));
ribbonGroup('Table', 'Options', [header, banded], { ...contextual, order: 2 });
ribbonGroup('Table', 'Rows and columns', [
  button('Row above', () => addRow(0)), button('Row below', () => addRow(1)),
  button('Column left', () => addCol(0)), button('Column right', () => addCol(1)),
  button('Delete row', delRow), button('Delete column', delCol),
], { ...contextual, order: 3 });
ribbonGroup('Insert', 'Table', [button('Table', insertTable)], { order: 10 });

// Tab moves between cells while typing in a table.
document.addEventListener('keydown', (e) => {
  const edit = editor.editing;
  if (e.key !== 'Tab' || !edit?.key.includes(',')) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const cells = [...edit.node.closest('table').querySelectorAll('[data-edit]')].map((n) => n.dataset.edit);
  const next = cells[(cells.indexOf(edit.key) + (e.shiftKey ? cells.length - 1 : 1)) % cells.length];
  const id = edit.id;
  beginEdit(id, next);
}, true);
