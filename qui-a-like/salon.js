// Vraies parties sans serveur à nous : le navigateur du créateur tient la partie, un relais public fait suivre les messages.
// Rien de lourd ne passe ici : chaque téléphone charge ses vidéos directement chez Instagram.
import { Room } from './engine.js?v=532009916';
import { postOf, sample } from './likes.js?v=532009916';

// Relais MQTT publics et gratuits. On les utilise tous à la fois : il suffit qu'un seul réponde des deux côtés.
export const RELAYS = ['wss://mqtt.eclipseprojects.io/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const wait = ms => new Promise(r => setTimeout(r, ms));
const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();

// ---- MQTT 3.1.1, juste ce qu'il faut : connexion, abonnement, envoi sans accusé, battement.
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(head, ...parts) {
  const body = parts.reduce((n, p) => n + p.length, 0);
  const size = [];
  for (let n = body; ; n >>= 7) { size.push((n & 127) | (n > 127 ? 128 : 0)); if (n < 128) break; }
  const out = new Uint8Array(1 + size.length + body);
  out.set([head, ...size]);
  let at = 1 + size.length;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
class Relay {
  constructor(url, topic, onData, onUp) {
    Object.assign(this, { url, topic, onData, onUp, tries: 0, up: false, closed: false });
    this.open();
  }

  open() {
    if (this.closed) return;
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch { return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(packet(0x10, str('MQTT'), [4, 2, 0, 50], str(`qal${random(8)}`)));
    ws.onmessage = e => this.read(ws, new Uint8Array(e.data));
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.up = false;
      clearInterval(this.beat);
      this.retry = setTimeout(() => this.open(), Math.min(15000, 800 * 2 ** this.tries++));
    };
  }

  read(ws, d) {
    // Une trame peut contenir plusieurs paquets.
    for (let at = 0; at < d.length;) {
      const type = d[at] >> 4;
      let size = 0;
      let i = at + 1;
      for (let shift = 0; ; shift += 7) { const b = d[i++]; size |= (b & 127) << shift; if (!(b & 128)) break; }
      const body = d.subarray(i, i + size);
      at = i + size;
      if (type === 2) {
        if (body[1] !== 0) return ws.close();
        ws.send(packet(0x82, [0, 1], str(this.topic), [0]));
        this.beat = setInterval(() => ws.readyState === 1 && ws.send(packet(0xc0)), 25000);
      } else if (type === 9) {
        this.up = true;
        this.tries = 0;
        this.onUp();
      } else if (type === 3) this.onData(body.slice(2 + (body[0] << 8 | body[1])));
    }
  }

  send(topic, data) { if (this.up && this.ws.readyState === 1) this.ws.send(packet(0x30, str(topic), data)); }
  close() { this.closed = true; clearInterval(this.beat); clearTimeout(this.retry); this.ws?.close(); }
  wake() { if (!this.up && !this.closed) { clearTimeout(this.retry); this.tries = 0; const old = this.ws; this.ws = null; old?.close(); this.open(); } }
}

// ---- Messages compressés puis chiffrés avec une clé tirée du code : le relais ne voit ni prénoms ni posts.
const pipe = async (data, t) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t)).arrayBuffer());
async function secrets(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('qui-a-like/1'), iterations: 200000 }, base, 384));
  return {
    key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']),
    topic: `quialike/${[...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join('')}`,
  };
}
export const traffic = { sent: 0, bytes: 0 };

async function channel(code, side, onMessage, relays) {
  const { key, topic } = await secrets(code);
  const other = side === 'h' ? 'a' : 'h'; // h : vers l'hôte, a : vers tous les autres
  const seen = [];
  let up;
  const ready = new Promise(r => { up = r; });
  const onData = async d => {
    const id = d.slice(0, 12).join();
    if (seen.includes(id)) return;
    seen.push(id);
    if (seen.length > 200) seen.shift();
    let m;
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12));
      m = JSON.parse(new TextDecoder().decode(await pipe(plain, new DecompressionStream('deflate-raw'))));
    } catch { return; }
    onMessage(m);
  };
  const all = relays.map(url => new Relay(url, `${topic}/${side}`, onData, up));
  return {
    ready,
    async send(m) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await pipe(enc.encode(JSON.stringify(m)), new CompressionStream('deflate-raw'))));
      const data = new Uint8Array(12 + body.length);
      data.set(iv);
      data.set(body, 12);
      traffic.sent++;
      traffic.bytes += data.length;
      all.forEach(r => r.send(`${topic}/${other}`, data));
    },
    wake: () => all.forEach(r => r.wake()),
    close: () => all.forEach(r => r.close()),
  };
}

