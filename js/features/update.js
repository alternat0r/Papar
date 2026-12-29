// A small notice when a newer Papar has been published, or has just been installed.
import { el } from '../core/util.js';
import { app } from '../core/app.js';
import { button } from '../core/ui.js';
import { APP_VERSION } from '../version.js';

const EVERY = 10 * 60 * 1000;
let announced = null;
let card = null;
let lastCheck = 0;

const newer = (a, b) => a.localeCompare(b, undefined, { numeric: true }) > 0;
// `no-store` requests are left alone by the service worker, so this always asks the server.
const fresh = (path) => fetch(path, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))));

/** The bullet points for one version, taken from CHANGELOG.md. */
async function changes(version) {
  try {
    const log = await fresh('CHANGELOG.md');
    const entry = log.split(/^## /m).find((part) => part.split(/\s/)[0] === version) || '';
    return entry.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
  } catch {
    return [];
  }
}

function notice(title, items, actions) {
  card?.remove();
  card = el('div.update-card', { role: 'status' },
    el('strong', title),
    items.length ? el('ul', items.map((i) => el('li', i))) : null,
    el('div.update-actions', actions));
  document.body.append(card);
}
const dismiss = () => card?.remove();

async function reload() {
  // Keep open presentations so they come back after the reload.
  await app.keepForReload?.();
  try {
    // Refresh the browser's own cache for every file in use, so old and new never mix.
    const files = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin) && !u.includes('?'));
    await Promise.all([location.href, ...files].map((u) => fetch(u, { cache: 'reload' })));
    await (await navigator.serviceWorker?.getRegistration())?.update();
  } catch (err) {
    console.warn(err);
  }
  location.reload();
}

export async function checkForUpdate() {
  if (!navigator.onLine) return; // the `online` event checks again
  lastCheck = Date.now();
  let latest;
  try {
    latest = /APP_VERSION\s*=\s*'([^']+)'/.exec(await fresh('js/version.js'))?.[1];
  } catch {
    return; // offline: try again later
  }
  if (!latest || !newer(latest, APP_VERSION) || latest === announced) return;
  announced = latest;
  notice(`Papar ${latest} is available`, await changes(latest), [
    button('Later', dismiss),
    button('Reload', reload, { class: 'primary', icon: 'reset', title: 'Reload to update; open presentations are kept' }),
  ]);
}

// Check now and then, and whenever the app comes back into view or online.
const due = () => !document.hidden && Date.now() - lastCheck > 60 * 1000 && checkForUpdate();
setInterval(() => !document.hidden && checkForUpdate(), EVERY);
document.addEventListener('visibilitychange', due);
window.addEventListener('online', () => checkForUpdate());
checkForUpdate();

// Tell returning users what changed since their last visit.
const seen = localStorage.getItem('papar-version');
localStorage.setItem('papar-version', APP_VERSION);
if (seen && newer(APP_VERSION, seen)) {
  changes(APP_VERSION).then((items) => notice(`Papar was updated to ${APP_VERSION}`, items, [button('Got it', dismiss, { class: 'primary' })]));
}
