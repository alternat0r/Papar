import { uid, clone } from './util.js';

const listeners = {};
const sessions = new Map(); // docId -> {slide, undo, redo, unsaved}
const LIMIT = 100;

export const app = {
  docs: [],
  doc: null,
  selection: new Set(),
  /** Set by the editor so any command can finish an in-progress text edit first. */
  flush: () => {},
  /** Async checks run before a file is opened; returning false cancels. */
  fileGuards: [],

  on(name, fn) {
    (listeners[name] ||= []).push(fn);
  },
  emit(name, data) {
    for (const fn of listeners[name] || []) fn(data);
  },

  session(doc = app.doc) {
    if (!sessions.has(doc.id)) sessions.set(doc.id, { slide: 0, undo: [], redo: [], unsaved: false });
    return sessions.get(doc.id);
  },

  get slideIndex() {
    return app.doc ? app.session().slide : 0;
  },
  get slide() {
    return app.doc?.slides[app.slideIndex];
  },
  get selected() {
    return app.slide ? app.slide.objects.filter((o) => app.selection.has(o.id)) : [];
  },

  openDoc(doc) {
    app.flush();
    if (!app.docs.some((d) => d.id === doc.id)) app.docs.push(doc);
    app.activate(doc.id);
    app.emit('opened', app.doc);
  },

  activate(id) {
    app.flush();
    app.doc = app.docs.find((d) => d.id === id) || null;
    app.selection.clear();
    app.emit('doc', app.doc);
  },

  closeDoc(id) {
    app.flush();
    const i = app.docs.findIndex((d) => d.id === id);
    if (i < 0) return;
    const [doc] = app.docs.splice(i, 1);
    sessions.delete(id);
    app.emit('closed', doc);
    if (app.doc?.id === id) app.activate(app.docs[Math.min(i, app.docs.length - 1)]?.id);
    else app.emit('doc', app.doc);
  },

  goto(index) {
    app.flush();
    if (!app.doc) return;
    app.session().slide = Math.max(0, Math.min(app.doc.slides.length - 1, index));
    app.selection.clear();
    app.emit('slide');
  },

  select(ids) {
    app.selection = new Set(ids);
    app.emit('selection');
  },

  snapshot(doc = app.doc) {
    return JSON.stringify({ slides: doc.slides, width: doc.width, height: doc.height });
  },

  /** Remember the current state for undo. Call before mutating. */
  checkpoint(snap = app.snapshot()) {
    const s = app.session();
    s.undo.push(snap);
    if (s.undo.length > LIMIT) s.undo.shift();
    s.redo = [];
  },

  changed() {
    app.session().unsaved = true;
    app.emit('change', app.doc);
  },

  commit(mutate) {
    if (!app.doc) return;
    app.checkpoint();
    mutate(app.doc);
    app.changed();
  },

  step(dir) {
    app.flush();
    if (!app.doc) return;
    const s = app.session();
    const from = dir < 0 ? s.undo : s.redo;
    const to = dir < 0 ? s.redo : s.undo;
    if (!from.length) return;
    to.push(app.snapshot());
    Object.assign(app.doc, JSON.parse(from.pop()));
    s.slide = Math.min(s.slide, app.doc.slides.length - 1);
    app.selection.clear();
    app.changed();
  },

  updateSelected(fn) {
    app.flush();
    if (!app.selected.length) return;
    app.commit(() => app.selected.forEach(fn));
  },

  addObject(obj) {
    app.flush();
    if (!app.doc) return;
    app.commit(() => app.slide.objects.push(obj));
    app.select([obj.id]);
  },

  duplicateObjects(objs, offset = 16) {
    const copies = clone(objs).map((o) => ({ ...o, id: uid(), x: o.x + offset, y: o.y + offset }));
    app.commit(() => app.slide.objects.push(...copies));
    app.select(copies.map((c) => c.id));
  },
};
