// Install Papar as an app (PWA) so it opens in its own window and works offline.
import { el } from '../core/util.js';
import { button, dialog, homeAction, toast } from '../core/ui.js';

let prompt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;

async function install() {
  if (prompt) {
    prompt.prompt();
    await prompt.userChoice;
    prompt = null;
    return;
  }
  if (standalone()) return toast('Papar is already installed.');
  dialog('Install Papar', el('div',
    el('p', 'Your browser did not offer a one-click install. You can still add Papar by hand:'),
    el('ul',
      el('li', el('strong', 'Chrome or Edge (computer): '), 'use the install icon in the address bar, or the menu, then “Install Papar”.'),
      el('li', el('strong', 'Android: '), 'browser menu, then “Add to Home screen” or “Install app”.'),
      el('li', el('strong', 'iPhone or iPad: '), 'Share button, then “Add to Home Screen”.'),
      el('li', el('strong', 'Safari (Mac): '), 'File menu, then “Add to Dock”.')),
    el('p.muted', 'Firefox on computers does not install web apps.')));
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  prompt = e;
});
window.addEventListener('appinstalled', () => toast('Papar installed.'));

homeAction(button('Install', install, { icon: 'install', class: 'outline' }), 9);

const link = document.createElement('link');
link.rel = 'manifest';
link.href = 'manifest.webmanifest';
document.head.append(link);
const touch = document.createElement('link');
touch.rel = 'apple-touch-icon';
touch.href = 'assets/icon-180.png';
document.head.append(touch);

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(console.warn);
