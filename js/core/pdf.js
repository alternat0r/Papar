// A minimal PDF writer: one JPEG picture per page, optionally protected with a password.
// Encryption is the PDF 2.0 standard security handler (AES-256, revision 6), done with WebCrypto.

const enc = new TextEncoder();
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const hex = (bytes) => '<' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('') + '>';

async function aesCbc(keyBytes, iv, data, { padded = true } = {}) {
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-CBC', false, ['encrypt']);
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, key, data));
  // WebCrypto always pads; block-aligned data simply has one extra block to drop.
  return padded ? out : out.subarray(0, data.length);
}

/** ISO 32000-2 algorithm 2.B: the deliberately slow password hash. */
async function hash(password, salt, extra = new Uint8Array(0)) {
  const sha = async (bits, data) => new Uint8Array(await crypto.subtle.digest('SHA-' + bits, data));
  let k = await sha(256, join(password, salt, extra));
  for (let round = 0; ; ) {
    const unit = join(password, k, extra);
    const block = new Uint8Array(unit.length * 64);
    for (let i = 0; i < 64; i++) block.set(unit, i * unit.length);
    const e = await aesCbc(k.subarray(0, 16), k.subarray(16, 32), block, { padded: false });
    const mod = e.subarray(0, 16).reduce((a, b) => a + b, 0) % 3;
    k = await sha([256, 384, 512][mod], e);
    round++;
    if (round >= 64 && e[e.length - 1] <= round - 32) break;
  }
  return k.subarray(0, 32);
}

async function security(passwordText) {
  const password = enc.encode(passwordText.normalize('NFKC')).subarray(0, 127);
  const owner = enc.encode([...random(24)].map((b) => b.toString(36)).join('')); // nobody needs to know it
  const fileKey = random(32);
  const zero = new Uint8Array(16);
  const [uv, uk, ov, ok] = [random(8), random(8), random(8), random(8)];
  const U = join(await hash(password, uv), uv, uk);
  const UE = await aesCbc(await hash(password, uk), zero, fileKey, { padded: false });
  const O = join(await hash(owner, ov, U), ov, ok);
  const OE = await aesCbc(await hash(owner, ok, U), zero, fileKey, { padded: false });
  const P = -4; // every permission: the password is what protects the file
  const perms = new Uint8Array(16);
  new DataView(perms.buffer).setInt32(0, P, true);
  perms.set([255, 255, 255, 255], 4);
  perms.set(enc.encode('Tadb'), 8);
  perms.set(random(4), 12);
  const Perms = await aesCbc(fileKey, zero, perms, { padded: false }); // one block, so same as ECB
  return {
    encrypt: async (data) => {
      const iv = random(16);
      return join(iv, await aesCbc(fileKey, iv, data));
    },
    dictionary: `<< /Filter /Standard /V 5 /R 6 /Length 256 /CF << /StdCF << /CFM /AESV3 /AuthEvent /DocOpen /Length 32 >> >> /StmF /StdCF /StrF /StdCF /U ${hex(U)} /O ${hex(O)} /UE ${hex(UE)} /OE ${hex(OE)} /P ${P} /Perms ${hex(Perms)} >>`,
  };
}

const utf16 = (text) => {
  const out = [0xfe, 0xff];
  for (let i = 0; i < text.length; i++) out.push(text.charCodeAt(i) >> 8, text.charCodeAt(i) & 255);
  return new Uint8Array(out);
};

/**
 * pages: [{jpeg: Uint8Array, pixelWidth, pixelHeight}]. width/height are the page size in points.
 */
export async function buildPDF({ pages, width, height, title = '', password = '' }) {
  const lock = password ? await security(password) : null;
  const protect = async (bytes) => (lock ? lock.encrypt(bytes) : bytes);
  const chunks = [];
  const offsets = [];
  let length = 0;
  const write = (data) => {
    const bytes = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (n, body) => {
    offsets[n] = length;
    write(`${n} 0 obj\n${body}\nendobj\n`);
  };
  const stream = async (n, dictionary, data) => {
    const bytes = await protect(data);
    offsets[n] = length;
    write(`${n} 0 obj\n<< ${dictionary} /Length ${bytes.length} >>\nstream\n`);
    write(bytes);
    write('\nendstream\nendobj\n');
  };

  write('%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n');
  const first = 3; // objects 1 and 2 are the catalog and page tree
  const w = width.toFixed(2);
  const h = height.toFixed(2);
  object(1, `<< /Type /Catalog /Pages 2 0 R${lock ? ' /Extensions << /ADBE << /BaseVersion /1.7 /ExtensionLevel 8 >> >>' : ''} >>`);
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${first + i * 3} 0 R`).join(' ')}] >>`);
  for (const [i, page] of pages.entries()) {
    const n = first + i * 3;
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents ${n + 1} 0 R /Resources << /XObject << /Im ${n + 2} 0 R >> >> >>`);
    await stream(n + 1, '', enc.encode(`q ${w} 0 0 ${h} 0 0 cm /Im Do Q`));
    await stream(n + 2, `/Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, page.jpeg);
  }
  let next = first + pages.length * 3;
  const info = next++;
  object(info, `<< /Title ${hex(await protect(utf16(title)))} /Producer ${hex(await protect(enc.encode('Papar')))} >>`);
  let encryptRef = '';
  if (lock) {
    object(next, lock.dictionary);
    encryptRef = ` /Encrypt ${next++} 0 R`;
  }
  const xref = length;
  write(`xref\n0 ${next}\n0000000000 65535 f \n`);
  for (let n = 1; n < next; n++) write(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  const id = hex(random(16));
  write(`trailer\n<< /Size ${next} /Root 1 0 R /Info ${info} 0 R /ID [${id} ${id}]${encryptRef} >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
