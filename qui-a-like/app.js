import { online, demo } from './net.js?v=623862806';
import { samplePosts } from './samples.js?v=623862806';
import { bare, codesFromFile, merge, postOf, sample } from './likes.js?v=623862806';
import { newKey, upload, download, erase } from './profile.js?v=623862806';
import qrcode from './qr.js?v=623862806';

const DEMO = document.documentElement.hasAttribute('data-demo');
// Version d'essai sans serveur : vrais posts, adversaires fictifs, profil gardé dans ce navigateur.
const SOLO = document.documentElement.hasAttribute('data-solo');
const ALONE = DEMO || SOLO;
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LOOKS = ['#ffd23f', '#4cc9f0', '#80ed99', '#ff9f1c', '#b794f6', '#ffffff', '#2ec4b6', '#f7a6c4', '#a3b18a', '#90a8ff', '#e9c46a', '#c9d6df'];
const MODES = {
  who: ['Qui a liké ?', "Un post s'affiche. Qui l'a liké ?"],
  vf: ['Vrai ou faux', 'Ce joueur a-t-il vraiment liké ça ?'],
  intrus: ["L'intrus", "Quatre posts, trois du même joueur. Trouve l'autre."],
  mystere: ['Profil mystère', 'Trois indices. Plus tu réponds tôt, plus ça paie.'],
  mix: ['Mélange', 'Un mode au hasard à chaque manche.'],
};

let s = null; // dernière vue reçue
let key = '';
let invited = /^[a-z]{4}$/i.test(new URLSearchParams(location.search).get('s') ?? '') ? new URLSearchParams(location.search).get('s').toUpperCase() : '';

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.textContent = ''; }, 3500);
}

// Chaque joueur est un cœur : une couleur et une tête.
function heart(look, mood = '') {
  const c = LOOKS[look % LOOKS.length];
  const k = mood === 'sly' ? 1 : look % 4;
  const eye = [
    '<circle cx="37" cy="42" r="6"/><circle cx="63" cy="42" r="6"/>',
    '<path d="M28 38h18a9 9 0 0 1-18 0zM54 38h18a9 9 0 0 1-18 0z"/>',
    '<path d="M24 34h52v7q-3 13-14 12-9-1-12-11-3 10-12 11-11 1-14-12z"/>',
    '<circle cx="37" cy="42" r="6"/><path d="M55 43q8-8 16 0" fill="none" stroke="#26060f" stroke-width="5" stroke-linecap="round"/>',
  ][k];
  const mouth = mood === 'sad' ? 'M40 68q10-9 20 0' : ['M39 60q11 12 22 0', 'M41 63q12 5 18-4', 'M42 64h16', 'M38 59q12 14 24 0'][k];
  return `<svg class="heart" viewBox="0 0 100 94" aria-hidden="true"><path d="M50 92C18 68 3 50 3 29 3 13 15 3 28 3c10 0 18 5 22 13C54 8 62 3 72 3c13 0 25 10 25 26 0 21-15 39-47 63z" fill="${c}" stroke="#26060f" stroke-width="4"/><g fill="#26060f">${eye}</g><path d="${mouth}" fill="none" stroke="#26060f" stroke-width="5" stroke-linecap="round"/></svg>`;
}

