// "Like it? Share it." on the home page. Shares a link to Papar, never your documents.
import { el } from '../core/util.js';
import { button, dialog, homeAction, toast } from '../core/ui.js';

const url = () => location.origin + location.pathname;
const TEXT = 'Papar: make and present slides in your browser. Free, and your files stay on your device.';

async function share() {
  if (navigator.share) {
    try {
      return await navigator.share({ title: 'Papar', text: TEXT, url: url() });
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const link = el('input', { type: 'text', value: url(), readOnly: true, style: { flex: '1' } });
  link.setAttribute('aria-label', 'Link to Papar');
  const u = encodeURIComponent(url());
  const t = encodeURIComponent(TEXT);
  const sites = [
    ['WhatsApp', `https://wa.me/?text=${t}%20${u}`],
    ['Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['X', `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ['Email', `mailto:?subject=Papar&body=${t}%20${u}`],
  ];
  dialog('Like it? Share it.', el('div',
    el('div.row', link, button('Copy link', async () => {
      try {
        await navigator.clipboard.writeText(url());
      } catch {
        link.select();
        document.execCommand('copy');
      }
      toast('Link copied.');
    }, { class: 'primary' })),
    el('div.row', sites.map(([name, href]) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, name)))));
}

homeAction(button('Like it? Share it.', share, { icon: 'share', class: 'outline' }), 8);
