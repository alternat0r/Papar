// Converts between the paragraph model and DOM (used for display and editing).
import { el } from './util.js';

export const DEFAULT_FONT = 'Calibri';
export const DEFAULT_SIZE = 18;
const PX_PER_PT = 4 / 3;

export function toDOM(paras, box) {
  box.textContent = '';
  const counters = [];
  for (const p of paras) {
    const level = p.level || 0;
    counters.length = level + 1;
    counters[level] = p.bullet === 'number' ? (counters[level] || 0) + 1 : 0;
    const first = p.runs[0] || {};
    const line = el('div.p', {
      style: { textAlign: p.align || 'left', fontSize: (first.size || DEFAULT_SIZE) * PX_PER_PT + 'px', color: first.color || '', fontFamily: first.font ? `"${first.font}"` : '' },
    });
    if (p.bullet) line.dataset.bullet = p.bullet;
    if (p.bullet === 'number') line.dataset.num = counters[level] + '.';
    if (level) line.dataset.level = level;
    if (!p.runs.some((r) => r.t)) line.classList.add('none');
    for (const r of p.runs) {
      if (!r.t) continue;
      const deco = [r.u && 'underline', r.s && 'line-through'].filter(Boolean).join(' ');
      line.append(
        el('span', {
          style: {
            fontWeight: r.b ? '700' : '400',
            fontStyle: r.i ? 'italic' : 'normal',
            textDecoration: deco,
            fontSize: (r.size || DEFAULT_SIZE) * PX_PER_PT + 'px',
            fontFamily: r.font ? `"${r.font}"` : '',
            color: r.color || '',
            backgroundColor: r.highlight || '',
          },
        }, r.t),
      );
    }
    if (!line.firstChild) line.append(el('br'));
    box.append(line);
  }
  return box;
}

export function toHex(color) {
  if (!color) return undefined;
  if (color.startsWith('#')) return color.toLowerCase();
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return undefined;
  const [r, g, b, a = 1] = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  if (!a) return undefined;
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Read formatting that applies to a text node, looking no higher than `root`. */
function styleOf(node, root, base) {
  const out = { ...base };
  const chain = [];
  for (let n = node.parentElement; n && n !== root; n = n.parentElement) chain.unshift(n);
  for (const n of chain) {
    const s = n.style;
    const tag = n.tagName;
    if (tag === 'B' || tag === 'STRONG') out.b = true;
    if (tag === 'I' || tag === 'EM') out.i = true;
    if (tag === 'U') out.u = true;
    if (tag === 'S' || tag === 'STRIKE') out.s = true;
    if (s.fontWeight) out.b = s.fontWeight === 'bold' || Number(s.fontWeight) >= 600;
    if (s.fontStyle) out.i = s.fontStyle === 'italic';
    const deco = s.textDecorationLine || s.textDecoration;
    if (deco) {
      out.u = deco.includes('underline');
      out.s = deco.includes('line-through');
    }
    if (s.fontSize.endsWith('px')) out.size = Math.round((parseFloat(s.fontSize) / PX_PER_PT) * 10) / 10;
    if (s.fontSize.endsWith('pt')) out.size = parseFloat(s.fontSize);
    const font = s.fontFamily || n.getAttribute('face');
    if (font) out.font = font.split(',')[0].replace(/["']/g, '').trim();
    const color = toHex(s.color || n.getAttribute('color'));
    if (color) out.color = color;
    if (s.backgroundColor) out.highlight = toHex(s.backgroundColor);
  }
  return out;
}

const BLOCK = /^(DIV|P|LI|H[1-6]|UL|OL)$/;

export function fromDOM(box, previous = []) {
  const base = { ...previous[0]?.runs[0] };
  delete base.t;
  // Only paragraph-level defaults are inherited; emphasis comes from the DOM.
  const inherit = { size: base.size, font: base.font, color: base.color };
  const paras = [];
  let cur = null;
  let lastStyle = { ...base };

  const open = (block) => {
    cur = {
      align: block?.style.textAlign || previous[0]?.align || 'left',
      bullet: block?.dataset.bullet,
      level: Number(block?.dataset.level) || undefined,
      runs: [],
    };
    paras.push(cur);
  };
  const push = (text, style) => {
    const clean = Object.fromEntries(Object.entries(style).filter(([, v]) => v !== undefined && v !== false && v !== ''));
    const last = cur.runs.at(-1);
    const key = (r) => JSON.stringify({ ...r, t: 0 });
    const next = { t: text, ...clean };
    if (last && key(last) === key(next)) last.t += text;
    else cur.runs.push(next);
    lastStyle = clean;
  };

  const walk = (node, block) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        const text = child.textContent.replace(/\u00a0/g, ' ').replace(/[\r\n]+/g, ' ');
        if (!text) continue;
        if (!cur) open(block);
        push(text, styleOf(child, box, inherit));
      } else if (child.tagName === 'BR') {
        if (!cur) open(block);
        // A trailing <br> only keeps the line open; it is not a new paragraph.
        if (child.nextSibling) {
          if (!cur.runs.length) push('', lastStyle);
          cur = null;
          if (child.nextSibling.nodeName !== 'BR' && !BLOCK.test(child.nextSibling.nodeName)) open(block);
        }
      } else if (BLOCK.test(child.tagName)) {
        const isList = child.tagName === 'UL' || child.tagName === 'OL';
        cur = null;
        if (!isList) open(child);
        walk(child, isList ? block : child);
        if (cur && !cur.runs.length) push('', { ...lastStyle, ...styleOfBlock(child) });
        cur = null;
      } else {
        walk(child, block);
      }
    }
  };
  const styleOfBlock = (b) => {
    const size = parseFloat(b.style.fontSize);
    return size ? { size: Math.round((size / PX_PER_PT) * 10) / 10 } : {};
  };

  walk(box, null);
  if (!paras.length) {
    open(null);
    cur.align = previous[0]?.align || 'left';
    cur.bullet = previous[0]?.bullet;
    push('', base);
  }
  for (const p of paras) if (!p.runs.length) p.runs.push({ t: '', ...inherit });
  return JSON.parse(JSON.stringify(paras));
}