const pl = id => s.players.find(p => p.id === id);
const nm = id => (id === s.me ? 'toi' : pl(id).name);
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} et ${a.at(-1)}`;

function home(error = '') {
  document.body.classList.remove('playing');
  s = null;
  editing = false;
  const known = local.get('surnom') ?? '';
  const p = me.get();
  key = 'home';
  const shots = ['montagne', 'pizza', 'chat'].map((t, i) => samplePosts([t])[[0, 0, 2][i]].media.src);
  app.innerHTML = `<div class="home">
    <div><h1>Qui a liké ?</h1>
      <p class="lead">Une publication Instagram s'affiche. Devine qui, dans la bande, l'a likée.</p>
      <form id="f">
        <div><label for="name">Ton prénom ou surnom</label><div class="field"><input id="name" maxlength="20" autocomplete="off" spellcheck="false" required></div></div>
        ${ALONE ? '' : `<div><label for="code">Code du salon <span class="note">(vide pour en créer un)</span></label><div class="field"><input class="codefield" id="code" maxlength="4" autocomplete="off" value="${esc(invited)}"></div></div>`}
        <button class="btn" id="go">${SOLO ? 'Jouer' : DEMO ? 'Essayer la démo' : invited ? 'Rejoindre' : "C'est parti"}</button>
        <p class="note">${SOLO ? 'Version d’essai : tu joues contre des joueurs fictifs, avec tes vrais posts. Ton fichier reste sur ton téléphone.' : DEMO ? 'Démo : tes adversaires et toutes les publications sont inventés.' : 'Gratuit, sans connexion à Instagram et sans mot de passe.'}</p>
      </form>
      <button class="ticket" id="toprofile" data-act="profile">${p ? `<b>Profil de ${esc(p.name)} prêt</b>${p.codes.length} likes et reposts. Voir mon QR code` : '<b>Première fois ? Crée ton profil</b>Ajoute tous tes likes d’un coup avec ton fichier Instagram'}</button></div>
    <div class="pile">${shots.map(x => `<span class="shot"><img src="${x}" alt=""></span>`).join('')}
      <div class="who">${heart(0)}</div><div class="who">${heart(1)}</div><div class="who">${heart(2)}</div></div>
  </div>`;
  const f = document.getElementById('f');
  const code = document.getElementById('code');
  code?.addEventListener('input', () => { document.getElementById('go').textContent = code.value ? 'Rejoindre' : "C'est parti"; });
  document.getElementById('name').value = known;
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const name = cleanName(document.getElementById('name').value);
    if (!validName(name)) return toast("Écris un prénom ou un surnom, 20 lettres au plus.");
    const go = document.getElementById('go');
    go.disabled = true;
    try {
      await net.join(name, code?.value.trim());
      local.set('surnom', name);
    } catch (err) { toast(err.message); go.disabled = false; }
  });
  if (error) toast(error);
}

const local = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* stockage bloqué */ } },
};
// { key, name, codes } : la copie locale du profil chiffré gardé par le site.
const me = {
  get: () => local.get('profil'),
  set(p) { local.set('profil', p); if (p) local.set('surnom', p.name); },
  codes: () => (me.get()?.codes ?? []).filter(c => !unreadable.has(bare(c))),
};
// Posts qui ne se lisent pas ici : ce navigateur ne les propose plus jamais.
const unreadable = new Set(local.get('illisibles') ?? []);
function forgetPost(code) {
  unreadable.add(code);
  local.set('illisibles', [...unreadable]);
}
const cleanName = v => v.trim().replace(/\s+/g, ' ');
const validName = n => /^[\p{L}\p{N} ._'’-]{1,20}$/u.test(n);

let editing = false;

async function giveLikes(codes, name = s ? pl(s.me).name : cleanName(document.getElementById('pname').value)) {
  if (!validName(name)) throw new Error("Écris d'abord ton prénom ou surnom.");
  const old = me.get();
  // Une mise à jour s'ajoute à ce qu'on avait déjà.
  const all = merge([...codes, ...(old?.name === name ? old.codes : [])]).slice(0, 2000);
  const p = { key: old?.name === name ? old.key : newKey(), name, codes: all };
  if (!ALONE) await upload(p);
  me.set(p);
  editing = false;
  key = '';
  if (s) await net.send('likes', { codes: sample(all) });
  else profile();
}

async function forget() {
  const p = me.get();
  if (p && !ALONE) await erase(p.key);
  me.set(null);
  key = '';
  if (s) await net.send('likes', { codes: [] });
  else profile();
}

const byFile = `<label class="btn file" for="file">Choisir le fichier</label><input type="file" id="file" multiple>`;
const EXPORT = 'https://accountscenter.instagram.com/info_and_permissions/dyi/';

function mine() {
  const n = SOLO ? me.codes().length : pl(s.me).count;
  if (n) return `<div class="card mine"><h2>Tes likes sont prêts</h2><p>${n} posts ${SOLO ? 'trouvés dans ton fichier, mélangés' : 'tirés au hasard dans ton profil, renouvelés'} à chaque partie.</p></div>`;
  return `<div class="card mine"><h2>Il manque tes likes</h2>
    <p>Dépose ici le fichier que tu as reçu d'Instagram, sans le dézipper.</p>${byFile}
    <p class="note or">Pas encore de fichier ? <a href="${EXPORT}" target="_blank" rel="noopener noreferrer">Demande-le à Instagram</a> : seulement « J'aime » et les reposts, format JSON. En attendant, tu peux déjà jouer et deviner les likes des autres.</p>
    </div>`;
}

// Le profil se crée une fois, sur téléphone ou sur ordinateur ; le QR code le fait passer sur un autre appareil.
const PHONE = matchMedia('(pointer: coarse)').matches;
function profile() {
  s = null;
  key = 'profile';
  const p = me.get();
  const head = `<div class="top"><b>Mon profil</b><button class="link" id="home" data-act="home">Retour au jeu</button></div>`;
  if (p && !editing && SOLO) {
    app.innerHTML = `${head}<div class="ready solo"><div><h1>C'est prêt !</h1><p class="lead">${esc(p.name)}, ${p.codes.length} likes et reposts trouvés dans ton fichier. Ils restent dans ce navigateur, rien n'est envoyé.</p>
      <button class="btn sun" id="play" data-act="home">Jouer</button>
      <div class="row"><button class="link" id="edit" data-act="edit">Mettre à jour mes likes</button><button class="link" id="forget" data-act="forget">Effacer mes likes</button></div></div></div>${feed(p)}`;
    return watch();
  }
  if (p && !editing) {
    const link = DEMO ? 'Démo de Qui a liké ?' : `${location.origin}${location.pathname}#k=${p.key}`;
    const qr = qrcode(0, 'M');
    qr.addData(link);
    qr.make();
    profile.link = link;
    app.innerHTML = `${head}<div class="ready ${PHONE ? 'phone' : ''}"><div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}</div>
      <div><h1>C'est prêt !</h1><p class="lead">${esc(p.name)}, ${p.codes.length} likes et reposts. ${PHONE ? 'Tu peux jouer. Le QR code sert seulement à retrouver ton profil sur un autre appareil.' : 'Scanne ce code avec ton téléphone pour y retrouver ton profil et jouer.'}</p>
      ${PHONE ? '<button class="btn sun" id="play" data-act="home">Jouer</button>' : ''}
      ${DEMO ? '<p class="lead">Dans la démo, ce code est un exemple et rien n’est enregistré sur le site.</p>' : `<div class="row"><button class="btn" id="copyp" data-act="copyp">Copier mon lien</button></div>
      <p class="lead small">Ton profil est chiffré : le site ne peut pas le lire. Ce code et ce lien en sont la clé, garde-les pour toi.</p>`}
      <div class="row"><button class="link" id="edit" data-act="edit">Mettre à jour mes likes</button><button class="link" id="forget" data-act="forget">Supprimer mon profil</button></div></div></div>
      ${DEMO ? `<div class="card found"><h2>Tes posts trouvés</h2><p>La démo ne peut pas afficher Instagram dans la page. Touche un numéro pour ouvrir le post.</p>
      <div class="nums">${p.codes.map((c, i) => `<a href="https://www.instagram.com/p/${esc(bare(c))}/" target="_blank" rel="noopener noreferrer" aria-label="Post ${i + 1}">${i + 1}</a>`).join('')}</div></div>`
      : feed(p)}`;
    return watch();
  }
  const name = p?.name ?? local.get('surnom') ?? '';
  app.innerHTML = `${head}<div class="card setup"><h2>${p ? 'Mets à jour tes likes' : 'Crée ton profil'}</h2><p>${p ? 'Demande un nouveau fichier et dépose-le ici : les nouveaux likes s’ajoutent aux anciens, donc une période courte suffit.' : 'Une seule fois, sur ton téléphone ou ton ordinateur. Tous tes likes et reposts arrivent d’un coup.'}</p>
    <ol class="steps">
      <li><label for="pname">Ton prénom ou surnom</label><div class="field"><input id="pname" maxlength="20" autocomplete="off" spellcheck="false" value="${esc(name)}"></div></li>
      <li><b>Demande ton fichier à Instagram</b><p><a class="btn sun ask-file" href="${EXPORT}" target="_blank" rel="noopener noreferrer">Ouvrir la page d'Instagram</a></p>
        <p>Touche « Créer un export », ton compte, puis « Exporter vers l'appareil ». Avant de lancer, change ces trois réglages :</p>
        <ul class="ticks"><li>Informations : seulement « J'aime », et les reposts s'ils apparaissent</li><li>Période : ${p ? 'depuis ta dernière mise à jour' : 'depuis le début'}</li><li>Format : JSON, car HTML est choisi d'office</li></ul>
        <p class="note">Instagram te prévient quand le fichier est prêt, souvent en quelques heures. Télécharge-le vite : il reste disponible 4 jours. Tu peux fermer cette page en attendant.</p></li>
      <li><b>Dépose le fichier reçu</b><p>Tel quel, sans le dézipper. S'il y en a plusieurs, choisis-les tous. ${SOLO ? 'Le jeu trie tout seul, et rien ne quitte ton téléphone.' : "Le jeu trie tout seul et chiffre la liste avant de l'enregistrer."}</p><div id="drop">${byFile}${PHONE ? '' : '<p class="note">ou glisse-le ici</p>'}</div></li>
    </ol></div>`;
  document.getElementById('pname').addEventListener('input', e => { const n = cleanName(e.target.value); if (validName(n)) local.set('surnom', n); });
}

