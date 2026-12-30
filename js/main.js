import { app } from './core/app.js';
import { newDoc } from './core/model.js';
import { button, homeAction, headerButton, showHome } from './core/ui.js';
import { initEditor } from './core/editor.js';
import './core/tooltip.js';
import { APP_VERSION } from './version.js';
import './features/theme.js';
import './features/thumbs.js';
import './features/text.js';
import './features/shapes.js';
import './features/design.js';
import './features/tables.js';
import './features/images.js';
import './features/tabs.js';
import './features/files.js';
import './features/sizecheck.js';
import './features/dnd.js';
import './features/recent.js';
import './features/versions.js';
import './features/notes.js';
import './features/show.js';
import './features/find.js';
import './features/export.js';
import './features/pdf.js';
import './features/share.js';
import './features/install.js';
import './features/about.js';
import './features/update.js';

initEditor();

const create = () => {
  let n = 1;
  while (app.docs.some((d) => d.name === `Untitled ${n}`)) n++;
  app.openDoc(newDoc(`Untitled ${n}`));
};
app.newDoc = create;

homeAction(button('New presentation', create, { icon: 'plus', class: 'primary' }), 1);
headerButton('editor', button('New', create, { icon: 'plus', title: 'New presentation' }), 1);

const nameBox = document.querySelector('#docName');
app.on('doc', (doc) => doc && (nameBox.value = doc.name));
nameBox.addEventListener('change', () => {
  app.doc.name = nameBox.value.trim() || 'Untitled';
  nameBox.value = app.doc.name;
  app.changed();
});
document.querySelector('#goHome').addEventListener('click', () => showHome(true));
document.querySelector('#version').textContent = 'v' + APP_VERSION;
app.emit('ready');

window.addEventListener('beforeunload', (e) => {
  app.flush();
  if (app.reloading) return; // the update notice has already stored everything
  if (app.docs.some((d) => app.session(d).unsaved)) e.preventDefault();
});
