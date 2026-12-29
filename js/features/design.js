// Slide design: backgrounds, themes, slide size (A4 by default) and layouts.
import { app } from '../core/app.js';
import { A4, isA4, makeSlide, LAYOUTS } from '../core/model.js';
import { button, colorPicker, select, ribbonGroup, toast } from '../core/ui.js';

export const THEMES = {
  plain: ['Plain white', '#ffffff', '#000000', '#800000'],
  maroon: ['Maroon', '#800000', '#fff8ee', '#e0b04a'],
  cream: ['Songket cream', '#fbf3e4', '#33151a', '#800000'],
  night: ['Night', '#1d1416', '#f6e9e6', '#e58a8a'],
  ocean: ['Ocean', '#0f3b57', '#eef7fb', '#6fd0c4'],
  forest: ['Forest', '#eef5ec', '#1e3a24', '#2f7d4f'],
};

function applyTheme(key) {
  const [, bg, text, accent] = THEMES[key];
  app.commit((d) => {
    for (const slide of d.slides) {
      slide.bg = bg;
      for (const o of slide.objects) {
        if (o.type === 'text') o.paras.forEach((p) => p.runs.forEach((r) => (r.color = text)));
        if (o.type === 'shape') o.shape.startsWith('line') ? (o.line = accent) : (o.fill = accent);
      }
    }
  });
}

/** Scale every slide to a new page size, keeping the content's proportions and centring it. */
export function resize(width, height) {
  app.flush();
  const d0 = app.doc;
  const k = Math.min(width / d0.width, height / d0.height);
  const dx = (width - d0.width * k) / 2;
  const dy = (height - d0.height * k) / 2;
  app.commit((d) => {
    for (const slide of d.slides) {
      for (const o of slide.objects) {
        Object.assign(o, { x: o.x * k + dx, y: o.y * k + dy, w: o.w * k, h: o.h * k });
        const paras = o.paras ? o.paras : o.rows ? o.rows.flat().flatMap((c) => c.paras) : [];
        paras.forEach((p) => p.runs.forEach((r) => (r.size = Math.round((r.size || 18) * k * 10) / 10)));
        if (o.colW) o.colW = o.colW.map((v) => v * k);
        if (o.rowH) o.rowH = o.rowH.map((v) => v * k);
      }
    }
    d.width = width;
    d.height = height;
  });
  toast('Slide size changed. Undo restores the previous size.');
}

const theme = select('Theme', [['', 'Apply theme…'], ...Object.entries(THEMES).map(([k, v]) => [k, v[0]])], (v) => {
  if (v) applyTheme(v);
  theme.value = '';
});
ribbonGroup('Design', 'Themes', [theme], { order: 1 });
ribbonGroup('Design', 'Background', [
  colorPicker('Colour', '#ffffff', (v) => app.commit(() => (app.slide.bg = v))),
  button('Apply to all', () => app.commit((d) => d.slides.forEach((s) => (s.bg = app.slide.bg)))),
], { order: 2 });

const size = select('Slide size', [['a4l', 'A4 landscape'], ['a4p', 'A4 portrait'], ['wide', 'Widescreen 16:9'], ['std', 'Standard 4:3'], ['custom', 'Custom']], (v) => {
  const sizes = { a4l: [A4.width, A4.height], a4p: [A4.height, A4.width], wide: [1280, 720], std: [960, 720] };
  if (sizes[v]) resize(...sizes[v]);
});
ribbonGroup('Design', 'Slide size', [size], {
  order: 3,
  update: () => {
    const d = app.doc;
    size.value = isA4(d) ? (d.width > d.height ? 'a4l' : 'a4p') : d.width === 1280 && d.height === 720 ? 'wide' : d.width === 960 && d.height === 720 ? 'std' : 'custom';
  },
});

const layout = select('Add layout boxes to this slide', [['', 'Insert layout…'], ...Object.entries(LAYOUTS).filter(([k]) => k !== 'blank')], (v) => {
  if (v) app.commit((d) => app.slide.objects.push(...makeSlide(v, d.width, d.height).objects));
  layout.value = '';
});
ribbonGroup('Design', 'Layout', [layout], { order: 4 });
