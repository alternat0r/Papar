// About: the full user guide with screenshots, plus version and licence details.
import { el } from '../core/util.js';
import { button, dialog, headerButton } from '../core/ui.js';
import { APP_VERSION } from '../version.js';
import { SECTIONS } from './about-content.js';

const slug = (s) => 'about-' + s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function open() {
  const body = el('div.about-body', SECTIONS.map(([title, html, shot]) => el('section', { id: slug(title) },
    el('h3', title),
    el('div', { html }),
    [shot].flat().filter(Boolean).map((name) => el('img', { src: `docs/screenshots/${name}.png`, alt: `Screenshot: ${title}`, loading: 'lazy' })))));
  const toc = el('nav.about-toc', SECTIONS.map(([title]) => button(title, () => body.querySelector('#' + slug(title)).scrollIntoView({ block: 'start' }))));
  dialog(`About Papar, version ${APP_VERSION}`, el('div.about', toc, body), [], { class: 'about-dialog' });
}

for (const area of ['home', 'editor']) headerButton(area, button('About', open, { icon: 'info', title: 'About Papar and user guide' }), 80);
