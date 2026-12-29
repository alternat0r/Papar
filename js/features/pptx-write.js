// Builds a PowerPoint (.pptx, Office Open XML) package from a Papar document.
import { EMU } from '../core/model.js';
import { cellLook } from '../core/tablestyles.js';

const emu = (px) => Math.round(px * EMU);
const esc = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
const CT = 'application/vnd.openxmlformats-officedocument.';

const rels = (list) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.includes('://') ? type : REL + type}" Target="${target}"/>`).join('')}</Relationships>`;

const hex = (c, fallback = '000000') => {
  const m = /^#?([0-9a-f]{6})/i.exec(c || '');
  return m ? m[1].toUpperCase() : fallback;
};
const solid = (c) => `<a:solidFill><a:srgbClr val="${hex(c)}"/></a:solidFill>`;
const fill = (c) => (c ? solid(c) : '<a:noFill/>');
const line = (c, w = 1, extra = '') => (c ? `<a:ln w="${emu(w)}">${solid(c)}${extra}</a:ln>` : '<a:ln><a:noFill/></a:ln>');

function runProps(r, tag, override = {}) {
  const color = r.color || override.color;
  const attrs = [
    'lang="en-US"',
    `sz="${Math.round((r.size || 18) * 100)}"`,
    `b="${r.b || override.bold ? 1 : 0}"`,
    `i="${r.i ? 1 : 0}"`,
    r.u ? 'u="sng"' : '',
    r.s ? 'strike="sngStrike"' : '',
  ].filter(Boolean).join(' ');
  const inner = solid(color || '#000000')
    + (r.highlight ? `<a:highlight><a:srgbClr val="${hex(r.highlight)}"/></a:highlight>` : '')
    + (r.font ? `<a:latin typeface="${esc(r.font)}"/><a:cs typeface="${esc(r.font)}"/>` : '');
  return `<a:${tag} ${attrs}>${inner}</a:${tag}>`;
}

function paragraphs(paras, override) {
  return paras.map((p) => {
    const algn = { left: 'l', center: 'ctr', right: 'r', justify: 'just' }[p.align] || 'l';
    const level = p.level || 0;
    const size = p.runs[0]?.size || 18;
    const unit = emu((size * 4) / 3) * 1.4;
    const marL = Math.round(unit * level + (p.bullet ? unit : 0));
    const bullet = p.bullet === 'number' ? '<a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod"/>'
      : p.bullet ? '<a:buFont typeface="Arial"/><a:buChar char="•"/>' : '<a:buNone/>';
    const runs = p.runs.filter((r) => r.t).map((r) => `<a:r>${runProps(r, 'rPr', override)}<a:t>${esc(r.t)}</a:t></a:r>`).join('');
    return `<a:p><a:pPr marL="${marL}" indent="${p.bullet ? -Math.round(unit) : 0}" algn="${algn}" lvl="${level}">${bullet}</a:pPr>${runs}${runProps(p.runs[0] || {}, 'endParaRPr', override)}</a:p>`;
  }).join('');
}

const xfrm = (o, tag = 'a:xfrm') => `<${tag}${o.rot ? ` rot="${Math.round(o.rot * 60000)}"` : ''}><a:off x="${emu(o.x)}" y="${emu(o.y)}"/><a:ext cx="${Math.max(0, emu(o.w))}" cy="${Math.max(0, emu(o.h))}"/></${tag}>`;
const geom = (prst) => `<a:prstGeom prst="${prst}"><a:avLst/></a:prstGeom>`;
const body = (o, anchorDefault) => {
  const anchor = { top: 't', middle: 'ctr', bottom: 'b' }[o.valign] || anchorDefault;
  return `<p:txBody><a:bodyPr wrap="square" lIns="91440" tIns="45720" rIns="91440" bIns="45720" anchor="${anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paragraphs(o.paras)}</p:txBody>`;
};

function textShape(o, id) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="TextBox ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(o)}${geom('rect')}${fill(o.fill)}${line(o.line, o.lineWidth)}</p:spPr>${body(o, 't')}</p:sp>`;
}

function shape(o, id) {
  if (o.shape === 'line' || o.shape === 'lineArrow') {
    const flat = { ...o, y: o.y + o.h / 2, h: 0 };
    const arrow = o.shape === 'lineArrow' ? '<a:tailEnd type="triangle"/>' : '';
    return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="Line ${id}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${xfrm(flat)}${geom('line')}${line(o.line || '#800000', o.lineWidth || 3, arrow)}</p:spPr></p:cxnSp>`;
  }
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Shape ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(o)}${geom(o.shape)}${fill(o.fill)}${line(o.line, o.lineWidth)}</p:spPr>${body(o, 'ctr')}</p:sp>`;
}

function picture(o, id, rid) {
  const c = o.crop || { l: 0, t: 0, r: 0, b: 0 };
  const crop = `<a:srcRect l="${Math.round(c.l * 1e5)}" t="${Math.round(c.t * 1e5)}" r="${Math.round(c.r * 1e5)}" b="${Math.round(c.b * 1e5)}"/>`;
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Picture ${id}" descr="${esc(o.alt)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/>${crop}<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(o)}${geom('rect')}</p:spPr></p:pic>`;
}

