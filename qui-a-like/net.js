// Deux façons de jouer avec la même interface : en ligne (serveur) ou en démo (tout dans la page).
import { Room } from './engine.js?v=532009916';
import { samplePosts, samplesFor } from './samples.js?v=532009916';
import { MAX_CODES, postOf, shuffle } from './likes.js?v=532009916';

const KEY = 'qui-a-like';
const store = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* navigation privée */ } },
};

const act = data => post(`api/action?code=${data.code}`, data);

async function post(path, data) {
  let r;
  try {
    r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  } catch { throw new Error('Pas de connexion au serveur.'); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error ?? 'Petit souci côté serveur.'), { status: r.status });
  return out;
}

export function online({ onState, onGone }) {
  let me = store.get();
  let es;
  const listen = () => {
    es?.close();
    es = new EventSource(`api/events?${new URLSearchParams(me)}`);
    es.onmessage = e => onState(JSON.parse(e.data));
    // Une erreur HTTP ferme le flux pour de bon ; une coupure réseau se rétablit seule.
    es.onerror = async () => {
      if (es.readyState !== EventSource.CLOSED) return;
      const mine = me;
      try { await act({ ...me, type: 'ping' }); } catch (err) {
        if (err.status === 404 && me === mine) { store.set(null); me = null; return onGone(err.message); }
      }
      setTimeout(() => { if (me === mine) listen(); }, 2000);
    };
  };
  return {
    resume() { if (me) listen(); return !!me; },
    async join(name, { code, look }) { me = await post('api/join', { name, code, look }); store.set(me); listen(); },
    send: (type, extra) => act({ ...me, type, ...extra }),
    async leave() { const old = me; es?.close(); me = null; store.set(null); await act({ ...old, type: 'leave' }).catch(() => {}); },
  };
}

// `codes` (version d'essai) : les vrais posts du joueur, répartis au hasard entre lui et les joueurs fictifs.
export function demo({ onState, codes = () => [] }) {
  const BOTS = [['Léa', ['montagne', 'chat'], '8'], ['Karim', ['foot', 'jeu'], '10'], ['Nina', ['pizza', 'plante'], '6'], ['Jules', ['concert', 'plage'], '9']];
  let room;
  let asked = null;
  // Les joueurs fictifs répondent après un délai, justes un peu plus d'une fois sur deux.
  const botsPlay = () => {
    if (room.next && (room.phase === 'ready' || room.phase === 'reveal')) {
      const { n } = room.next;
      setTimeout(() => BOTS.forEach(([id]) => room.setReady(id, n)));
    }
    if (room.phase !== 'question' || asked === room.q) return;
    const { q } = room;
    asked = q;
    for (const [id] of BOTS) {
      setTimeout(() => {
        if (room.q !== q) return;
        const wrong = room.choices().filter(c => !q.answers.includes(c));
        const from = Math.random() < 0.55 || !wrong.length ? q.answers : wrong;
        room.vote(id, from[Math.floor(Math.random() * from.length)]);
      }, q.ms * (0.15 + Math.random() * 0.6));
    }
  };
  const deal = () => {
    const all = shuffle(codes());
    const ids = ['moi', ...BOTS.map(b => b[0])];
    // Moins de 15 posts ne suffisent pas pour cinq joueurs : on garde alors les dessins.
    if (all.length < 15) {
      BOTS.forEach(([id, themes]) => room.setPosts(id, samplePosts(themes)));
      return room.setPosts('moi', all.length ? all.map(postOf) : samplesFor(room.player('moi').name));
    }
    ids.forEach((id, k) => room.setPosts(id, all.filter((_, i) => i % ids.length === k).slice(0, MAX_CODES).map(postOf)));
  };
  return {
    resume: () => false,
    async join(name, { look } = {}) {
      if (BOTS.some(b => b[0].toLowerCase() === name.toLowerCase())) throw new Error('Ce nom est pris par un joueur de la démo.');
      asked = null;
      room = new Room('DEMO', () => { onState(room.view('moi')); botsPlay(); });
      room.patient = true;
      room.addPlayer('moi', name, look);
      BOTS.forEach(([id, , l]) => room.addPlayer(id, id, l));
      room.configure('moi', { rounds: 5 });
      deal();
    },
    async send(type, x = {}) {
      ({
        vote: () => room.vote('moi', x.choice), configure: () => room.configure('moi', x.settings),
        likes: deal, start: () => room.start('moi'), ready: () => room.setReady('moi', x.n), bad: () => room.setBad('moi', x.code), good: () => room.setGood('moi', x.codes),
        lobby: () => room.backToLobby('moi'), replace: () => room.replace('moi', x.code),
      })[type]();
    },
    async leave() { room.onChange = () => {}; room.close(); },
  };
}
