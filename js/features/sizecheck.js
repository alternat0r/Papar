// Large files can make the browser slow or run out of memory, so ask first.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { dialog } from '../core/ui.js';

export const LIMIT = 50 * 1024 * 1024;

app.fileGuards.push(async (file) => {
  if (file.size <= LIMIT) return true;
  const mb = (file.size / 1024 / 1024).toFixed(1);
  return !!(await dialog('Large file warning',
    el('div',
      el('p', el('strong', `“${file.name}” is ${mb} MB, which is more than 50 MB.`)),
      el('p', 'Opening it may be slow or make this browser tab run out of memory. Large files are also not kept in Recent documents if the browser has no room.')),
    [{ label: 'Cancel', value: false }, { label: 'Open anyway', value: true, primary: true }]));
});