function table(o, id) {
  const grid = o.colW.map((w) => `<a:gridCol w="${emu(w)}"/>`).join('');
  const rows = o.rows.map((row, r) => {
    const cells = row.map((cell, c) => {
      const look = cellLook(o, r, c);
      const borders = [['L', 'Left'], ['R', 'Right'], ['T', 'Top'], ['B', 'Bottom']].map(([tag, side]) => {
        const b = look.borders[side];
        return b ? `<a:ln${tag} w="${emu(b.width)}">${solid(b.color)}</a:ln${tag}>` : `<a:ln${tag} w="0"><a:noFill/></a:ln${tag}>`;
      }).join('');
      const span = (cell.cs > 1 ? ` gridSpan="${cell.cs}"` : '') + (cell.rs > 1 ? ` rowSpan="${cell.rs}"` : '')
        + (cell.merged === 'h' ? ' hMerge="1"' : '') + (cell.merged === 'v' ? ' vMerge="1"' : '');
      return `<a:tc${span}><a:txBody><a:bodyPr/><a:lstStyle/>${paragraphs(cell.paras, look)}</a:txBody><a:tcPr>${borders}${fill(look.fill)}</a:tcPr></a:tc>`;
    }).join('');
    return `<a:tr h="${emu(o.rowH[r])}">${cells}</a:tr>`;
  }).join('');
  // The description lets Papar recognise its own preset when the file is opened again.
  const tag = `papar-table:${o.style};${o.header ? 1 : 0};${o.banded ? 1 : 0}`;
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table ${id}" descr="${tag}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>${xfrm({ ...o, rot: 0 }, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="${o.header ? 1 : 0}" bandRow="${o.banded ? 1 : 0}"/><a:tblGrid>${grid}</a:tblGrid>${rows}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

const GROUP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const CLRMAP = 'bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"';

function theme() {
  const colors = { dk1: '000000', lt1: 'FFFFFF', dk2: '33151A', lt2: 'F8F1EA', accent1: '800000', accent2: 'B8860B', accent3: '155E8A', accent4: '2F7D4F', accent5: '7A3E9D', accent6: 'C4532D', hlink: '800000', folHlink: '7A3E9D' };
  const scheme = Object.entries(colors).map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('');
  const font = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>';
  const ph = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const ln = `<a:ln w="9525">${ph}</a:ln>`;
  const fx = '<a:effectStyle><a:effectLst/></a:effectStyle>';
  return `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Papar"><a:themeElements><a:clrScheme name="Papar">${scheme}</a:clrScheme><a:fontScheme name="Papar"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="Papar"><a:fillStyleLst>${ph.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${ln.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${fx.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${ph.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

const transitions = { fade: '<p:fade/>', push: '<p:push dir="l"/>', wipe: '<p:wipe dir="l"/>', cover: '<p:cover dir="l"/>' };

export async function writePptx(doc) {
  const zip = new window.JSZip();
  const media = new Map(); // media id -> file name
  const defaults = new Map([['rels', 'application/vnd.openxmlformats-package.relationships+xml'], ['xml', 'application/xml']]);
  const overrides = [];
  const part = (path, type, xml) => {
    zip.file(path, xml);
    overrides.push(`<Override PartName="/${path}" ContentType="${type}"/>`);
  };
  const hasNotes = doc.slides.some((s) => s.notes?.trim());

  doc.slides.forEach((slide, index) => {
    const n = index + 1;
    const slideRels = [['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']];
    let id = 1;
    const shapes = slide.objects.map((o) => {
      id++;
      if (o.type === 'text') return textShape(o, id);
      if (o.type === 'shape') return shape(o, id);
      if (o.type === 'table') return table(o, id);
      const match = /^data:image\/(png|jpeg|gif);base64,(.*)$/s.exec(doc.media[o.media] || '');
      if (!match) return '';
      const ext = match[1];
      if (!media.has(o.media)) {
        const name = `image${media.size + 1}.${ext}`;
        media.set(o.media, name);
        defaults.set(ext, 'image/' + ext);
        zip.file('ppt/media/' + name, match[2], { base64: true });
      }
      const rid = 'rId' + (slideRels.length + 1);
      slideRels.push([rid, 'image', '../media/' + media.get(o.media)]);
      return picture(o, id, rid);
    }).join('');

    if (slide.notes?.trim()) {
      slideRels.push(['rId' + (slideRels.length + 1), 'notesSlide', `../notesSlides/notesSlide${n}.xml`]);
      const text = slide.notes.split('\n').map((t) => `<a:p><a:r><a:rPr lang="en-US"/><a:t>${esc(t)}</a:t></a:r></a:p>`).join('');
      part(`ppt/notesSlides/notesSlide${n}.xml`, CT + 'presentationml.notesSlide+xml',
        `${HEAD}<p:notes ${NS}><p:cSld><p:spTree>${GROUP}<p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${text}</p:txBody></p:sp></p:spTree></p:cSld></p:notes>`);
      zip.file(`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`, rels([['rId1', 'notesMaster', '../notesMasters/notesMaster1.xml'], ['rId2', 'slide', `../slides/slide${n}.xml`]]));
    }
    const trans = transitions[slide.transition] ? `<p:transition>${transitions[slide.transition]}</p:transition>` : '';
    part(`ppt/slides/slide${n}.xml`, CT + 'presentationml.slide+xml',
      `${HEAD}<p:sld ${NS}><p:cSld><p:bg><p:bgPr>${solid(slide.bg || '#ffffff')}<a:effectLst/></p:bgPr></p:bg><p:spTree>${GROUP}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>${trans}</p:sld>`);
    zip.file(`ppt/slides/_rels/slide${n}.xml.rels`, rels(slideRels));
  });

  const emptyTree = `<p:cSld><p:spTree>${GROUP}</p:spTree></p:cSld>`;
  part('ppt/slideMasters/slideMaster1.xml', CT + 'presentationml.slideMaster+xml',
    `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr>${solid('#ffffff')}<a:effectLst/></p:bgPr></p:bg><p:spTree>${GROUP}</p:spTree></p:cSld><p:clrMap ${CLRMAP}/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`);
  zip.file('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']]));
  part('ppt/slideLayouts/slideLayout1.xml', CT + 'presentationml.slideLayout+xml',
    `${HEAD}<p:sldLayout ${NS} type="blank" preserve="1">${emptyTree}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`);
  zip.file('ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]));
  part('ppt/theme/theme1.xml', CT + 'theme+xml', theme());

  const presRels = [['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml']];
  const ids = doc.slides.map((_, i) => {
    presRels.push([`rId${presRels.length + 1}`, 'slide', `slides/slide${i + 1}.xml`]);
    return `<p:sldId id="${256 + i}" r:id="rId${presRels.length}"/>`;
  }).join('');
  let notesList = '';
  if (hasNotes) {
    presRels.push([`rId${presRels.length + 1}`, 'notesMaster', 'notesMasters/notesMaster1.xml']);
    notesList = `<p:notesMasterIdLst><p:notesMasterId r:id="rId${presRels.length}"/></p:notesMasterIdLst>`;
    part('ppt/notesMasters/notesMaster1.xml', CT + 'presentationml.notesMaster+xml', `${HEAD}<p:notesMaster ${NS}>${emptyTree}<p:clrMap ${CLRMAP}/></p:notesMaster>`);
    zip.file('ppt/notesMasters/_rels/notesMaster1.xml.rels', rels([['rId1', 'theme', '../theme/theme2.xml']]));
    part('ppt/theme/theme2.xml', CT + 'theme+xml', theme());
  }
  presRels.push([`rId${presRels.length + 1}`, 'theme', 'theme/theme1.xml']);
  presRels.push([`rId${presRels.length + 1}`, 'presProps', 'presProps.xml']);

  part('ppt/presentation.xml', CT + 'presentationml.presentation.main+xml',
    `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>${notesList}<p:sldIdLst>${ids}</p:sldIdLst><p:sldSz cx="${emu(doc.width)}" cy="${emu(doc.height)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  zip.file('ppt/_rels/presentation.xml.rels', rels(presRels));
  part('ppt/presProps.xml', CT + 'presentationml.presProps+xml', `${HEAD}<p:presentationPr ${NS}/>`);

  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  part('docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml',
    `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(doc.name)}</dc:title><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
  part('docProps/app.xml', CT + 'extended-properties+xml', `${HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Papar</Application></Properties>`);
  zip.file('_rels/.rels', rels([
    ['rId1', 'officeDocument', 'ppt/presentation.xml'],
    ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
    ['rId3', 'extended-properties', 'docProps/app.xml'],
  ]));
  zip.file('[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${[...defaults].map(([e, t]) => `<Default Extension="${e}" ContentType="${t}"/>`).join('')}${overrides.join('')}</Types>`);

  return zip.generateAsync({ type: 'blob', mimeType: CT + 'presentationml.presentation', compression: 'DEFLATE' });
}