function lobby() {
  const boss = s.host === s.me;
  const dis = boss ? '' : 'disabled';
  const seg = (k, vals, unit) => `<div class="seg">${vals.map(v => `<button id="${k}${v}" data-set="${k}" data-v="${v}" ${dis} aria-pressed="${s.settings[k] === v}">${v}${unit}</button>`).join('')}</div>`;
  return `<div class="top"><b>Qui a liké ?</b><button class="link" id="leave" data-act="leave">Quitter</button></div>
  <div class="lobby"><div>
    <div class="invite">${ALONE ? `<h2>${SOLO ? 'Salon d’essai' : 'Salon de démo'}</h2><p>${SOLO ? 'Tes posts sont répartis au hasard entre toi et quatre joueurs fictifs. ' : ''}Dans le vrai jeu, un code et un lien à envoyer à tes amis apparaissent ici.</p>`
      : `<p><b>Code du salon</b></p><p class="code">${s.code}</p><button class="btn" id="copy" data-act="copy">Copier le lien d'invitation</button>`}</div>
    ${DEMO ? '' : mine()}
    <div class="card"><h2>Joueurs</h2><ul class="players">${s.players.map(p => `<li class="${p.online ? '' : 'off'}">${heart(p.look, p.count ? '' : 'sad')}
      <p class="name">${esc(p.name)}</p><p class="note ${p.count ? '' : 'bad'}">${p.count ? `${p.count} like${p.count > 1 ? 's' : ''}` : 'sans likes'}</p></li>`).join('')}</ul></div>
  </div><div class="card"><h2>Mode de jeu</h2>
    <div class="modes">${Object.entries(MODES).map(([k, [t, d]]) => `<button class="mode" id="mode-${k}" data-set="mode" data-v="${k}" ${dis} aria-pressed="${s.settings.mode === k}"><b>${t}</b>${d}</button>`).join('')}</div>
    <b>Manches</b>${seg('rounds', [5, 10, 15], '')}<b>Temps par manche</b>${seg('seconds', [15, 30, 60], ' s')}
    ${boss ? `<button class="btn" id="start" data-act="start" ${s.blocker ? 'disabled' : ''}>Lancer la partie</button>` : ''}
    <p class="why">${esc(s.blocker ?? (boss ? '' : `${pl(s.host)?.name ?? ''} lance la partie.`))}</p></div></div>`;
}

// Lecteur officiel d'Instagram. « sandbox » sans fenêtres ni navigation : aucun toucher ne peut ouvrir Instagram.
const embed = m => `<span class="ig" data-src="${esc(m.src)}" ${m.reel ? 'data-reel' : ''}><iframe src="${esc(m.src.replace('/p/', m.reel ? '/reel/' : '/p/'))}embed/" title="Publication Instagram" sandbox="allow-scripts allow-same-origin" allow="autoplay; encrypted-media" scrolling="no"></iframe></span>`;
const codeOf = ig => ig.dataset.src.split('/').at(-2);

// Le lecteur annonce qu'il se charge, puis sa hauteur. Un post supprimé ou privé n'annonce jamais sa hauteur.
addEventListener('message', e => {
  if (e.origin !== 'https://www.instagram.com' || typeof e.data !== 'string') return;
  const f = [...app.querySelectorAll('.ig iframe')].find(x => x.contentWindow === e.source);
  if (!f) return;
  let m;
  try { m = JSON.parse(e.data); } catch { return; }
  const ig = f.parentElement;
  if (m.type === 'LOADING') ig.lost = setTimeout(() => lost(ig), 2000);
  if (m.type !== 'MEASURE' || !(m.details?.height > 0)) return;
  clearTimeout(ig.lost);
  f.style.height = `${m.details.height}px`;
  ig.dataset.ok = '';
  place(ig.closest('.m'));
  aim();
});

function lost(ig) {
  if (!ig.isConnected) return;
  const code = codeOf(ig);
  forgetPost(code);
  if (ig.closest('.feed')) return ig.closest('.post').remove();
  if (s?.next?.posts.some(p => p.code === code)) net.send('bad', { code }).catch(() => {});
  else if (s?.phase === 'question') net.send('replace', { code }).catch(() => {});
}

// Le lecteur d'Instagram fait 326 px de large : un bandeau de 54 px, le média, puis environ 154 px de boutons.
// On ne garde que le média à l'écran, agrandi. La vidéo d'un reel y occupe 229 px au milieu de deux bandes noires.
const LECTEUR = { large: 326, haut: 54, bas: 154, media: 408, reel: 229 };
const zooms = new Map(); // choix du joueur, par post
let zoomAuto = false; // dernier choix, repris pour les posts dont on ignore le format
const isZoomed = ig => zooms.get(ig.dataset.src) ?? ('reel' in ig.dataset || zoomAuto);
function place(m) {
  const ig = m?.querySelector('.ig');
  if (!ig || !m.clientWidth) return;
  if (ig.aim) return cover(ig, m);
  const { large, haut, bas, media, reel } = LECTEUR;
  const w = m.clientWidth;
  const h = m.clientHeight;
  const total = ig.firstElementChild.offsetHeight;
  const mh = Math.min(media, Math.max(120, total - haut - bas));
  const big = isZoomed(ig) && mh > 350;
  // En plein écran, un post entier se place entre le haut et les boutons ; un reel passe derrière.
  const solo = m.closest('.play.one');
  const top = solo ? 60 : 0;
  const low = solo ? app.querySelector('.game .ask')?.offsetHeight ?? 0 : 0;
  const free = big ? h : Math.max(160, h - top - low);
  const k = big ? Math.min(Math.max(w / reel, h / mh), (w / reel) * 1.25) : Math.min(w / large, free / mh);
  // Un écran plus haut que la vidéo : on la cale en haut, les boutons prennent le bas.
  // Le bouton de lecture, au milieu de la vidéo, doit rester touchable au-dessus des boutons du jeu.
  const mid = big ? Math.min(Math.min(h, mh * k) / 2, h - low - 40) : top + free / 2;
  const side = big ? (large - reel) / 2 : 0;
  ig.style.transform = `translate(${(w - large * k) / 2}px,${mid - (haut + mh / 2) * k}px) scale(${k})`;
  ig.style.clipPath = `inset(${haut + 1}px ${side + 1}px ${Math.max(0, total - haut - mh) + 1}px ${side}px)`;
  const btn = app.querySelector('#zoom');
  if (btn && ig === current()) btn.querySelector('span').textContent = isZoomed(ig) ? 'Réduire' : 'Agrandir';
}
const fit = new ResizeObserver(list => {
  if (list.some(e => e.target.matches('.game, .ask'))) {
    app.querySelector('.game')?.style.setProperty('--ask', `${app.querySelector('.ask').offsetHeight}px`);
    return aim();
  }
  new Set(list.map(e => e.target.closest('.m')).filter(Boolean)).forEach(place);
});
const watchSize = m => { fit.observe(m); const ig = m.querySelector('.ig'); if (ig) fit.observe(ig); };
const current = () => app.querySelector('.play.one:not(.next) .post:not(.off) .ig');

// Lancer la vidéo sans toucher de plus. Le navigateur exige un vrai toucher dans le lecteur : on pose donc le lecteur,
// invisible, exactement sur le bouton du jeu. L'appui sur « Suivant » est aussi l'appui sur « lecture ».
function cover(ig, m) {
  const { large, haut, media } = LECTEUR;
  const b = ig.aim.getBoundingClientRect();
  const r = m.getBoundingClientRect();
  const total = ig.firstElementChild.offsetHeight;
  const mh = Math.min(media, Math.max(120, total - haut - LECTEUR.bas));
  const k = Math.max(b.width / (large - 10), b.height / (mh - 20));
  const x = b.left - r.left + b.width / 2 - (large / 2) * k;
  const y = b.top - r.top + b.height / 2 - (haut + mh / 2) * k;
  const top = haut + mh / 2 - b.height / 2 / k;
  const side = large / 2 - b.width / 2 / k;
  ig.style.transform = `translate(${x}px,${y}px) scale(${k})`;
  ig.style.clipPath = `inset(${top}px ${side}px ${total - top - b.height / k}px ${side}px)`;
}
function aim() {
  const targets = new Map();
  const go = document.getElementById('ready');
  // Tous les posts de la manche doivent avoir répondu, pour écarter à temps ceux qui n'existent plus.
  const nexts = [...app.querySelectorAll('.play.next .ig')];
  const loaded = nexts.every(ig => 'ok' in ig.dataset);
  if (go && nexts.length && 'ok' in nexts[0].dataset && (loaded || Date.now() > patience)) targets.set(nexts[0], go);
  if (s?.phase === 'question' && s.q.type === 'mystere') {
    app.querySelectorAll('.play .post').forEach((p, i) => {
      const ig = p.querySelector('.ig[data-ok]');
      if (ig && i !== clue && s.q.posts[i]) targets.set(ig, document.getElementById(`clue${i}`));
    });
  }
  app.querySelectorAll('.play .ig').forEach(ig => {
    ig.aim = targets.get(ig) ?? null;
    ig.closest('.post').classList.toggle('armed', !!ig.aim);
    place(ig.closest('.m'));
  });
  if (go) {
    const wait = !loaded && Date.now() < patience;
    go.disabled = wait;
    go.textContent = wait ? 'Chargement…' : go.dataset.label;
  }
}
let patience = 0; // passé ce moment, on peut continuer même si Instagram ne répond pas
// Le toucher part dans le lecteur ; la page le devine parce que le lecteur prend le focus.
let caught = null;
setInterval(() => {
  const ig = document.activeElement?.tagName === 'IFRAME' && document.activeElement.parentElement;
  if (!ig || !ig.aim || caught === ig) return;
  caught = ig;
  ig.aim.classList.add('pressed');
  // On laisse l'appui se terminer dans le lecteur avant de le déplacer.
  setTimeout(() => {
    caught = null;
    document.activeElement?.blur();
    if (!ig.isConnected || !s) return;
    if (ig.closest('.next')) goNext();
    else showClue([...app.querySelectorAll('.play .post')].indexOf(ig.closest('.post')));
  }, PHONE ? 160 : 400);
}, 60);

function goNext() {
  if (!s.next) return net.send('ready', {}).catch(err => toast(err.message));
  const { n } = s.next;
  s = { ...s, ready: true, late: s.late.filter(id => id !== s.me) };
  drawGame();
  net.send('ready', { n }).catch(err => toast(err.message));
}

const feed = p => `<h2 class="feedtitle">Tes posts, comme dans le jeu</h2><div class="feed">${p.codes.filter(c => !unreadable.has(bare(c))).map(c => `<figure class="post embed" data-code="${esc(c)}"><span class="m"></span></figure>`).join('')}</div>`;
const watch = () => app.querySelectorAll('.feed .post').forEach(f => near.observe(f));
// Dans la liste du profil, un post n'est chargé que lorsqu'il approche de l'écran.
const near = new IntersectionObserver(list => {
  for (const { isIntersecting, target } of list) {
    if (!isIntersecting) continue;
    near.unobserve(target);
    const m = target.firstElementChild;
    m.innerHTML = embed(postOf(target.dataset.code).media);
    watchSize(m);
  }
}, { rootMargin: '600px 0px' });

const figure = (p, off = false) => {
  const m = p.media;
  return `<figure class="post ${m.kind} ${off ? 'off' : ''}"><span class="m">${m.kind === 'embed' ? embed(m) : `<img src="${esc(m.src)}" alt="${esc(p.caption)}">`}</span></figure>`;
};

const ICON = {
  other: '<path d="M4 9h13l-4-4M20 15H7l4 4"/>',
  again: '<path d="M5 12a7 7 0 1 0 2-5M4 4v5h5"/>',
  zoom: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
let clue = 0; // indice affiché dans « Profil mystère »

// Écrans d'une partie : la publication reste en place d'une étape à l'autre, sinon le lecteur se rechargerait.
const html = new Map();
function fill(sel, text) {
  const el = app.querySelector(sel);
  if (html.get(sel) === text) return;
  html.set(sel, text);
  const focus = el.contains(document.activeElement) && document.activeElement.id;
  el.innerHTML = text;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

function drawGame() {
  if (!app.querySelector('.game')) {
    html.clear();
    app.innerHTML = '<div class="game"><div class="plays"></div><div class="hud"></div><div class="rail"></div><div class="ask"></div></div>';
    fit.disconnect();
    fit.observe(app.querySelector('.ask'));
    fit.observe(app.querySelector('.game'));
  }
  const { q, next } = s;
  const live = !!(next && s.ready); // j'ai lancé la vidéo suivante, j'attends les autres
  const game = app.querySelector('.game');
  const plays = game.firstElementChild;
  const want = [];
  if (q && !live) want.push({ n: q.n, grid: q.type === 'intrus', posts: q.posts });
  if (next) want.push(next);
  [...plays.children].forEach(el => { if (!want.some(w => String(w.n) === el.dataset.n)) el.remove(); });
  for (const w of want) {
    let el = plays.querySelector(`[data-n="${w.n}"]`);
    if (!el) {
      el = document.createElement('div');
      el.dataset.n = w.n;
      plays.append(el);
      if (w === next) { patience = Date.now() + 8000; setTimeout(aim, 8100); }
    }
    const waiting = w === next && !live;
    const was = el.classList.contains('next');
    el.className = `play ${w.grid ? 'grid' : 'one'} ${waiting ? 'next' : ''}`;
    if (!waiting && (was || !el.children.length)) clue = 0;
    w.posts.forEach((p, i) => {
      if (el.children[i]) return;
      el.insertAdjacentHTML('beforeend', w.grid ? `<div class="cell">${figure(p)}<button class="pick" id="p${w.n}o${i}" data-vote="${i}" disabled></button></div>` : figure(p, i > 0));
      const m = el.lastElementChild.querySelector('.embed .m');
      if (m) watchSize(m);
    });
  }
  const shown = s.phase === 'reveal' && !live;
  const quiz = q && !live;
  game.className = `game ${quiz ? q.type : live && next.grid ? 'intrus' : ''} ${shown ? 'shown' : ''}`;
  if (quiz) question(q, shown); else pause(live);
  const time = s.phase === 'question' ? q : s.wait;
  fill('.hud', `${time ? `<div class="time"><i data-t="${s.phase}${q?.n ?? next?.n}" style="transform:scaleX(${(time.left / time.ms).toFixed(1)});animation-duration:${Math.ceil(time.left / 1000)}s"></i></div>` : ''}
      <div class="top"><b>${Math.min(s.settings.rounds, s.round + (quiz ? 0 : 1))} / ${s.settings.rounds}</b>${shown && q.type !== 'intrus' && q.posts[clue]?.url ? `<a class="src" href="${esc(q.posts[clue].url)}" target="_blank" rel="noopener noreferrer">voir le post d’origine</a>` : ''}<button class="link" id="leave" data-act="leave">Quitter</button></div>`);
  aim();
}

// Entre deux manches : la vidéo suivante est déjà chargée, elle démarre avec l'appui sur le bouton.
const readyBtn = label => `<button class="btn sun" id="ready" data-act="ready" data-label="${label}">${label}</button>`;
function pause(live) {
  fill('.rail', '');
  fill('.ask', live ? `<h2>C’est parti !</h2><p class="status" role="status">On attend ${esc(list(s.late.map(id => pl(id).name)))}</p>`
    : `<h2>Prêt ?</h2><p class="hello">${s.next?.posts[0].media.kind === 'embed' ? 'La vidéo démarre quand tu appuies.' : 'Le post s’affiche quand tu appuies.'}</p>${readyBtn('Lancer')}`);
}

function question(q, shown) {
  const lock = shown || q.vote !== null;
  const who = pl(q.subject)?.name;
  const title = {
    who: () => shown ? `C'était ${list(q.answers.map(nm))} !` : 'Qui a liké ça ?',
    vf: () => shown ? `${q.answers[0] === 'vrai' ? 'Vrai' : 'Faux'} !` : `${who} a liké ça ?`,
    intrus: () => shown ? "Voilà l'intrus !" : `Quel post ne vient pas ${/^[aeiouyâàéèêëîïôöûü]/i.test(who) ? `d’${who}` : `de ${who}`} ?`,
    mystere: () => shown ? `C'était ${nm(q.subject)} !` : 'Qui a liké tout ça ?',
  }[q.type]();
  const cls = c => (shown ? (q.answers.includes(c) ? 'right' : 'dim') : q.vote === c ? 'mine' : '');
  const by = c => (shown ? Object.entries(q.votes).filter(([, v]) => v === c).map(([id]) => id) : []);
  const voters = c => (by(c).length ? `<span class="by" title="Choisi par ${esc(list(by(c).map(nm)))}">${by(c).map(id => heart(pl(id).look)).join('')}</span>` : '');
  let opts = '';
  if (q.type === 'vf') opts = `<div class="opts two">${q.choices.map(c => `<button class="opt vf ${cls(c)}" id="o${c}" data-vote="${c}" ${lock ? 'disabled' : ''}>${c === 'vrai' ? 'Vrai' : 'Faux'}${voters(c)}</button>`).join('')}</div>`;
  else if (q.type !== 'intrus') opts = `<div class="opts">${q.choices.map((c, i) => `<button class="opt ${cls(c)}" id="o${i}" data-vote="${esc(c)}" ${lock ? 'disabled' : ''}>${heart(pl(c).look)}<span class="name">${esc(pl(c).name)}</span>${voters(c)}</button>`).join('')}</div>`;
  else app.querySelectorAll('.play.grid:not(.next) .cell').forEach((el, i) => {
    const c = String(i);
    el.className = `cell ${cls(c)}`;
    el.lastElementChild.disabled = lock;
    el.lastElementChild.innerHTML = shown ? voters(c) || (q.answers.includes(c) ? 'L’intrus' : '&nbsp;') : 'C’est lui';
  });
  const tabs = q.type === 'mystere' ? `<div class="tabs">${Array.from({ length: q.total }, (_, i) => `<button id="clue${i}" data-clue="${i}" class="${!shown && i && i === q.posts.length - 1 && i !== clue ? 'new' : ''}" ${q.posts[i] ? '' : 'disabled'} aria-pressed="${i === clue}">Indice ${i + 1}</button>`).join('')}</div>` : '';
  const gains = shown ? s.players.filter(p => q.gains[p.id]).map(p => `<span>${esc(p.name)} +${q.gains[p.id]}</span>`).join('') || '<span>Personne ne marque</span>' : '';
  const credit = q.type !== 'intrus' && q.posts[clue]?.creator ? `<p class="credit"><b>@${esc(q.posts[clue].creator)}</b> ${esc(q.posts[clue].caption)}</p>` : '';
  const last = !s.next;
  fill('.rail', DEMO || shown ? '' : `<button id="replace" data-act="replace">${icon('other')}<span>Changer</span></button>${q.type === 'intrus' ? '' : `<button id="again" data-act="again">${icon('again')}<span>Revoir</span></button><button id="zoom" data-act="zoom">${icon('zoom')}<span>Agrandir</span></button>`}`);
  fill('.ask', `${tabs}${credit}<h2>${esc(title)}</h2>${opts}
      ${shown ? `<div class="gains">${gains}</div><div class="score">${ranked().map(p => `<span class="${p.online ? '' : 'off'}">${heart(p.look)}${p.score}</span>`).join('')}</div><div class="after">${last ? (s.host === s.me ? readyBtn('Voir le podium') : '') : readyBtn('Suivant')}</div>` : '<p class="status" id="status" role="status"></p>'}`);
  patch();
}

