// Preset table styles, shared by the renderer, the style gallery and the .pptx writer.
const all = (color, width = 1) => ({ Top: { color, width }, Right: { color, width }, Bottom: { color, width }, Left: { color, width } });
const lines = (color, width = 1) => ({ Top: { color, width }, Bottom: { color, width } });

export const TABLE_STYLES = {
  maroon: { name: 'Maroon banded', head: '#800000', headText: '#ffffff', odd: '#f7e6e2', even: '#ffffff', borders: all('#d9b8b3') },
  gold: { name: 'Gold accent', head: '#b8860b', headText: '#ffffff', odd: '#faf0d7', even: '#ffffff', borders: all('#e5cf94') },
  grid: { name: 'Plain grid', head: '#ffffff', headText: '#000000', odd: '#ffffff', even: '#ffffff', borders: all('#333333') },
  minimal: { name: 'Minimal lines', head: '#ffffff', headText: '#800000', odd: '#ffffff', even: '#ffffff', borders: lines('#c9a9a9') },
  dark: { name: 'Dark', head: '#111111', headText: '#ffffff', odd: '#3a2a2d', even: '#4a363a', text: '#ffffff', borders: all('#6b5256') },
  blue: { name: 'Ocean blue', head: '#155e8a', headText: '#ffffff', odd: '#e0eff7', even: '#ffffff', borders: all('#a8cbe0') },
  green: { name: 'Forest green', head: '#2f7d4f', headText: '#ffffff', odd: '#e4f2e8', even: '#ffffff', borders: all('#acd3ba') },
  none: { name: 'No style', head: null, headText: null, odd: null, even: null, borders: {} },
};

export function cellLook(table, r, c) {
  const style = TABLE_STYLES[table.style] || TABLE_STYLES.none;
  const cell = table.rows[r][c];
  const head = table.header && r === 0;
  const stripe = table.banded && (r - (table.header ? 1 : 0)) % 2 === 0 ? style.odd : style.even;
  return {
    fill: cell.fill ?? (head ? style.head : stripe),
    color: head ? style.headText : style.text,
    bold: head,
    borders: style.borders,
  };
}
