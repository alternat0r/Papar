// Drawing shapes and lines. Geometry names match PowerPoint's presets.
import { el, uid } from '../core/util.js';
import { app } from '../core/app.js';
import { registerRenderer, textElement } from '../core/render.js';
import { button, colorPicker, select, ribbonGroup } from '../core/ui.js';

export const SHAPES = {
  rect: 'Rectangle', roundRect: 'Rounded rectangle', ellipse: 'Oval', triangle: 'Triangle', rtTriangle: 'Right triangle',
  diamond: 'Diamond', pentagon: 'Pentagon', hexagon: 'Hexagon', star5: 'Star', heart: 'Heart',
  rightArrow: 'Right arrow', leftArrow: 'Left arrow', chevron: 'Chevron', wedgeRectCallout: 'Callout', line: 'Line', lineArrow: 'Arrow',
};

function geometry(shape, w, h) {
  const poly = (pts) => 'M' + pts.map(([x, y]) => `${x * w} ${y * h}`).join('L') + 'Z';
  const a = Math.min(w, h);
  switch (shape) {
    case 'ellipse': return `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 0 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 0 0 ${h / 2}Z`;
    case 'roundRect': {
      const r = a * 0.16667;
      return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
    }
    case 'triangle': return poly([[0.5, 0], [1, 1], [0, 1]]);
    case 'rtTriangle': return poly([[0, 0], [1, 1], [0, 1]]);
    case 'diamond': return poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
    case 'pentagon': return poly([[0.5, 0], [1, 0.38], [0.81, 1], [0.19, 1], [0, 0.38]]);
    case 'hexagon': return poly([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]);
    case 'star5': return poly([[0.5, 0], [0.62, 0.38], [1, 0.38], [0.69, 0.62], [0.81, 1], [0.5, 0.76], [0.19, 1], [0.31, 0.62], [0, 0.38], [0.38, 0.38]]);
    case 'heart': return `M${w / 2} ${h}C${-w * 0.4} ${h * 0.4} ${w * 0.15} ${-h * 0.25} ${w / 2} ${h * 0.25}C${w * 0.85} ${-h * 0.25} ${w * 1.4} ${h * 0.4} ${w / 2} ${h}Z`;
    case 'rightArrow': { const x = w - a / 2; return `M0 ${h / 4}H${x}V0L${w} ${h / 2}L${x} ${h}V${h * 0.75}H0Z`; }
    case 'leftArrow': { const x = a / 2; return `M${w} ${h / 4}H${x}V0L0 ${h / 2}L${x} ${h}V${h * 0.75}H${w}Z`; }
    case 'chevron': { const d = a / 2; return `M0 0H${w - d}L${w} ${h / 2}L${w - d} ${h}H0L${d} ${h / 2}Z`; }
    case 'wedgeRectCallout': return poly([[0, 0], [1, 0], [1, 1], [0.42, 1], [0.29, 1.125], [0.17, 1], [0, 1]]);
    default: return poly([[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
}

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

registerRenderer('shape', (obj, doc, opts) => {
  const { w, h, shape } = obj;
  const svg = svgEl('svg', { width: w, height: Math.max(h, 1), style: 'position:absolute;left:0;top:0;overflow:visible' });
  const width = obj.line ? obj.lineWidth || 1 : 0;
  if (shape === 'line' || shape === 'lineArrow') {
    const color = obj.line || '#800000';
    const sw = obj.lineWidth || 3;
    const y = h / 2;
    svg.append(svgEl('line', { x1: 0, y1: y, x2: shape === 'lineArrow' ? w - sw * 2 : w, y2: y, stroke: color, 'stroke-width': sw }));
    if (shape === 'lineArrow') svg.append(svgEl('path', { d: `M${w - sw * 4} ${y - sw * 2}L${w} ${y}L${w - sw * 4} ${y + sw * 2}Z`, fill: color }));
    // A wide invisible stroke makes thin lines easy to click.
    svg.append(svgEl('line', { x1: 0, y1: y, x2: w, y2: y, stroke: 'transparent', 'stroke-width': 16 }));
    return svg;
  }
  svg.append(svgEl('path', { d: geometry(shape, w, h), fill: obj.fill || 'none', stroke: obj.line || 'none', 'stroke-width': width }));
  const text = textElement(obj.paras, 'text', '');
  const body = el('div.body', { style: { position: 'relative', justifyContent: { top: 'flex-start', bottom: 'flex-end' }[obj.valign] || 'center' } }, text);
  const wrap = el('div', { style: { width: '100%', height: '100%', position: 'relative' } });
  wrap.append(svg, body);
  return wrap;
});

app.on('resizing', ({ obj }) => {
  if (obj.type !== 'shape') return;
  const node = document.querySelector(`#holder .obj[data-id="${obj.id}"]`);
  const isLine = obj.shape.startsWith('line');
  const svg = node?.querySelector('svg');
  if (!svg) return;
  svg.setAttribute('width', obj.w);
  svg.setAttribute('height', Math.max(obj.h, 1));
  if (isLine) svg.querySelectorAll('line').forEach((l) => { l.setAttribute('x2', obj.w); l.setAttribute('y1', obj.h / 2); l.setAttribute('y2', obj.h / 2); });
  else svg.querySelector('path').setAttribute('d', geometry(obj.shape, obj.w, obj.h));
});

export function addShape(shape) {
  if (!app.doc) return;
  const isLine = shape.startsWith('line');
  const w = isLine ? 260 : 200;
  const h = isLine ? 20 : 150;
  app.addObject({
    id: uid(), type: 'shape', shape, rot: 0, w, h, x: (app.doc.width - w) / 2, y: (app.doc.height - h) / 2,
    fill: isLine ? null : '#800000', line: isLine ? '#800000' : null, lineWidth: isLine ? 3 : 1, valign: 'middle',
    paras: [{ align: 'center', runs: [{ t: '', color: '#ffffff', size: 18 }] }],
  });
}

const picker = select('Insert shape', [['', 'Shape…'], ...Object.entries(SHAPES)], (v) => {
  if (v) addShape(v);
  picker.value = '';
});
ribbonGroup('Insert', 'Shapes', [picker, button('Line', () => addShape('line')), button('Arrow', () => addShape('lineArrow'))], { order: 20 });

const styled = (fn) => app.updateSelected((o) => (o.type === 'shape' || o.type === 'text') && fn(o));
const weight = select('Outline width', [['1', '1 px'], ['2', '2 px'], ['3', '3 px'], ['5', '5 px'], ['8', '8 px']], (v) => styled((o) => (o.lineWidth = Number(v))));
ribbonGroup('Home', 'Shape style', [
  colorPicker('Fill', '#800000', (v) => styled((o) => (o.fill = v)), { clear: true }),
  colorPicker('Outline', '#b8860b', (v) => styled((o) => (o.line = v)), { clear: true }),
  weight,
], { order: 30, update: () => (weight.value = String(app.selected[0]?.lineWidth || 1)) });