const ranked = () => [...s.players].sort((a, b) => b.score - a.score);

function end() {
  const r = ranked();
  const top = r.filter(p => p.score === r[0].score);
  const place = p => r.findIndex(x => x.score === p.score) + 1;
  const step = (p, h) => (p ? `<li>${heart(p.look)}<p class="name">${esc(p.name)}</p><div class="step" style="height:${h}px"><p class="big">${place(p)}</p><b>${p.score} pts</b></div></li>` : '<li></li>');
  return `<div class="end"><h2>${top.length > 1 ? 'Égalité !' : top[0].id === s.me ? 'Tu gagnes !' : `${esc(top[0].name)} gagne !`}</h2>
    <ul class="podium">${step(r[1], 110)}${step(r[0], 160)}${step(r[2], 86)}</ul>
    <div class="rest">${r.length > 3 ? `<ol>${r.slice(3).map(p => `<li><span>${place(p)}. ${esc(p.name)}</span><span>${p.score} pts</span></li>`).join('')}</ol>` : '<b>Quelle bande !</b>'}</div>
    <div class="row" style="justify-content:center">${s.host === s.me ? '<button class="btn sun" id="lobby" data-act="lobby">Rejouer</button>' : `<p style="color:#fff"><b>${esc(pl(s.host)?.name ?? '')} peut relancer une partie.</b></p>`}<button class="link" id="leave" data-act="leave">Quitter</button></div></div>`;
}

