// Open and save PowerPoint (.pptx) files. Opening keeps exactly the slides in the file.
import { el, download } from '../core/util.js';
import { app } from '../core/app.js';
import { button, homeAction, headerButton, ribbonGroup, toast } from '../core/ui.js';
import { readPptx } from './pptx-read.js';
import { writePptx } from './pptx-write.js';

export const OPEN_TYPES = /\.(pptx|potx|ppsx)$/i;

export async function openFile(file) {
  if (/\.ppt$/i.test(file.name)) return toast('Old .ppt files are not supported. Save it as .pptx in PowerPoint first.', 'error');
  if (!OPEN_TYPES.test(file.name)) return toast(`Papar opens .pptx files. “${file.name}” is a different type.`, 'error');
  for (const guard of app.fileGuards) if (!(await guard(file))) return;
  // The same file opened twice goes back to its existing tab.
  const key = `${file.name}|${file.size}|${file.lastModified}`;
  const open = app.docs.find((d) => d.fileKey === key);
  if (open) return app.activate(open.id);
  toast(`Opening ${file.name}…`);
  try {
    const doc = await readPptx(file);
    doc.fileKey = key;
    app.openDoc(doc);
    if (doc.skipped) toast(`${doc.skipped} item(s) Papar cannot show (charts, SmartArt or EMF pictures) were left out. Keep your original file.`, 'error');
  } catch (err) {
    console.error(err);
    toast(`Could not open “${file.name}”. The file may be damaged or password protected.`, 'error');
  }
}

export async function openFiles(files) {
  for (const file of files) await openFile(file);
}

export async function save() {
  if (!app.doc) return;
  app.flush();
  const doc = app.doc;
  try {
    const blob = await writePptx(doc);
    download(blob, doc.name.replace(/[\\/:*?"<>|]+/g, '_') + '.pptx');
    app.session(doc).unsaved = false;
    app.emit('saved', doc);
    toast('Saved as .pptx to your downloads.');
  } catch (err) {
    console.error(err);
    toast('Saving failed: ' + err.message, 'error');
  }
}

const picker = el('input', { type: 'file', accept: '.pptx,.potx,.ppsx', multiple: true, hidden: true, id: 'fileInput' });
picker.onchange = async () => {
  const files = [...picker.files];
  picker.value = '';
  await openFiles(files);
};
document.body.append(picker);
const pick = () => picker.click();

homeAction(button('Open .pptx', pick, { icon: 'open', class: 'outline' }), 2);
headerButton('editor', button('Open', pick, { icon: 'open', title: 'Open .pptx (Ctrl+O)' }), 2);
headerButton('editor', button('Save', save, { icon: 'save', title: 'Save as .pptx (Ctrl+S)' }), 3);
ribbonGroup('Home', 'File', [button('Open', pick, { class: 'compact' }), button('Save .pptx', save, { class: 'compact' })], { order: 2 });

document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.key === 's') { e.preventDefault(); save(); }
  if (e.key === 'o') { e.preventDefault(); pick(); }
});
