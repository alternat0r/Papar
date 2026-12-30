// Shared interface pieces: header, ribbon, home page, dialogs and toasts.
import { el } from './util.js';
import { app } from './app.js';

const $ = (s) => document.querySelector(s);

export const icon = (name) => {
  const paths = {
    eraser: '<path d="M4 15l9-9 7 7-7 7H9zM9 10l7 7M13 20h8"/>',
    duplicate: '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',
    trash: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
    front: '<path d="M9 9h11v11H9z" fill="currentColor"/><path d="M4 15V4h11v2"/>',
    back: '<path d="M4 4h11v11H4z" fill="currentColor"/><path d="M18 9h2v11H9v-2"/>',
    textbox: '<path d="M3 5h18v14H3zM8 9h8M12 9v6"/>',
    image: '<path d="M3 5h18v14H3zM3 17l5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="9" r="1.5"/>',
    table: '<path d="M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v14M15 5v14"/>',
    line: '<path d="M5 19L19 5"/>',
    arrow: '<path d="M5 19L19 5M10 5h9v9"/>',
    applyall: '<path d="M7 7h13v13H7zM4 16V4h12M10 13.5l2.5 2.5 4.5-5"/>',
    crop: '<path d="M6 2v16h16M2 6h16v16"/>',
    expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    header: '<path d="M3 5h18v14H3z"/><path d="M3 5h18v5H3z" fill="currentColor"/>',
    banded: '<path d="M3 5h18v14H3z"/><path d="M3 9h18v3H3zM3 15h18v2H3z" fill="currentColor"/>',
    rowabove: '<path d="M4 13h16v7H4zM12 3v7M8.5 6.5h7"/>',
    rowbelow: '<path d="M4 4h16v7H4zM12 14v7M8.5 17.5h7"/>',
    colleft: '<path d="M13 4h7v16h-7zM6.5 8.5v7M3 12h7"/>',
    colright: '<path d="M4 4h7v16H4zM17.5 8.5v7M14 12h7"/>',
    delrow: '<path d="M3 8h18v8H3zM9.5 9.5l5 5M14.5 9.5l-5 5"/>',
    delcol: '<path d="M8 3h8v18H8zM9.5 9.5l5 5M14.5 9.5l-5 5"/>',
    playfirst: '<path d="M5 5v14M9 5l11 7-11 7z"/>',
    notes: '<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>',
    tag: '<path d="M5 3h14v18l-7-4-7 4zM12 7v6M9 10h6"/>',
    pdf: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>',
    zip: '<path d="M4 4h16v16H4zM12 4v2M12 8v2M12 12v2M10 16h4v3h-4z"/>',
    copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',
    alignleft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    aligncenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    alignright: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    justify: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
    bullets: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
    numbers: '<path d="M10 6h10M10 12h10M10 18h10M4 4.5l1.5-.5v5M3.5 15h3l-3 4h3"/>',
    outdent: '<path d="M4 5h16M11 10h9M11 14h9M4 19h16M8 9l-3 3 3 3"/>',
    indent: '<path d="M4 5h16M11 10h9M11 14h9M4 19h16M5 9l3 3-3 3"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    minus: '<path d="M5 12h14"/>',
    fit: '<path d="M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    check: '<path d="M5 13l4 4 10-10"/>',
    reset: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>',
    closeothers: '<path d="M4 4h16v16H4zM9 9l6 6M15 9l-6 6"/>',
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

// Icons chosen by button text; `true` means the icon replaces the text.
export const LABEL_ICONS = {
  'Open': ['open'],
  'Save .pptx': ['save'],
  'Duplicate': ['duplicate'],
  'Duplicate slide': ['duplicate'],
  'Delete': ['trash'],
  'Delete slide': ['trash'],
  'To front': ['front'],
  'To back': ['back'],
  'Text box': ['textbox'],
  'Picture': ['image'],
  'Table': ['table'],
  'Line': ['line'],
  'Arrow': ['arrow'],
  'Apply to all': ['applyall'],
  'Crop': ['crop'],
  'Reset crop': ['reset'],
  'Fill slide': ['expand'],
  'Header row': ['header'],
  'Banded rows': ['banded'],
  'Row above': ['rowabove'],
  'Row below': ['rowbelow'],
  'Column left': ['colleft'],
  'Column right': ['colright'],
  'Delete row': ['delrow'],
  'Delete column': ['delcol'],
  'From beginning': ['playfirst'],
  'From this slide': ['play'],
  'Notes': ['notes'],
  'End': ['close'],
  'Save version': ['tag'],
  'Version history': ['history'],
  'Save as PDF': ['pdf'],
  'Save PDF': ['save'],
  'Clear': ['eraser'],
  'Print': ['pdf'],
  'PDF': ['pdf'],
  'PNG (this slide)': ['image'],
  'PNG (all, .zip)': ['zip'],
  'Find next': ['search'],
  'Replace all': ['check'],
  'Copy link': ['copy'],
  'Fit width': ['fit'],
  'Cancel': ['close'],
  'Insert': ['plus'],
  'Apply crop': ['check'],
  'Restore': ['reset'],
  'Move up': ['up'],
  'Move down': ['down'],
  '⯇≡': ['alignleft', true],
  '≡': ['aligncenter', true],
  '≡⯈': ['alignright', true],
  '☰': ['justify', true],
  '• List': ['bullets', true],
  '1. List': ['numbers', true],
  '⇤': ['outdent', true],
  '⇥': ['indent', true],
  '✕': ['close', true],
  '◀': ['left', true],
  '▶': ['right', true],
  '+': ['plus', true],
  '−': ['minus', true],
  '⧉': ['duplicate', true],
  'Close': ['close'],
  'Close others': ['closeothers'],
  'Close tabs to the left': ['left'],
  'Close tabs to the right': ['right'],
  'Close saved tabs': ['check'],
  'Close all': ['trash'],
};

// Fuller tooltip text for buttons that do not set their own.
const LABEL_TIPS = {
  'Undo': 'Undo (Ctrl+Z)',
  'Redo': 'Redo (Ctrl+Y)',
  'Open': 'Open a .pptx file (Ctrl+O)',
  'Save .pptx': 'Save as PowerPoint (Ctrl+S)',
  'Duplicate': 'Duplicate the selected object (Ctrl+D)',
  'Delete': 'Delete the selected object (Del)',
  'Duplicate slide': 'Make a copy of this slide',
  'To front': 'Bring above other objects',
  'To back': 'Send behind other objects',
  'Text box': 'Add a text box',
  'Picture': 'Insert a picture from your device',
  'Table': 'Insert a table and choose its style',
  'Line': 'Draw a straight line',
  'Arrow': 'Draw an arrow',
  'Crop': 'Trim the picture',
  'Reset crop': 'Show the whole picture again',
  'Fill slide': 'Stretch the picture over the slide',
  'Header row': 'Highlight the first row',
  'Banded rows': 'Shade every other row',
  'From beginning': 'Present from the first slide (F5)',
  'From this slide': 'Present from here (Shift+F5)',
  'Save version': 'Keep a named copy you can restore',
  'Version history': 'See and restore earlier versions',
  'Save as PDF': 'Save as PDF with password or watermark (Ctrl+P)',
  'PNG (this slide)': 'Save this slide as a picture',
  'PNG (all, .zip)': 'Save every slide as pictures',
  'New presentation': 'Start a new A4 presentation',
  'Open .pptx': 'Open a PowerPoint file',
  'Like it? Share it.': 'Share a link to Papar',
  'Install': 'Add Papar to your device',
  'Back to editing': 'Return to your open presentations',
};

export function button(label, onclick, opts = {}) {
  // Ribbon tab names (Insert, Table, Picture) are not actions, so they get no icon.
  const [auto, iconOnly] = (opts.class !== 'ribbon-tab' && LABEL_ICONS[label]) || [];
  const name = opts.icon || auto;
  const text = iconOnly ? '' : label;
  const b = el('button', {
    type: 'button',
    className: opts.class || '',
    title: opts.title || LABEL_TIPS[label] || label || '',
    onclick,
    // Keep the text selection alive while pressing toolbar buttons.
    onmousedown: (e) => e.preventDefault(),
  }, name ? icon(name) : null, text ? el('span', text) : null);
  if (opts.id) b.id = opts.id;
  // Compact buttons show only their icon; the name stays for tooltips and screen readers.
  if (opts.class === 'compact') b.setAttribute('aria-label', label);
  if (!text) b.setAttribute('aria-label', opts.title || label);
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
