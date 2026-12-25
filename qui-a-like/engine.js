// Moteur de jeu, sans réseau ni DOM : utilisé par le serveur et par la démo.
export const MODES = ['who', 'vf', 'intrus', 'mystere', 'mix'];
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
const WAIT_MS = 40000; // au-delà, la manche suivante part sans les retardataires

const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export class Room {
  // onChange() est appelé à chaque changement que les joueurs doivent voir.
  constructor(code, onChange = () => {}) {
    this.code = code;
    this.onChange = onChange;
    this.players = [];
    this.host = null;
    this.settings = { mode: 'who', rounds: 10, seconds: 30 };
    this.phase = 'lobby';
    this.round = 0;
    this.used = new Set();
    this.bad = new Set(); // posts illisibles, jamais retirés au sort
    this.good = new Set(); // vidéos déjà vues en train de jouer sur un des téléphones
    this.next = null; // manche suivante, déjà tirée pour que les téléphones la chargent d'avance
    this.ready = new Set();
    this.count = 0;
    this.patient = false; // sans limite d'attente entre deux manches (essai seul)
    this.subjects = [];
    this.q = null;
    this.timer = null;
  }

  player(id) { return this.players.find(p => p.id === id); }

  // look : avatar choisi (numéro du gif), le premier libre s'il manque ou s'il est déjà pris.
  addPlayer(id, name, avatar) {
    if (this.players.length >= MAX_PLAYERS) throw new Error('Le salon est plein.');
    if (this.players.some(p => p.name.toLowerCase() === name.toLowerCase())) throw new Error('Ce nom est déjà dans le salon.');
    const taken = new Set(this.players.map(p => String(p.look)));
    let look = String(avatar);
    if (!/^\d{1,2}$/.test(look) || taken.has(look)) for (look = 0; taken.has(String(look));) look++;
    const p = { id, name, look, score: 0, posts: [], status: 'todo', online: true };
    this.players.push(p);
    this.host ??= id;
    this.onChange();
    return p;
  }

  setPosts(id, posts, status = posts.length ? 'ok' : 'todo') {
    const p = this.player(id);
    if (!p) return;
    p.posts = posts;
    p.status = status;
    this.onChange();
  }

  setOnline(id, online) {
    const p = this.player(id);
    if (!p || p.online === online) return;
    p.online = online;
    this.fixHost();
    if (!this.checkAllVoted() && !this.checkReady()) this.onChange();
  }

  removePlayer(id) {
    const p = this.player(id);
    if (!p) return;
    if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p);
    else { p.online = false; p.left = true; }
    this.fixHost();
    if (!this.checkAllVoted() && !this.checkReady()) this.onChange();
  }

  fixHost() {
    if (this.keepHost) return; // la partie vit dans le navigateur du créateur
    if (this.player(this.host)?.online) return;
    this.host = (this.players.find(p => p.online) ?? this.players[0])?.id ?? null;
  }

  configure(id, s) {
    if (id !== this.host || this.phase !== 'lobby') return;
    if (MODES.includes(s.mode)) this.settings.mode = s.mode;
    if ([5, 10, 15].includes(s.rounds)) this.settings.rounds = s.rounds;
    if ([15, 30, 60].includes(s.seconds)) this.settings.seconds = s.seconds;
    this.onChange();
  }

  // Renvoie la raison pour laquelle on ne peut pas lancer, ou null.
  blocker() {
    const n = this.players.length;
    if (n < MIN_PLAYERS) return `Il faut au moins ${MIN_PLAYERS} joueurs.`;
    if (this.players.filter(p => p.posts.length).length < 2) return 'Il faut les likes d’au moins 2 joueurs.';
    const { mode } = this.settings;
    if ((mode === 'intrus' || mode === 'mystere') && !this.players.some(p => p.posts.length >= 3))
      return 'Ce mode demande un joueur avec au moins 3 likes.';
    return null;
  }

  start(id) {
    if (id !== this.host || this.phase !== 'lobby' || this.blocker()) return;
    this.players.forEach(p => { p.score = 0; });
    this.round = 0;
    this.used.clear();
    this.subjects = [];
    this.prepare();
    this.wait('ready');
  }

  // Chaque joueur lance la manche suivante quand il veut ; elle démarre quand tout le monde y est.
  // « seen » : ce joueur a la preuve que la vidéo joue, donc elle n'est pas bloquée.
  setReady(id, n, seen) {
    if (!this.player(id) || !['ready', 'reveal'].includes(this.phase)) return;
    if (!this.next) { if (id === this.host) this.go(); return; }
    if (n !== this.next.n || this.ready.has(id)) return;
    this.ready.add(id);
    if (seen === true) { this.next.seen = true; this.next.posts.forEach(p => this.good.add(p.code)); }
    if (!this.checkReady()) this.onChange();
  }

  late() { return this.players.filter(p => p.online && !this.ready.has(p.id)); }

  checkReady() {
    if (!['ready', 'reveal'].includes(this.phase) || !this.next || !this.ready.size || this.late().length) return false;
    this.go();
    return true;
  }

  // Un téléphone n'arrive pas à lire un post de la manche suivante : on le remplace avant de la montrer.
  setBad(id, code) {
    if (!this.player(id) || !this.known(code)) return;
    this.ban([code]);
  }

  // Un téléphone a vu jouer ces vidéos : elles passent avant celles dont on ne sait rien.
  setGood(id, codes) {
    if (!this.player(id) || !Array.isArray(codes)) return;
    codes.slice(0, 300).filter(c => this.known(c)).forEach(c => { this.good.add(c); this.bad.delete(c); });
    if ((this.phase === 'question' || !this.ready.size) && this.next && !this.next.posts.every(p => this.sure(p)) && this.improve()) this.onChange();
  }

  known(code) { return this.players.some(p => p.posts.some(x => x.code === code)); }
  // Seules les vidéos peuvent être bloquées par Instagram.
  sure(post) { return this.good.has(post.code) || !(post.media?.reel || post.media?.maybe); }

  // Pendant une manche, la suivante est retirée au profit d'une vidéo vérifiée, s'il y en a une.
  improve() {
    if (this.next.type === 'intrus' || this.next.type === 'mystere') return this.swap(p => !this.sure(p), p => this.sure(p));
    const old = this.next;
    const used = new Set(this.used);
    const subjects = [...this.subjects];
    old.posts.forEach(p => this.used.delete(p.code));
    this.subjects.pop();
    const q = this.build();
    if (!q?.posts.every(p => this.sure(p))) { Object.assign(this, { used, subjects }); return false; }
    this.next = { ...q, n: ++this.count };
    return true;
  }

  // Vidéos à vérifier pendant que les joueurs jouent, en commençant par ceux qui en ont le moins de sûres.
  probe() {
    const lists = this.players.map(p => ({ sure: this.fresh(p).filter(x => this.sure(x)).length, posts: this.fresh(p).filter(x => !this.sure(x)) }))
      .sort((a, b) => a.sure - b.sure).map(l => l.posts);
    const out = new Map();
    for (let i = 0; out.size < 16 && lists.some(l => l[i]); i++) lists.forEach(l => { if (l[i] && out.size < 16) out.set(l[i].code, l[i]); });
    return [...out.values()];
  }

  ban(codes) {
    if (!Array.isArray(codes)) return;
    codes.slice(0, 300).forEach(c => { if (typeof c === 'string') this.bad.add(c); });
    if (!this.next?.posts.some(p => this.bad.has(p.code))) return;
    if (!this.swap()) this.prepare();
    this.ready.clear();
    this.onChange();
  }

  // À plusieurs posts, on ne remplace que les illisibles : les autres vidéos sont déjà lancées.
  swap(out = p => this.bad.has(p.code), into = () => true) {
    const { next } = this;
    let done = false;
    if (next.type !== 'intrus' && next.type !== 'mystere') return false;
    const owner = this.player(next.subject);
    for (const [i, post] of next.posts.entries()) {
      if (!out(post)) continue;
      const odd = next.type === 'intrus' && next.answers[0] === String(i);
      const all = odd ? this.players.filter(p => p !== owner).flatMap(p => this.fresh(p)).filter(x => !this.owners(x).includes(owner.id)) : this.fresh(owner);
      const pool = all.filter(into);
      if (!pool.length) { if (this.bad.has(post.code)) return false; continue; }
      if (!this.bad.has(post.code)) this.used.delete(post.code);
      next.posts[i] = this.rank(pool)[0];
      this.used.add(next.posts[i].code);
      done = true;
    }
    return done;
  }

  // Seul le créateur du salon peut changer une manche en cours.
  replace(id, code) {
    if (id !== this.host || this.phase !== 'question') return;
    if (this.q.posts.some(p => p.code === code)) this.bad.add(code);
    this.round--;
    this.q = null;
    this.ready.clear();
    if (!this.next) this.prepare(); // sinon la manche suivante est déjà chargée
    this.wait('ready');
  }

  backToLobby(id) {
    if (id !== this.host || this.phase !== 'end') return;
    this.players = this.players.filter(p => !p.left);
    this.phase = 'lobby';
    this.q = null;
    this.onChange();
  }

  prepare() {
    this.ready.clear();
    this.next = null;
    if (this.round >= this.settings.rounds) return;
    this.next = this.build();
    if (!this.next) { this.used.clear(); this.q?.posts.forEach(p => this.used.add(p.code)); this.next = this.build(); }
    if (this.next) this.next.n = ++this.count;
  }

  wait(phase) {
    clearTimeout(this.timer);
    this.phase = phase;
    this.setDeadline(WAIT_MS);
    if (!this.patient) this.timer = setTimeout(() => this.go(), WAIT_MS);
    this.onChange();
  }

  go() {
    clearTimeout(this.timer);
    const q = this.next;
    this.next = null;
    if (!q) {
      this.phase = 'end';
      this.q = null;
      this.onChange();
      return;
    }
    this.round++;
    this.phase = 'question';
    this.q = { ...q, votes: {}, clue: q.type === 'mystere' ? 1 : q.posts.length };
    const ms = this.settings.seconds * 1000;
    this.q.ms = ms;
    this.q.startedAt = Date.now();
    this.setDeadline(ms);
    this.prepare(); // les téléphones ont toute la manche pour charger la suivante
    if (q.type === 'mystere') this.scheduleClue();
    else this.timer = setTimeout(() => this.reveal(), ms);
    this.onChange();
  }

  setDeadline(ms) { this.deadline = Date.now() + ms; }

  scheduleClue() {
    const { q } = this;
    this.timer = setTimeout(() => {
      if (q.clue >= q.posts.length) return this.reveal();
      q.clue++;
      this.scheduleClue();
      this.onChange();
    }, q.ms / q.posts.length);
  }

  // Un joueur au hasard, chacun son tour.
  subject(min) {
    const turns = p => this.subjects.filter(i => i === p.id).length;
    const least = a => Math.min(...a.map(turns));
    const all = this.players.filter(p => this.fresh(p).length >= min);
    if (!all.length) return null;
    // De préférence quelqu'un dont les vidéos sont vérifiées, sans tomber toujours sur le même.
    const sure = all.filter(p => this.fresh(p).filter(x => this.sure(x)).length >= min);
    const ok = sure.length && least(sure) <= least(all) + 1 ? sure : all;
    return pick(ok.filter(p => turns(p) === least(ok)));
  }

  // Au hasard, les vidéos vérifiées d'abord.
  rank(posts) { return shuffle(posts).sort((a, b) => this.sure(b) - this.sure(a)); }

  fresh(p) { return p.posts.filter(x => !this.used.has(x.code) && !this.bad.has(x.code)); }
  owners(post) { return this.players.filter(p => p.posts.some(x => x.code === post.code)).map(p => p.id); }

  build() {
    const { mode } = this.settings;
    const types = mode === 'mix' ? shuffle(MODES.slice(0, 4)) : [mode];
    for (const type of types) {
      const q = this.buildOne(type);
      if (!q) continue;
      q.posts.forEach(x => this.used.add(x.code));
      this.subjects.push(q.subject);
      return q;
    }
    return null;
  }

  buildOne(type) {
    const s = this.subject(type === 'intrus' || type === 'mystere' ? 3 : 1);
    if (!s) return null;
    const mine = this.rank(this.fresh(s));
    const foreign = () => this.rank(this.players.filter(p => p !== s).flatMap(p => this.fresh(p)))
      .find(x => !this.owners(x).includes(s.id));
    if (type === 'who') {
      const owners = this.owners(mine[0]);
      return { type, subject: s.id, posts: [mine[0]], answers: owners };
    }
    if (type === 'mystere')
      return { type, subject: s.id, posts: mine.slice(0, 3), answers: [s.id] };
    if (type === 'vf') {
      const other = Math.random() < 0.5 ? foreign() : null;
      return { type, subject: s.id, posts: [other ?? mine[0]], answers: [other ? 'faux' : 'vrai'] };
    }
    const odd = foreign();
    if (!odd) return null;
    const posts = shuffle([...mine.slice(0, 3), odd]);
    return { type, subject: s.id, posts, answers: [String(posts.indexOf(odd))] };
  }

  choices() {
    const { type, posts } = this.q;
    if (type === 'vf') return ['vrai', 'faux'];
    if (type === 'intrus') return posts.map((_, i) => String(i));
    return this.players.filter(p => p.posts.length).map(p => p.id);
  }

  vote(id, choice) {
    const { q } = this;
    if (this.phase !== 'question' || !this.player(id) || q.votes[id]) return;
    if (!this.choices().includes(choice)) return;
    q.votes[id] = { choice, at: Date.now() - q.startedAt, clue: q.clue };
    if (!this.checkAllVoted()) this.onChange();
  }

  // Celui à qui est le post devine comme les autres, sans être prévenu.
  voters() { return this.players.filter(p => p.online); }

  checkAllVoted() {
    if (this.phase !== 'question') return false;
    const v = this.voters();
    if (!v.length || !v.every(p => this.q.votes[p.id])) return false;
    this.reveal();
    return true;
  }

  reveal() {
    clearTimeout(this.timer);
    const { q } = this;
    q.gains = {};
    for (const [id, v] of Object.entries(q.votes)) {
      if (!q.answers.includes(v.choice)) continue;
      q.gains[id] = q.type === 'mystere'
        ? [150, 100, 50][v.clue - 1]
        : 100 + Math.round(50 * Math.max(0, 1 - v.at / q.ms));
    }
    for (const p of this.players) p.score += q.gains[p.id] ?? 0;
    if (!this.next) this.prepare();
    this.wait('reveal');
  }

  // Ce qu'un joueur a le droit de voir. La réponse n'y figure qu'à la révélation. Sans joueur : la vue commune à tous.
  view(id) {
    const { q } = this;
    const v = {
      code: this.code, phase: this.phase, me: id, host: this.host, settings: { ...this.settings },
      round: this.round, blocker: this.phase === 'lobby' ? this.blocker() : null,
      players: this.players.map(p => ({
        id: p.id, name: p.name, look: p.look, score: p.score, status: p.status, count: p.posts.length, online: p.online,
      })),
    };
    const show = ({ code, media, caption, creator, url }) => ({ code, media, caption, creator, url });
    if (this.phase === 'ready' || this.phase === 'reveal' || this.phase === 'question') {
      v.probe = this.probe().map(show);
      // Tous les posts partent d'avance pour se charger ; ni le mode ni la réponse ne partent avec.
      v.next = this.next && { n: this.next.n, grid: this.next.type === 'intrus', seen: this.next.seen, sure: this.next.posts.map(p => this.sure(p)), posts: this.next.posts.map(show) };
    }
    if (this.phase === 'ready' || this.phase === 'reveal') {
      v.ready = this.ready.has(id);
      v.late = this.late().map(p => p.id);
      v.wait = this.patient ? null : { left: Math.max(0, this.deadline - Date.now()), ms: WAIT_MS };
    }
    if (!q) return v;
    const shown = this.phase === 'reveal';
    v.q = {
      n: q.n,
      type: q.type,
      subject: q.type === 'vf' || q.type === 'intrus' || shown ? q.subject : null,
      posts: q.posts.slice(0, shown ? undefined : q.clue).map(show),
      total: q.posts.length,
      choices: this.choices(),
      vote: q.votes[id]?.choice ?? null,
      voted: Object.keys(q.votes).length,
      who: Object.keys(q.votes),
      voters: this.voters().length,
      left: Math.max(0, this.deadline - Date.now()),
      ms: q.ms,
    };
    if (shown) Object.assign(v.q, {
      answers: q.answers, gains: q.gains,
      votes: Object.fromEntries(Object.entries(q.votes).map(([k, x]) => [k, x.choice])),
    });
    return v;
  }

  close() { clearTimeout(this.timer); }

  // Le téléphone du créateur peut recharger la page : la partie reprend où elle en était.
  save(idOf) {
    const post = p => idOf(p);
    const round = q => q && { ...q, posts: q.posts.map(post) };
    const { code, host, settings, phase, round: n, subjects, count, deadline } = this;
    return {
      code, host, settings, phase, round: n, subjects, count, deadline, used: [...this.used], bad: [...this.bad], good: [...this.good], ready: [...this.ready],
      players: this.players.map(p => ({ ...p, posts: p.posts.map(post) })), q: round(this.q), next: round(this.next),
    };
  }

  static restore(o, postOf, onChange) {
    const r = new Room(o.code, onChange);
    const round = q => q && { ...q, posts: q.posts.map(postOf) };
    Object.assign(r, o, {
      used: new Set(o.used), bad: new Set(o.bad), good: new Set(o.good), ready: new Set(o.ready), q: round(o.q), next: round(o.next),
      players: o.players.map(p => ({ ...p, posts: p.posts.map(postOf) })),
    });
    const left = Math.max(500, o.deadline - Date.now());
    if (r.phase === 'question') r.timer = setTimeout(() => { r.q.clue = r.q.posts.length; r.reveal(); }, left);
    else if (r.phase === 'ready' || r.phase === 'reveal') r.timer = setTimeout(() => r.go(), left);
    return r;
  }
}