function patch() {
  const { q } = s;
  const st = document.getElementById('status');
  if (!st || !q) return;
  st.textContent = `${q.vote !== null ? 'Réponse envoyée. ' : ''}${q.voted} réponse${q.voted > 1 ? 's' : ''} sur ${q.voters}`;
  app.querySelectorAll('[data-vote]').forEach(b => {
    if (q.vote === null) return;
    b.disabled = true;
    b.classList.toggle('mine', b.dataset.vote === q.vote);
  });
}

// Changer d'indice : l'ancien est rechargé, sinon son son continuerait.
function showClue(i) {
  const posts = [...app.querySelectorAll('.play:not(.next) > .post')];
  if (i === clue || !posts[i] || !s.q?.posts[i]) return;
  reload(posts[clue].querySelector('.ig'));
  clue = i;
  posts.forEach((p, n) => p.classList.toggle('off', n !== i));
  drawGame();
}

function reload(ig) {
  if (!ig) return;
  delete ig.dataset.ok;
  ig.firstElementChild.src = ig.firstElementChild.src;
}

function zoom() {
  const ig = current();
  if (!ig) return;
  zoomAuto = !isZoomed(ig);
  zooms.set(ig.dataset.src, zoomAuto);
  place(ig.closest('.m'));
}

function onState(next) {
  editing = false;
  const first = !s;
  const arrived = next.phase === 'lobby' && s?.phase !== 'lobby';
  s = next;
  const inGame = ['ready', 'question', 'reveal'].includes(s.phase);
  document.body.classList.toggle('playing', inGame);
  if (inGame) {
    key = 'game';
    drawGame();
  } else if (JSON.stringify(s) !== key) {
    const focus = document.activeElement?.id;
    key = JSON.stringify(s);
    app.innerHTML = s.phase === 'lobby' ? lobby() : end();
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
    if (first) scrollTo(0, 0);
  }
  // Nouveau tirage à chaque arrivée dans le salon.
  const codes = arrived && !DEMO ? me.codes() : [];
  if (codes.length) net.send('likes', { codes: sample(codes) }).catch(() => {});
}

