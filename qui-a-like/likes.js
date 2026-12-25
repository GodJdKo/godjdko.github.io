// Un identifiant plus long que 14 caractères est celui d'un compte privé : il ne s'afficherait pas.
// Lit les likes et reposts d'un joueur dans son navigateur, depuis l'export officiel d'Instagram (zip, json, html).
const LINK = /instagram\.com(?:\\?\/)+(?:[\w.]+(?:\\?\/)+)?(p|reels?|tv)(?:\\?\/)+([\w-]{5,14})(?![\w-])/g;
export const MAX_CODES = 40;
const KEEP = 2000;
const FILES = /(^|\/)((liked_posts|likes_media_likes|likes)[^/]*|[^/]*reposts?[^/]*)\.(json|html)$/i;

// Un reel est noté « r: » devant son identifiant : sa vidéo est verticale, le jeu peut l'afficher en plein écran.
// « x: » : format inconnu, peut-être un reel (profils créés avant que le jeu note les reels).
export const VALID = /^([rx]:)?[\w-]{5,14}$/;
export const bare = code => code.replace(/^[rx]:/, '');
export const doubt = codes => (codes.some(c => c.startsWith('r:')) ? codes : codes.map(c => `x:${bare(c)}`));
export function merge(codes) {
  const kinds = new Map();
  for (const c of codes) if (c !== bare(c) || !kinds.has(bare(c))) kinds.set(bare(c), c);
  return [...kinds.values()];
}
export const codesIn = text => merge([...text.matchAll(LINK)].map(m => (m[1].startsWith('reel') ? 'r:' : '') + m[2]));

async function zipEntries(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer());
  let i = tail.byteLength - 22;
  while (i >= 0 && tail.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error('Ce fichier zip est illisible.');
  const size = tail.getUint32(i + 12, true);
  const start = tail.getUint32(i + 16, true);
  if (start === 0xffffffff) throw new Error('Export trop gros : redemande-le avec seulement les « J’aime ».');
  const dir = new DataView(await file.slice(start, start + size).arrayBuffer());
  const out = [];
  for (let p = 0; p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50;) {
    const n = dir.getUint16(p + 28, true);
    out.push({
      name: new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, n)),
      method: dir.getUint16(p + 10, true), size: dir.getUint32(p + 20, true), at: dir.getUint32(p + 42, true),
    });
    p += 46 + n + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
  }
  return out;
}

async function unzip(file, e) {
  const head = new DataView(await file.slice(e.at, e.at + 30).arrayBuffer());
  const from = e.at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const data = file.slice(from, from + e.size);
  return new Response(e.method === 8 ? data.stream().pipeThrough(new DecompressionStream('deflate-raw')) : data).text();
}

export async function codesFromFile(file) {
  const zip = new DataView(await file.slice(0, 4).arrayBuffer());
  let text;
  if (file.size > 4 && zip.getUint32(0, true) === 0x04034b50) {
    const found = (await zipEntries(file)).filter(e => FILES.test(e.name));
    if (!found.length) throw new Error("Ni likes ni reposts dans cet export : coche bien « J'aime » en le demandant.");
    text = (await Promise.all(found.map(e => unzip(file, e)))).join('\n');
  } else {
    if (file.size > 100e6) throw new Error('Fichier trop gros.');
    text = await file.text();
  }
  const codes = codesIn(text);
  if (!codes.length) throw new Error('Aucun like ni repost trouvé dans ce fichier.');
  return codes.slice(0, KEEP); // les plus récents d'abord, ils ont plus de chances d'exister encore
}

export function postOf(id) {
  const code = bare(id);
  const src = `https://www.instagram.com/p/${code}/`;
  return { code, caption: '', creator: '', url: src, media: { kind: 'embed', src, reel: id.startsWith('r:'), maybe: id.startsWith('x:') } };
}

export function shuffle(codes) {
  const a = [...codes];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const sample = codes => shuffle(codes).slice(0, MAX_CODES);
