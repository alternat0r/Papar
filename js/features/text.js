// Rich text formatting: applies to the selection while typing, or to whole boxes when selected.
import { app } from '../core/app.js';
import { editor } from '../core/editor.js';
import { button, select, colorPicker, ribbonGroup } from '../core/ui.js';

const FONTS = ['Calibri', 'Arial', 'Calibri Light', 'Cambria', 'Courier New', 'Georgia', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 44, 54, 66, 80, 96];
let saved = null; // last text selection, restored after using a dropdown or colour picker

document.addEventListener('selectionchange', () => {
  const e = editor.editing;
  const sel = getSelection();
  if (e && sel.rangeCount && e.node.contains(sel.anchorNode)) saved = sel.getRangeAt(0).cloneRange();
});
let pendingSize = null; // size chosen with only a caret, applied as the user types
app.on('editstart', () => {
  saved = null;
  pendingSize = null;
});

/** execCommand only knows sizes 1-7, so text is marked with 7 and then rewritten. */
function applyPendingSize() {
  if (!pendingSize || !editor.editing) return;
  for (const f of editor.editing.node.querySelectorAll('font[size="7"], span[style*="xxx-large"]')) {
    f.removeAttribute('size');
    f.style.fontSize = (pendingSize * 4) / 3 + 'px';
    f.querySelectorAll('[style*="font-size"]').forEach((n) => (n.style.fontSize = ''));
  }
}
document.addEventListener('input', applyPendingSize);

function restore() {
  const e = editor.editing;
  if (!e) return false;
  e.node.focus({ preventScroll: true });
  if (saved) {
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(saved);
  }
  return true;
}

const allParas = (obj) => (obj.paras ? [obj.paras] : obj.rows ? obj.rows.flat().map((c) => c.paras) : []).flat();
const eachRun = (fn) => app.updateSelected((o) => allParas(o).forEach((p) => p.runs.forEach(fn)));
const eachPara = (fn) => app.updateSelected((o) => allParas(o).forEach(fn));

/** Paragraph elements touched by the current text selection. */
function selectedLines() {
  const e = editor.editing;
  const range = saved;
  const lines = [...e.node.children];
  if (!range) return lines;
  const hit = lines.filter((l) => range.intersectsNode(l));
  return hit.length ? hit : lines;
}

function exec(command, value) {
  document.execCommand('styleWithCSS', false, true);
  document.execCommand(command, false, value);
}

function toggle(key, command) {
  if (restore()) return exec(command);
  const runs = app.selected.flatMap(allParas).flatMap((p) => p.runs);
  const on = !runs.every((r) => r[key]);
  eachRun((r) => (r[key] = on));
}

function setColor(key, command, value) {
  if (restore()) return exec(command, value || (key === 'highlight' ? 'transparent' : '#000000'));
  eachRun((r) => (value ? (r[key] = value) : delete r[key]));
}

function setSize(pt) {
  if (restore()) {
    pendingSize = pt;
    document.execCommand('styleWithCSS', false, false);
    document.execCommand('fontSize', false, '7');
    return applyPendingSize();
  }
  eachRun((r) => (r.size = pt));
}

function setFont(font) {
  if (restore()) return exec('fontName', font);
  eachRun((r) => (r.font = font));
}

function setAlign(align) {
  if (restore()) return selectedLines().forEach((l) => (l.style.textAlign = align));
  eachPara((p) => (p.align = align));
}

function renumber(node) {
  let n = 0;
  for (const line of node.children) {
    n = line.dataset.bullet === 'number' ? n + 1 : 0;
    if (n) line.dataset.num = n + '.';
  }
}

function setBullet(kind) {
  if (restore()) {
    const lines = selectedLines();
    const off = lines.every((l) => l.dataset.bullet === kind);
    lines.forEach((l) => (off ? delete l.dataset.bullet : (l.dataset.bullet = kind)));
    return renumber(editor.editing.node);
  }
  const off = app.selected.flatMap(allParas).every((p) => p.bullet === kind);
  eachPara((p) => (off ? delete p.bullet : (p.bullet = kind)));
}

function indent(by) {
  const next = (v) => Math.max(0, Math.min(4, (Number(v) || 0) + by));
  if (restore()) {
    return selectedLines().forEach((l) => {
      const v = next(l.dataset.level);
      v ? (l.dataset.level = v) : delete l.dataset.level;
    });
  }
  eachPara((p) => (p.level = next(p.level)));
}

document.addEventListener('keydown', (e) => {
  if (!editor.editing) return;
  if (e.key === 'Tab') {
    e.preventDefault();
    indent(e.shiftKey ? -1 : 1);
  }
  if (e.key === 'Enter' && !e.shiftKey) setTimeout(() => editor.editing && renumber(editor.editing.node));
});

const font = select('Font', FONTS, setFont);
const size = select('Font size', SIZES.map(String), (v) => setSize(Number(v)));
const valign = select('Vertical alignment', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], (v) => app.updateSelected((o) => (o.valign = v)));

const show = () => {
  const obj = app.selected[0];
  const run = obj && allParas(obj)[0]?.runs[0];
  font.value = run?.font || 'Calibri';
  size.value = String(run?.size || 18);
  valign.value = obj?.valign || 'top';
};

ribbonGroup('Home', 'Font', [
  font, size,
  button('B', () => toggle('b', 'bold'), { title: 'Bold (Ctrl+B)', class: 'fmt-b' }),
  button('I', () => toggle('i', 'italic'), { title: 'Italic (Ctrl+I)', class: 'fmt-i' }),
  button('U', () => toggle('u', 'underline'), { title: 'Underline (Ctrl+U)', class: 'fmt-u' }),
  button('S', () => toggle('s', 'strikeThrough'), { title: 'Strikethrough', class: 'fmt-s' }),
  colorPicker('Text', '#800000', (v) => setColor('color', 'foreColor', v)),
  colorPicker('Marker', '#ffe066', (v) => setColor('highlight', 'hiliteColor', v), { clear: true }),
], { order: 10, update: show });
ribbonGroup('Home', 'Paragraph', [
  button('⯇≡', () => setAlign('left'), { title: 'Align left' }),
  button('≡', () => setAlign('center'), { title: 'Align centre' }),
  button('≡⯈', () => setAlign('right'), { title: 'Align right' }),
  button('☰', () => setAlign('justify'), { title: 'Justify' }),
  button('• List', () => setBullet('bullet'), { title: 'Bulleted list' }),
  button('1. List', () => setBullet('number'), { title: 'Numbered list' }),
  button('⇤', () => indent(-1), { title: 'Decrease indent (Shift+Tab)' }),
  button('⇥', () => indent(1), { title: 'Increase indent (Tab)' }),
  valign,
], { order: 20 });