const copy = (text, ok) => navigator.clipboard.writeText(text).then(() => toast(ok), () => toast(text));

app.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const { act, set, v, vote } = b.dataset;
  if (b.dataset.clue) return showClue(Number(b.dataset.clue));
  if (act === 'zoom') return zoom();
  if (act === 'again') return reload(current());
  if (act === 'ready') return goNext();
  try {
    if (act === 'replace') {
      const ig = current();
      if (ig) forgetPost(codeOf(ig));
      await net.send('replace', { code: ig && codeOf(ig) });
    } else if (vote !== undefined) await net.send('vote', { choice: vote });
    else if (set) await net.send('configure', { settings: { [set]: set === 'mode' ? v : Number(v) } });
    else if (act === 'leave') { await net.leave(); invited = ''; home(); }
    else if (act === 'home') home();
    else if (act === 'profile') profile();
    else if (act === 'edit') { editing = true; key = ''; profile(); }
    else if (act === 'copyp') await copy(profile.link, 'Lien copié, ouvre-le sur ton téléphone.');
    else if (act === 'forget') await forget();
    else if (act === 'copy') {
      await copy(`${location.origin}${location.pathname}?s=${s.code}`, 'Lien copié, envoie-le à tes amis.');
    } else if (act) await net.send(act);
  } catch (err) { toast(err.message); }
});

