// Dark mode toggle, available on the home page and in the editor.
import { button, headerButton, icon } from '../core/ui.js';

const root = document.documentElement;
const buttons = [];

function paint() {
  const dark = root.dataset.theme === 'dark';
  for (const b of buttons) {
    b.replaceChildren(icon(dark ? 'sun' : 'moon'), Object.assign(document.createElement('span'), { textContent: dark ? 'Light' : 'Dark' }));
    b.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    b.setAttribute('aria-pressed', String(dark));
  }
}

function toggle() {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('papar-theme', root.dataset.theme);
  paint();
}

for (const area of ['home', 'editor']) buttons.push(headerButton(area, button('Dark', toggle, { icon: 'moon', class: 'theme-toggle' }), 90));
paint();