const store = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v ? sessionStorage.setItem(k, JSON.stringify(v)) : sessionStorage.removeItem(k); } catch { /* navigation privée */ } },
};
const onWake = fn => globalThis.document?.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && fn());

// Un post voyage sous la forme de son identifiant.
const idOf = p => (p.media.reel ? 'r:' : p.media.maybe ? 'x:' : '') + p.code;
const pack = v => ({ ...v, q: v.q && { ...v.q, posts: v.q.posts.map(idOf) }, next: v.next && { ...v.next, posts: v.next.posts.map(idOf) }, probe: v.probe?.map(idOf) });
const unpack = v => ({ ...v, q: v.q && { ...v.q, posts: v.q.posts.map(postOf) }, next: v.next && { ...v.next, posts: v.next.posts.map(postOf) }, probe: v.probe?.map(postOf) });

const SAVED = 'salon-hote';
async function host({ code, id, name, look, bad, saved, onState, relays }) {
  let version = Math.floor(Date.now() / 100); // reste croissant si l'hôte recharge sa page
  let timer;
  let ch = { send() {}, wake() {}, close() {} };
  const last = new Map(); // dernier signe de vie de chaque joueur
  const done = new Map(); // dernier message traité de chaque joueur
  const push = () => {
    clearTimeout(timer);
    timer = null;
    version++;
    ch.send({ t: 'etat', v: version, s: pack(room.view(null)) });
    store.set(SAVED, { code, id, at: Date.now(), room: room.save(idOf) });
  };
  const changed = () => {
    onState(room.view(id));
    timer ??= setTimeout(push, 80); // plusieurs réponses presque en même temps ne font qu'un envoi
  };
  const room = saved ? Room.restore(saved.room, postOf, changed) : new Room(code, changed);
  room.keepHost = true;
  if (!saved) { room.addPlayer(id, name, look); room.ban(bad); }
  room.players.forEach(p => last.set(p.id, Date.now()));
  const acts = {
    likes: m => room.setPosts(m.id, sample(m.codes.filter(c => typeof c === 'string')).map(postOf)),
    vote: m => room.vote(m.id, m.choice), ready: m => room.setReady(m.id, m.n, m.seen), bad: m => room.setBad(m.id, m.code), good: m => room.setGood(m.id, m.codes),
    configure: m => room.configure(m.id, Object(m.settings)), start: m => room.start(m.id),
    replace: m => room.replace(m.id, m.code), lobby: m => room.backToLobby(m.id),
    leave: m => { room.removePlayer(m.id); last.delete(m.id); },
  };
  const hear = m => {
    if (m.t === 'qui') return ch.send({ t: 'vie', v: version });
    if (typeof m.id !== 'string' || m.id === id) return;
    last.set(m.id, Date.now());
    if (m.t === 'entre') {
      let err;
      if (room.player(m.id)) room.player(m.id).left = false;
      else try { room.addPlayer(m.id, String(m.name).slice(0, 20), m.look); } catch (e) { err = e.message; last.delete(m.id); }
      if (!err) room.ban(m.bad);
      return ch.send({ t: 'ok', id: m.id, k: m.k, err });
    }
    if (!room.player(m.id)) return ch.send({ t: 'inconnu', id: m.id });
    room.setOnline(m.id, true);
    if (m.t === 'sync') return push();
    if (m.t !== 'fais') return;
    if (m.k > (done.get(m.id) ?? 0) && Object.hasOwn(acts, m.type)) { done.set(m.id, m.k); acts[m.type](m); }
    ch.send({ t: 'ok', id: m.id, k: m.k });
  };
  ch = await channel(code, 'h', hear, relays);
  const pulse = setInterval(() => {
    ch.send({ t: 'vie', v: version });
    for (const p of room.players) if (p.id !== id && Date.now() - (last.get(p.id) ?? 0) > 25000) room.setOnline(p.id, false);
  }, 5000);
  onWake(() => { if (!ch) return; room.players.forEach(p => last.set(p.id, Date.now())); ch.wake(); push(); });
  changed();
  return {
    code, id, ready: ch.ready, room,
    async send(type, extra) { if (Object.hasOwn(acts, type)) acts[type]({ ...extra, id }); },
    close(end) {
      clearInterval(pulse);
      clearTimeout(timer);
      room.onChange = () => {};
      room.close();
      if (end) { ch.send({ t: 'fin' }); store.set(SAVED, null); }
      const c = ch;
      setTimeout(() => c.close(), 400);
    },
  };
}