// Un gros export arrive en plusieurs zips : il suffit que l'un d'eux contienne les likes.
async function readFiles(files) {
  if (!files.length) return;
  try {
    const got = await Promise.allSettled([...files].map(codesFromFile));
    const codes = got.flatMap(r => r.value ?? []);
    if (!codes.length) throw got[0].reason;
    await giveLikes(codes);
  } catch (err) { toast(err.message); }
}
app.addEventListener('change', async e => {
  if (e.target.id !== 'file') return;
  await readFiles(e.target.files);
  e.target.value = '';
});
for (const t of ['dragover', 'drop']) app.addEventListener(t, e => {
  if (!document.getElementById('file')) return;
  e.preventDefault();
  if (t === 'drop') readFiles(e.dataTransfer.files);
});

const net = ALONE ? demo({ onState, codes: SOLO ? () => me.codes() : undefined }) : online({ onState, onGone: home });

// Arrivée par le QR code ou le lien de profil, sinon simple mise à jour de la copie locale.
async function sync() {
  if (ALONE) return;
  const scanned = /^#k=([\w-]{22})$/.exec(location.hash)?.[1];
  if (scanned) history.replaceState(null, '', location.pathname + location.search);
  const k = scanned ?? me.get()?.key;
  if (!k) return;
  try {
    const p = await download(k);
    if (!scanned && me.get()?.key !== k) return;
    me.set(p);
    if (!scanned) return;
    if (key === 'home') home();
    toast(`Profil de ${p.name} retrouvé, tu peux jouer.`);
  } catch (err) {
    if (scanned) toast(err.status === 404 ? "Ce profil n'existe plus, recrée-le avec ton fichier Instagram." : err.message ?? 'Profil illisible.');
  }
}
if (!net.resume()) home();
sync();
addEventListener('hashchange', sync);
