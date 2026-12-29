// Drag files from your computer onto the window: .pptx opens, pictures are inserted.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { toast } from '../core/ui.js';
import { openFile } from './files.js';
import { insertImage } from './images.js';

const veil = el('div.dropveil', { hidden: true }, el('div', 'Drop .pptx files to open, or pictures to insert'));
document.body.append(veil);
const hasFiles = (e) => e.dataTransfer?.types.includes('Files');
let depth = 0;

window.addEventListener('dragenter', (e) => {
  if (!hasFiles(e)) return;
  depth++;
  veil.hidden = false;
});
window.addEventListener('dragleave', (e) => {
  if (!hasFiles(e)) return;
  if (--depth <= 0) veil.hidden = true;
});
window.addEventListener('dragover', (e) => hasFiles(e) && e.preventDefault());
window.addEventListener('drop', async (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  depth = 0;
  veil.hidden = true;
  const files = [...e.dataTransfer.files];
  const editing = !document.querySelector('#editor').hidden && app.doc;
  for (const file of files) {
    if (file.type.startsWith('image/')) editing ? await insertImage(file) : toast('Open a presentation before adding pictures.', 'error');
    else await openFile(file);
  }
});