const GUEST = 'salon-joueur';
async function guest({ code, id, name, look, bad, onState, onGone, onSilence, relays }) {
  let version = -1;
  let k = Date.now(); // reste croissant après un rechargement
  let heard = Date.now();
  let mine = { n: 0, vote: null };
  let ch;
  const pending = new Map();
  const hear = m => {
    heard = Date.now();
    onSilence(false);
    if (m.t === 'ok' && m.id === id) { pending.get(m.k)?.(m.err); return; }
    if (m.t === 'fin') return onGone('Le créateur a fermé le salon.');
    if (m.t === 'inconnu' && m.id === id && version >= 0) return onGone('Tu n’es plus dans ce salon.');
    if (m.t === 'vie' && version >= 0 && m.v !== version) return ch.send({ t: 'sync', id });
    if (m.t !== 'etat' || m.v <= version) return;
    if (!m.s.players.some(p => p.id === id)) return;
    version = m.v;
    const v = unpack(m.s);
    v.me = id;
    if (v.late) v.ready = !v.late.includes(id);
    if (v.q) {
      if (mine.n !== v.q.n) mine = { n: v.q.n, vote: null };
      v.q.vote = mine.vote ?? (v.q.who.includes(id) ? '?' : null);
    }
    onState(v);
  };
  ch = await channel(code, 'a', hear, relays);
  // Renvoyé jusqu'à l'accusé de réception ; l'hôte ignore les doublons.
  const ask = async m => {
    const n = ++k;
    let answer;
    const got = new Promise(r => { answer = r; });
    pending.set(n, err => answer({ err }));
    try {
      for (let i = 0; i < 7; i++) {
        ch.send({ ...m, id, k: n });
        const r = await Promise.race([got, wait(900 + 300 * i)]);
        if (r) { if (r.err) throw new Error(r.err); return; }
      }
    } finally { pending.delete(n); }
    throw Object.assign(new Error('Le salon ne répond pas.'), { silent: true });
  };
  const pulse = setInterval(() => {
    ch.send({ t: 'la', id });
    if (Date.now() - heard > 14000) onSilence(true);
  }, 8000);
  onWake(() => { heard = Date.now(); ch.wake(); ch.send({ t: 'sync', id }); });
  const close = () => { clearInterval(pulse); setTimeout(() => ch.close(), 400); };
  await Promise.race([ch.ready, wait(8000)]);
  try { await ask({ t: 'entre', name, look, bad }); } catch (err) {
    close();
    throw err.silent ? new Error('Aucun salon ouvert avec ce code. Le créateur doit garder le jeu ouvert à l’écran.') : err;
  }
  ch.send({ t: 'sync', id });
  return {
    code, id,
    send(type, extra) {
      if (type === 'vote') mine.vote = extra.choice;
      return ask({ t: 'fais', type, ...extra });
    },
    close(end) { if (end) ask({ t: 'fais', type: 'leave' }).catch(() => {}); close(); },
  };
}

export function salon({ onState, onGone, onSilence = () => {}, relays = RELAYS }) {
  let me = null;
  let opening = null; // l'écran peut déjà envoyer quelque chose alors que l'entrée se termine
  const open = p => { opening = p; p.catch(() => {}); return p; };
  const gone = msg => { me?.close(); me = null; store.set(GUEST, null); onGone(msg); };
  const free = async code => { // personne ne répond : le code est libre
    let taken = false;
    const ch = await channel(code, 'a', () => { taken = true; }, relays);
    if (!await Promise.race([ch.ready.then(() => true), wait(9000)])) { ch.close(); throw new Error('Pas de connexion au relais du jeu. Vérifie ton réseau et réessaie.'); }
    ch.send({ t: 'qui' });
    await wait(1200);
    ch.close();
    return !taken;
  };
  const enter = async g => {
    me = await guest({ ...g, onState, onGone: gone, onSilence, relays });
    store.set(GUEST, { code: g.code, id: g.id, name: g.name, look: g.look });
  };
  return {
    resume() {
      const h = store.get(SAVED);
      if (h && Date.now() - h.at < 3 * 3600e3) { open(wait(0).then(() => host({ code: h.code, id: h.id, saved: h, onState, relays })).then(x => { me = x; })); return true; }
      const g = store.get(GUEST);
      if (g) open(enter({ ...g, bad: [] })).catch(err => gone(err.message));
      return !!g;
    },
    async join(name, { code, look, bad = [] }) {
      me?.close();
      const id = random(6);
      if (code) return open(enter({ code: code.toUpperCase(), id, name, look, bad }));
      let mine;
      do mine = [...crypto.getRandomValues(new Uint8Array(4))].map(b => LETTERS[b % LETTERS.length]).join(''); while (!await free(mine));
      store.set(GUEST, null);
      await open(wait(0).then(() => host({ code: mine, id, name, look, bad, onState, relays })).then(x => { me = x; }));
    },
    async send(type, extra) { await opening; return me?.send(type, extra); },
    async leave() { me?.close(true); me = null; store.set(GUEST, null); },
  };
}
