// Profil chiffré : le site ne garde qu'un bloc illisible. La clé reste dans le navigateur et dans le QR code.
const b64 = u => btoa(Array.from(new Uint8Array(u), c => String.fromCharCode(c)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const text = s => new TextEncoder().encode(s);

export const newKey = () => b64(crypto.getRandomValues(new Uint8Array(16)));

export async function derive(key) {
  const base = await crypto.subtle.importKey('raw', bytes(key), 'HKDF', false, ['deriveBits']);
  const part = info => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: text('qui-a-like'), info: text(info) }, base, 256);
  const [id, auth, enc] = await Promise.all(['id', 'auth', 'enc'].map(part));
  return { id: b64(id), auth: b64(auth), aes: await crypto.subtle.importKey('raw', enc, 'AES-GCM', false, ['encrypt', 'decrypt']) };
}

export async function seal(aes, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, text(JSON.stringify(value))));
  const out = new Uint8Array(12 + body.length);
  out.set(iv);
  out.set(body, 12);
  return b64(out);
}

export async function open(aes, data) {
  const u = bytes(data);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, aes, u.slice(12))));
}

async function call(method, id, body) {
  let r;
  try { r = await fetch(`api/profile/${id}`, { method, body: body && JSON.stringify(body) }); } catch { throw new Error('Pas de connexion au serveur.'); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error ?? 'Petit souci côté serveur.'), { status: r.status });
  return out;
}

export async function upload({ key, name, codes }) {
  const { id, auth, aes } = await derive(key);
  await call('PUT', id, { auth, data: await seal(aes, { name, codes }) });
}
export async function download(key) {
  const { id, aes } = await derive(key);
  return { key, ...(await open(aes, (await call('GET', id)).data)) };
}
export async function erase(key) {
  const { id, auth } = await derive(key);
  await call('DELETE', id, { auth });
}
