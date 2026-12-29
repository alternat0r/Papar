// Shared interface pieces: header, ribbon, home page, dialogs and toasts.
import { el } from './util.js';
import { app } from './app.js';

const $ = (s) => document.querySelector(s);

export const icon = (name) => {
  const paths = {
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.500 10.500z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    open: '<path d="M3 6h6l2 2h10v11H3z"/>',
    save: '<path d="M5 3h12l4 4v14H3V3zM8 3v6h8V3M7 21v-7h10v7"/>',
    undo: '<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>',
    redo: '<path d="M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6"/>',
    share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M9 11l6-4M9 13l6 4"/>',
    install: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.500"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    history: '<path d="M4 12a8 8 0 1 0 3-6.200M4 4v4h4M12 8v5l3 2"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.500-4.500"/>',
  };
  const span = el('span.icon');
  span.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
  return span;
};

export function button(label, onclick, opts = {}) {
  const b = el('button', {
    type: 'button',
    className: opts.class || '',
    title: opts.title || (typeof label === 'string' ? label : ''),
    onclick,
    // Keep the text selection alive while pressing toolbar buttons.
    onmousedown: (e) => e.preventDefault(),
  }, opts.icon ? icon(opts.icon) : null, label ? el('span', label) : null);
  if (opts.id) b.id = opts.id;
  if (!label) b.setAttribute('aria-label', opts.title);
  return b;
}

export function toast(message, kind = 'info') {
  const node = el('div.toast.' + kind, { role: 'status' }, message);
  $('#toasts').append(node);
  setTimeout(() => node.remove(), kind === 'error' ? 8000 : 3500);
}

/** Modal dialog. Resolves with the value passed to close(), or null. */
export function dialog(title, body, actions = [], opts = {}) {
  return new Promise((resolve) => {
    const box = el('dialog', { className: opts.class || '' });
    let result = null;
    const close = (value = null) => {
      result = value;
      box.close();
    };
    box.append(
      el('header', el('h2', title), button('', () => close(), { icon: 'close', title: 'Close', class: 'ghost' })),
      el('div.dialog-body', typeof body === 'function' ? body(close) : body),
      actions.length
        ? el('footer', actions.map((a) => button(a.label, () => close(typeof a.value === 'function' ? a.value() : a.value), { class: a.primary ? 'primary' : '' })))
        : '',
    );
    box.addEventListener('close', () => {
      box.remove();
      resolve(result);
    });
    document.body.append(box);
    box.showModal();
  });
}

export const confirmDialog = (title, message, ok = 'OK') =>
  dialog(title, el('p', message), [{ label: 'Cancel', value: false }, { label: ok, value: true, primary: true }]);

// ---------- header ----------
export function headerButton(area, node, order = 50) {
  node.style.order = order;
  $(area === 'home' ? '#homeActions' : '#editorActions').append(node);
  return node;
}

// ---------- home page ----------
export function homeAction(node, order = 50) {
  node.style.order = order;
  $('#heroActions').append(node);
  return node;
}
export function homeSection(node, order = 50) {
  node.style.order = order;
  $('#homeSections').append(node);
  return node;
}

export function showHome(show = true) {
  app.flush();
  const atHome = show || !app.doc;
  $('#home').hidden = !atHome;
  $('#editor').hidden = atHome;
  app.emit(atHome ? 'home' : 'editorShown');
}

// ---------- ribbon ----------
const tabs = new Map();
const TAB_ORDER = ['Home', 'Insert', 'Design', 'Slide Show', 'View', 'Table', 'Picture'];
let activeTab = 'Home';
const updaters = [];

/**
 * Add a labelled group of controls to a ribbon tab.
 * `when` makes the tab contextual (only shown while it returns true).
 */
export function ribbonGroup(tabName, label, controls, { order = 50, when, update } = {}) {
  let tab = tabs.get(tabName);
  if (!tab) {
    const trigger = button(tabName, () => setTab(tabName), { class: 'ribbon-tab' });
    const panel = el('div.ribbon-panel');
    panel.dataset.tab = tabName;
    tab = { trigger, panel, when };
    trigger.style.order = TAB_ORDER.indexOf(tabName);
    tabs.set(tabName, tab);
    $('#ribbonTabs').append(trigger);
    $('#ribbonPanels').append(panel);
  }
  const group = el('div.group', el('div.controls', controls), el('div.label', label));
  group.style.order = order;
  tab.panel.append(group);
  if (update) updaters.push(update);
  refreshRibbon();
  return group;
}

export function setTab(name) {
  activeTab = name;
  refreshRibbon();
}

export function refreshRibbon() {
  if (tabs.get(activeTab)?.when && !tabs.get(activeTab).when()) activeTab = 'Home';
  for (const [name, tab] of tabs) {
    tab.trigger.hidden = tab.when ? !tab.when() : false;
    tab.trigger.classList.toggle('active', name === activeTab);
    tab.panel.hidden = name !== activeTab;
  }
  if (app.doc) updaters.forEach((fn) => fn());
}

export function select(title, options, onchange) {
  const s = el('select', { title, onchange: () => onchange(s.value) },
    options.map((o) => (Array.isArray(o) ? el('option', { value: o[0] }, o[1]) : el('option', { value: o }, o))));
  s.setAttribute('aria-label', title);
  return s;
}

export function colorPicker(label, value, onpick, { clear } = {}) {
  const input = el('input', { type: 'color', value, title: label, oninput: () => onpick(input.value) });
  input.setAttribute('aria-label', label);
  return el('span.color', el('label', el('span', label), input), clear ? button('✕', () => onpick(null), { title: 'No ' + label.toLowerCase(), class: 'mini' }) : null);
}
