// Reads a PowerPoint (.pptx) package into a Papar document, following layout and master inheritance.
import { uid } from '../core/util.js';
import { EMU, addMedia } from '../core/model.js';
import { TABLE_STYLES } from '../core/tablestyles.js';
import { SHAPES } from './shapes.js';

const px = (v) => Number(v || 0) / EMU;
const kids = (node, name) => [...(node?.children || [])].filter((c) => !name || c.localName === name);
const kid = (node, ...path) => path.reduce((n, name) => kids(n, name)[0], node);
const all = (node, name) => [...(node?.getElementsByTagNameNS('*', name) || [])];
const attr = (node, name) => node?.getAttribute(name) ?? undefined;
const relAttr = (node, name) => node?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', name);
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', bmp: 'image/bmp', webp: 'image/webp' };

export async function readPptx(file) {
  const zip = await window.JSZip.loadAsync(file);
  const cache = new Map();

  const xml = async (path) => {
    if (!cache.has(path)) {
      const entry = zip.file(path);
      cache.set(path, entry ? new DOMParser().parseFromString(await entry.async('string'), 'application/xml') : null);
    }
    return cache.get(path);
  };
  const resolve = (from, target) => {
    if (target.startsWith('/')) return target.slice(1);
    const parts = from.split('/').slice(0, -1);
    for (const p of target.split('/')) p === '..' ? parts.pop() : p !== '.' && parts.push(p);
    return parts.join('/');
  };
  const relsOf = async (path) => {
    const slash = path.lastIndexOf('/');
    const doc = await xml(`${path.slice(0, slash + 1)}_rels/${path.slice(slash + 1)}.rels`);
    const map = {};
    for (const r of all(doc, 'Relationship')) {
      if (attr(r, 'TargetMode') === 'External') continue;
      map[attr(r, 'Id')] = { type: attr(r, 'Type').split('/').pop(), path: resolve(path, attr(r, 'Target')) };
    }
    return map;
  };
  const relByType = (rels, type) => Object.values(rels).find((r) => r.type === type)?.path;

  const presPath = relByType(await relsOf(''), 'officeDocument') || 'ppt/presentation.xml';
  const pres = (await xml(presPath))?.documentElement;
  if (!pres) throw new Error('Not a PowerPoint file');
  const presRels = await relsOf(presPath);
  const size = kid(pres, 'sldSz');

  const doc = {
    id: uid(),
    name: file.name.replace(/\.[^.]+$/, ''),
    width: px(attr(size, 'cx')) || 960,
    height: px(attr(size, 'cy')) || 720,
    media: {},
    slides: [],
  };

  const mediaFor = async (path) => {
    const entry = zip.file(path);
    const mime = MIME[path.split('.').pop().toLowerCase()];
    if (!entry || !mime) return null; // e.g. EMF/WMF, which browsers cannot draw
    return addMedia(doc, `data:${mime};base64,${await entry.async('base64')}`);
  };

  // ----- colours -----
  const themeFor = async (masterRels) => {
    const theme = await xml(relByType(masterRels, 'theme') || '');
    const colors = {};
    for (const c of kids(all(theme, 'clrScheme')[0])) {
      const v = kids(c)[0];
      colors[c.localName] = '#' + (attr(v, 'lastClr') || attr(v, 'val') || '000000').toLowerCase();
    }
    const fonts = {
      mj: attr(kid(all(theme, 'majorFont')[0], 'latin'), 'typeface'),
      mn: attr(kid(all(theme, 'minorFont')[0], 'latin'), 'typeface'),
    };
    return { colors, fonts };
  };

  const PRESETS = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00' };
  /** Colour from a node that holds srgbClr / schemeClr / sysClr / prstClr. */
  function color(node, ctx) {
    const c = kids(node).find((n) => n.localName.endsWith('Clr'));
    if (!c) return undefined;
    let hex;
    if (c.localName === 'srgbClr') hex = '#' + attr(c, 'val');
    else if (c.localName === 'sysClr') hex = '#' + (attr(c, 'lastClr') || '000000');
    else if (c.localName === 'prstClr') hex = PRESETS[attr(c, 'val')];
    else if (c.localName === 'schemeClr') {
      let key = attr(c, 'val');
      key = ctx.clrMap[key] || key;
      hex = key === 'phClr' ? ctx.phClr : ctx.theme.colors[key];
    }
    if (!hex) return undefined;
    let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mod = Number(attr(kid(c, 'lumMod'), 'val') ?? 1e5) / 1e5;
    const off = Number(attr(kid(c, 'lumOff'), 'val') ?? 0) / 1e5;
    const tint = Number(attr(kid(c, 'tint'), 'val') ?? 1e5) / 1e5;
    const shade = Number(attr(kid(c, 'shade'), 'val') ?? 1e5) / 1e5;
    rgb = rgb.map((v) => Math.min(255, Math.max(0, Math.round((255 - (255 - v * mod - 255 * off) * tint) * shade))));
    return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  /** Returns a colour, null for an explicit "no fill", or undefined when unspecified. */
  function fillOf(node, ctx) {
    for (const c of kids(node)) {
      if (c.localName === 'noFill') return null;
      if (c.localName === 'solidFill') return color(c, ctx);
      if (c.localName === 'gradFill') return color(all(c, 'gs')[0], ctx);
    }
    return undefined;
  }

  // ----- text -----
  function paragraphs(txBody, styles, ctx) {
    const out = [];
    for (const p of kids(txBody, 'p')) {
      const pPr = kid(p, 'pPr');
      const level = Math.min(4, Number(attr(pPr, 'lvl') || 0));
      // Later entries win: master, layout, shape list style, then the paragraph itself.
      const chain = styles.map((s) => kid(s, `lvl${level + 1}pPr`)).concat(pPr).filter(Boolean);
      const pick = (fn) => chain.reduce((acc, n) => fn(n) ?? acc, undefined);
      const align = { l: 'left', ctr: 'center', r: 'right', just: 'justify' }[pick((n) => attr(n, 'algn'))] || 'left';
      const bulletKind = pick((n) => (kid(n, 'buNone') ? 'none' : kid(n, 'buAutoNum') ? 'number' : kid(n, 'buChar') || kid(n, 'buBlip') ? 'bullet' : undefined));
      const defaults = chain.map((n) => kid(n, 'defRPr')).filter(Boolean);
      // Table styles and shape styles outrank the presentation-wide default text colour.
      const ownColor = (n) => !(ctx.styleColor && n.parentNode?.parentNode === ctx.defaultStyle);

      const runProps = (rPr) => {
        const list = [...defaults, rPr].filter(Boolean);
        const get = (fn) => list.reduce((acc, n) => fn(n) ?? acc, undefined);
        const flag = (name) => ['1', 'true'].includes(get((n) => attr(n, name)));
        const u = get((n) => attr(n, 'u'));
        const strike = get((n) => attr(n, 'strike'));
        let font = get((n) => attr(kid(n, 'latin'), 'typeface'));
        if (font?.startsWith('+')) font = ctx.theme.fonts[font.slice(1, 3)];
        const run = {
          size: ((Number(get((n) => attr(n, 'sz'))) || (ctx.defaultSize || 18) * 100) / 100) * ctx.fontScale,
          b: flag('b') || undefined,
          i: flag('i') || undefined,
          u: (u && u !== 'none') || undefined,
          s: (strike && strike !== 'noStrike') || undefined,
          font: font && font !== 'Calibri' ? font : undefined,
          color: get((n) => (kid(n, 'solidFill') && ownColor(n) ? color(kid(n, 'solidFill'), ctx) : undefined)) || ctx.textColor,
          highlight: kid(rPr, 'highlight') ? color(kid(rPr, 'highlight'), ctx) : undefined,
        };
        return JSON.parse(JSON.stringify(run));
      };

      let para = { align, bullet: bulletKind && bulletKind !== 'none' ? bulletKind : undefined, level: level || undefined, runs: [] };
      for (const node of kids(p)) {
        if (node.localName === 'r' || node.localName === 'fld') {
          para.runs.push({ t: kid(node, 't')?.textContent || '', ...runProps(kid(node, 'rPr')) });
        } else if (node.localName === 'br') {
          // A manual line break becomes its own paragraph without a bullet.
          if (!para.runs.length) para.runs.push({ t: '', ...runProps(kid(node, 'rPr')) });
          out.push(para);
          para = { ...para, bullet: undefined, runs: [] };
        }
      }
      if (!para.runs.length) para.runs.push({ t: '', ...runProps(kid(p, 'endParaRPr')) });
      if (!para.runs.some((r) => r.t)) delete para.bullet;
      out.push(JSON.parse(JSON.stringify(para)));
    }
    return out;
  }

  // ----- shapes -----
  const phOf = (sp) => kid(kids(sp).find((c) => c.localName.startsWith('nv')), 'nvPr', 'ph');
  function findPh(tree, ph) {
    if (!ph) return undefined;
    const type = attr(ph, 'type') || 'body';
    const idx = attr(ph, 'idx');
    const same = (t) => t === type || (type === 'ctrTitle' && t === 'title') || (type === 'subTitle' && t === 'body') || (type === 'obj' && t === 'body');
    const shapes = kids(tree, 'sp');
    return shapes.find((s) => idx !== undefined && attr(phOf(s), 'idx') === idx)
      || shapes.find((s) => phOf(s) && same(attr(phOf(s), 'type') || 'body'));
  }

  const boxOf = (xfrm) => {
    const off = kid(xfrm, 'off');
    const ext = kid(xfrm, 'ext');
    if (!off || !ext) return null;
    return {
      x: px(attr(off, 'x')), y: px(attr(off, 'y')), w: px(attr(ext, 'cx')), h: px(attr(ext, 'cy')),
      rot: Number(attr(xfrm, 'rot') || 0) / 60000, flipH: attr(xfrm, 'flipH') === '1', flipV: attr(xfrm, 'flipV') === '1',
    };
  };
  /** Apply a group's child-coordinate transform. */
  const place = (box, t) => ({ ...box, x: t.x + box.x * t.sx, y: t.y + box.y * t.sy, w: box.w * t.sx, h: box.h * t.sy });

  async function readTree(tree, ctx, out, t = { x: 0, y: 0, sx: 1, sy: 1 }, onlyDecor = false) {
    for (const node of kids(tree)) {
      if (node.localName === 'AlternateContent') {
        await readTree(kid(node, 'Fallback') || kid(node, 'Choice'), ctx, out, t, onlyDecor);
        continue;
      }
      if (onlyDecor && node.localName !== 'grpSp' && phOf(node)) continue;
      if (node.localName === 'grpSp') {
        const xfrm = kid(node, 'grpSpPr', 'xfrm');
        const outer = boxOf(xfrm);
        const chOff = kid(xfrm, 'chOff');
        const chExt = kid(xfrm, 'chExt');
        let next = t;
        if (outer && chOff && chExt) {
          const o = place(outer, t);
          const sx = o.w / (px(attr(chExt, 'cx')) || 1) || 1;
          const sy = o.h / (px(attr(chExt, 'cy')) || 1) || 1;
          next = { sx, sy, x: o.x - px(attr(chOff, 'x')) * sx, y: o.y - px(attr(chOff, 'y')) * sy };
        }
        await readTree(node, ctx, out, next, onlyDecor);
      } else if (node.localName === 'sp' || node.localName === 'cxnSp') {
        readShape(node, ctx, out, t);
      } else if (node.localName === 'pic') {
        await readPicture(node, ctx, out, t);
      } else if (node.localName === 'graphicFrame') {
        readTable(node, ctx, out, t);
      }
    }
  }

  function readShape(sp, ctx, out, t) {
    const ph = phOf(sp);
    const layoutPh = findPh(ctx.layoutTree, ph);
    const masterPh = findPh(ctx.masterTree, layoutPh ? phOf(layoutPh) : ph);
    const spPr = kid(sp, 'spPr');
    const inherited = [masterPh, layoutPh, sp].filter(Boolean);
    const box = inherited.map((s) => boxOf(kid(s, 'spPr', 'xfrm'))).filter(Boolean).at(-1);
    if (!box) return;
    const b = place(box, t);
    const prst = attr(kid(spPr, 'prstGeom'), 'prst') || 'rect';
    const style = kid(sp, 'style');
    const ln = kid(spPr, 'ln');
    let fill = fillOf(spPr, ctx);
    if (fill === undefined && style && attr(kid(style, 'fillRef'), 'idx') !== '0') fill = color(kid(style, 'fillRef'), ctx);
    let stroke = fillOf(ln, ctx);
    if (stroke === undefined && style && attr(kid(style, 'lnRef'), 'idx') !== '0') stroke = color(kid(style, 'lnRef'), ctx);
    const lineWidth = attr(ln, 'w') ? Math.max(0.5, px(attr(ln, 'w'))) : 1;

    if (sp.localName === 'cxnSp' || prst === 'line') {
      // A diagonal line becomes a rotated horizontal one.
      const dx = b.flipH ? -b.w : b.w;
      const dy = b.flipV ? -b.h : b.h;
      const length = Math.max(1, Math.hypot(dx, dy));
      const arrow = attr(kid(ln, 'tailEnd'), 'type') && attr(kid(ln, 'tailEnd'), 'type') !== 'none';
      out.push({
        id: uid(), type: 'shape', shape: arrow ? 'lineArrow' : 'line', x: b.x + b.w / 2 - length / 2, y: b.y + b.h / 2 - 10, w: length, h: 20,
        rot: (b.rot + (Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, line: stroke || '#000000', lineWidth, fill: null,
        paras: [{ align: 'center', runs: [{ t: '' }] }],
      });
      return;
    }

    const phType = ph ? attr(ph, 'type') || 'body' : null;
    const masterStyle = !ph ? kid(ctx.otherStyle) : /title/i.test(phType) && phType !== 'subTitle' ? ctx.titleStyle : /body|subTitle|obj/.test(phType) ? ctx.bodyStyle : ctx.otherStyle;
    const txBody = kid(sp, 'txBody');
    const styles = [ctx.defaultStyle, ph ? masterStyle : null, ...inherited.map((s) => kid(s, 'txBody', 'lstStyle'))].filter(Boolean);
    const bodyPrs = inherited.map((s) => kid(s, 'txBody', 'bodyPr')).filter(Boolean);
    const anchor = bodyPrs.reduce((acc, n) => attr(n, 'anchor') ?? acc, undefined);
    const fontScale = Number(attr(kid(bodyPrs.at(-1), 'normAutofit'), 'fontScale') ?? 1e5) / 1e5;
    const fontRef = style ? color(kid(style, 'fontRef'), ctx) : undefined;
    const paras = txBody ? paragraphs(txBody, styles, { ...ctx, fontScale, textColor: fontRef || ctx.textColor, styleColor: !!fontRef }) : [];
    const hasText = paras.some((p) => p.runs.some((r) => r.t));
    const isText = attr(kid(sp, 'nvSpPr', 'cNvSpPr'), 'txBox') === '1' || !!ph || (prst === 'rect' && !fill && !stroke);
    const valign = { ctr: 'middle', b: 'bottom', t: 'top' }[anchor];
    const common = { id: uid(), x: b.x, y: b.y, w: b.w, h: b.h, rot: (b.rot + 360) % 360, fill: fill || null, line: stroke || null, lineWidth };

    if (isText) {
      // Empty placeholders are prompts in PowerPoint; they are not part of the slide.
      if (ph && !hasText && !fill && !stroke) return;
      out.push({ ...common, type: 'text', valign: valign || 'top', paras: paras.length ? paras : [{ align: 'left', runs: [{ t: '' }] }] });
    } else {
      out.push({ ...common, type: 'shape', shape: SHAPES[prst] ? prst : 'rect', valign: valign || (txBody ? 'top' : 'middle'), paras: paras.length ? paras : [{ align: 'center', runs: [{ t: '' }] }] });
    }
  }

  async function readPicture(pic, ctx, out, t) {
    const ph = phOf(pic);
    const layoutPh = findPh(ctx.layoutTree, ph);
    const box = boxOf(kid(pic, 'spPr', 'xfrm')) || boxOf(kid(layoutPh, 'spPr', 'xfrm'));
    const blipFill = kid(pic, 'blipFill');
    const rel = ctx.rels[relAttr(kid(blipFill, 'blip'), 'embed')];
    if (!box || !rel) return;
    const media = await mediaFor(rel.path);
    if (!media) return void (ctx.skipped.count++);
    const src = kid(blipFill, 'srcRect');
    const part = (n) => Math.max(0, Number(attr(src, n) || 0) / 1e5);
    const b = place(box, t);
    out.push({ id: uid(), type: 'image', media, alt: attr(kid(pic, 'nvPicPr', 'cNvPr'), 'descr') || '', x: b.x, y: b.y, w: b.w, h: b.h, rot: (b.rot + 360) % 360, crop: { l: part('l'), t: part('t'), r: part('r'), b: part('b') } });
  }

  function readTable(frame, ctx, out, t) {
    const tbl = all(frame, 'tbl')[0];
    const box = boxOf(kid(frame, 'xfrm'));
    if (!tbl || !box) return void (ctx.skipped.count++); // charts and SmartArt are not supported
    const own = /^papar-table:(\w+);(\d);(\d)/.exec(attr(kid(frame, 'nvGraphicFramePr', 'cNvPr'), 'descr') || '');
    const tblPr = kid(tbl, 'tblPr');
    const header = own ? own[2] === '1' : attr(tblPr, 'firstRow') === '1';
    const banded = own ? own[3] === '1' : attr(tblPr, 'bandRow') === '1';
    const b = place(box, t);
    const colW = kids(kid(tbl, 'tblGrid'), 'gridCol').map((c) => px(attr(c, 'w')) * t.sx);
    const trs = kids(tbl, 'tr');
    const rowH = trs.map((tr) => px(attr(tr, 'h')) * t.sy);
    let explicit = false;
    const rows = trs.map((tr) => kids(tr, 'tc').map((tc) => {
      const fill = fillOf(kid(tc, 'tcPr'), ctx);
      if (fill !== undefined) explicit = true;
      const cell = { paras: paragraphs(kid(tc, 'txBody'), [ctx.defaultStyle], { ...ctx, fontScale: 1, textColor: undefined, styleColor: true }) };
      if (!cell.paras.length) cell.paras = [{ align: 'left', runs: [{ t: '' }] }];
      if (Number(attr(tc, 'gridSpan')) > 1) cell.cs = Number(attr(tc, 'gridSpan'));
      if (Number(attr(tc, 'rowSpan')) > 1) cell.rs = Number(attr(tc, 'rowSpan'));
      if (attr(tc, 'hMerge') === '1') cell.merged = 'h';
      if (attr(tc, 'vMerge') === '1') cell.merged = 'v';
      if (!own && fill !== undefined) cell.fill = fill;
      return cell;
    }));
    // Papar's own tables keep their preset; others keep their fills, or get a preset when theme styled.
    const style = own && TABLE_STYLES[own[1]] ? own[1] : explicit ? 'grid' : 'maroon';
    out.push({ id: uid(), type: 'table', rot: 0, x: b.x, y: b.y, w: colW.reduce((a, c) => a + c, 0), h: rowH.reduce((a, c) => a + c, 0), style, header, banded, colW, rowH, rows });
  }

  // ----- slides -----
  const skipped = { count: 0 };
  for (const id of kids(kid(pres, 'sldIdLst'), 'sldId')) {
    const path = presRels[relAttr(id, 'id')]?.path;
    const slideDoc = path && (await xml(path));
    if (!slideDoc) continue;
    const rels = await relsOf(path);
    const layoutPath = relByType(rels, 'slideLayout');
    const layoutRels = layoutPath ? await relsOf(layoutPath) : {};
    const masterPath = relByType(layoutRels, 'slideMaster');
    const masterRels = masterPath ? await relsOf(masterPath) : {};
    const layout = (await xml(layoutPath || ''))?.documentElement;
    const master = (await xml(masterPath || ''))?.documentElement;
    const root = slideDoc.documentElement;

    const clrMap = {};
    for (const a of kid(master, 'clrMap')?.attributes || []) clrMap[a.name] = a.value;
    const theme = await themeFor(masterRels);
    const ctx = {
      theme, clrMap, rels, skipped, fontScale: 1,
      layoutTree: kid(layout, 'cSld', 'spTree'),
      masterTree: kid(master, 'cSld', 'spTree'),
      titleStyle: kid(master, 'txStyles', 'titleStyle'),
      bodyStyle: kid(master, 'txStyles', 'bodyStyle'),
      otherStyle: kid(master, 'txStyles', 'otherStyle'),
      defaultStyle: kid(pres, 'defaultTextStyle'),
    };
    ctx.textColor = theme.colors[clrMap.tx1 || 'dk1'];

    const slide = { id: uid(), layout: 'blank', bg: '#ffffff', notes: '', transition: 'none', objects: [] };

    // Background: the slide's own, else the layout's, else the master's.
    for (const [node, nodeRels] of [[root, rels], [layout, layoutRels], [master, masterRels]]) {
      const bg = kid(node, 'cSld', 'bg');
      if (!bg) continue;
      const bgPr = kid(bg, 'bgPr');
      const blip = kid(bgPr, 'blipFill', 'blip');
      if (blip) {
        const media = nodeRels[relAttr(blip, 'embed')] && (await mediaFor(nodeRels[relAttr(blip, 'embed')].path));
        if (media) slide.objects.push({ id: uid(), type: 'image', media, alt: 'Background', x: 0, y: 0, w: doc.width, h: doc.height, rot: 0, crop: { l: 0, t: 0, r: 0, b: 0 } });
      } else {
        slide.bg = fillOf(bgPr, ctx) || color(kid(bg, 'bgRef'), ctx) || '#ffffff';
      }
      break;
    }

    // Decorations drawn on the master and layout sit behind the slide's own content.
    if (attr(root, 'showMasterSp') !== '0') {
      if (attr(layout, 'showMasterSp') !== '0') await readTree(ctx.masterTree, { ...ctx, rels: masterRels, layoutTree: null }, slide.objects, undefined, true);
      await readTree(ctx.layoutTree, { ...ctx, rels: layoutRels }, slide.objects, undefined, true);
    }
    await readTree(kid(root, 'cSld', 'spTree'), ctx, slide.objects);

    const transition = kids(all(root, 'transition')[0])[0]?.localName;
    if (transition) slide.transition = ['fade', 'push', 'wipe', 'cover'].includes(transition) ? transition : 'fade';

    const notes = await xml(relByType(rels, 'notesSlide') || '');
    const notesBody = all(notes, 'sp').find((s) => attr(phOf(s), 'type') === 'body');
    const written = paragraphs(kid(notesBody, 'txBody'), [], { ...ctx, defaultStyle: null, textColor: undefined, fontScale: 1, defaultSize: 12 });
    // Plain black is the default; dropping it keeps notes readable in dark mode.
    written.forEach((p) => p.runs.forEach((r) => r.color === '#000000' && delete r.color));
    slide.notes = written.some((p) => p.runs.some((r) => r.t.trim())) ? written : '';

    doc.slides.push(slide);
  }

  if (!doc.slides.length) throw new Error('The presentation has no slides');
  doc.skipped = skipped.count;
  return doc;
}
