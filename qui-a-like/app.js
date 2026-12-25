import { online, demo } from './net.js?v=532009916';
import { MAX_CODES, bare, doubt, codesFromFile, merge, postOf, sample } from './likes.js?v=532009916';
import { newKey, upload, download, erase } from './profile.js?v=532009916';
import qrcode from './qr.js?v=532009916';
import { salon } from './salon.js?v=532009916';
import { AVATARS, deco, face, isLook, randomLook } from './avatar.js?v=532009916';

const DEMO = document.documentElement.hasAttribute('data-demo');
// Version sans serveur (GitHub Pages) : le créateur du salon tient la partie, le profil reste dans ce navigateur.
const SOLO = document.documentElement.hasAttribute('data-solo');
const ALONE = DEMO || SOLO;
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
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

const pl = id => s.players.find(p => p.id === id);
const nm = id => (id === s.me ? 'toi' : pl(id).name);
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} et ${a.at(-1)}`;

// Bandeau défilant et pied de page, comme sur les vieux forums.
const ticker = text => `<div class="ticker deco" aria-hidden="true"><p>${`<span>${text}</span>`.repeat(2)}</p></div>`;
const footer = () => `<footer>${deco('chantier', 'wide')}
  <p><i>Page faite à la main dans le Bloc-notes, optimisée pour 800 x 600</i></p>
  <div class="zoo">${deco('chien', 'dog')}${deco('hello', 'hello')}${deco('crane', 'skull')}</div><p class="visits deco">Compteur de visites (en panne depuis 2003) <img src="gifs/compteur.gif" alt=""></p>
  <button class="link" id="calm" data-act="calm"></button>${deco('flammes', 'flames')}</footer>`;
function calm() {
  const on = !!local.get('calme');
  document.body.classList.toggle('calm', on);
  const b = document.getElementById('calm');
  if (b) b.textContent = on ? 'Remettre le décor animé' : 'Couper le décor animé';
}

// Petites étoiles sous le doigt, sauf pendant une manche.
let spark = 0;
addEventListener('pointermove', e => {
  if (e.timeStamp - spark < 70 || document.body.matches('.playing,.calm') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  spark = e.timeStamp;
  const i = new Image(18, 18);
  i.src = 'gifs/etoile.gif';
  i.alt = '';
  i.className = 'spark';
  i.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
  i.onanimationend = () => i.remove();
  document.body.append(i);
}, { passive: true });

function home(error = '') {
  document.body.classList.remove('silent');
  if (hush) hushed();
  awake?.release();
  document.body.classList.remove('playing');
  s = null;
  editing = false;
  const known = local.get('surnom') ?? '';
  const p = me.get();
  key = 'home';
  app.innerHTML = `${ticker('★ Bienvenue sur le forum de ceux qui savent qui a liké ★ Pas de double post ★ Le code du salon se partage, les secrets aussi ★')}
  <div class="home">
    <div class="hero">${deco('feu', 'fire l')}<h1>Qui a liké ?</h1>${deco('feu', 'fire r')}
      <p class="lead">Une publication Instagram s'affiche. Devine qui, dans la bande, l'a likée.</p>
      <div class="parade" aria-hidden="true">${[6, 9, 0, 13, 17].map(i => face(i)).join('')}</div>${deco('terre', 'earth')}${deco('neon', 'neon')}${deco('ballon', 'balloon')}</div>
    <form id="f" class="table hearts">
      <div class="ident"><button type="button" class="myface" id="face" data-act="profile" aria-label="Changer mon avatar">${face(myLook())}<u>changer</u></button>
        <div><label for="name">Ton prénom ou surnom&nbsp;:</label><input id="name" maxlength="20" autocomplete="off" spellcheck="false" required></div></div>
      ${DEMO ? '<button class="btn fire-btn" id="go">Essayer la démo</button>' : `<div class="arrows">${deco('fleche', 'arrow')}${deco('fleche', 'arrow')}${deco('fleche', 'arrow')}</div><button class="btn fire-btn" id="go" value="create">Créer un salon</button>
      <div class="join"><label for="code">ou entre le code d'un pote :</label><input class="codefield" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(invited)}"><button class="btn" id="enter" value="enter">Entrer</button></div>`}
    </form>
    ${deco('etoiles', 'wide')}
    <ul class="links">
      <li>${deco('new', 'inline')}<button class="link" id="toprofile" data-act="profile">${p ? `Mon profil (${p.codes.length} likes et reposts)` : 'Première fois ? Crée ton profil ici !!'}</button></li>
      ${DEMO ? '' : `<li>${deco('ordi', 'inline')}<button class="link" form="f" id="bots" value="bots">Jouer avec des bots, pour tester</button></li>`}
    </ul>
    <p class="note">${DEMO ? 'Démo : tes adversaires et toutes les publications sont inventés.' : 'C\'est gratuit, sans connexion à Instagram et sans mot de passe.'}</p>
  </div>${footer()}`;
  calm();
  const f = document.getElementById('f');
  const code = document.getElementById('code');
  const buttons = [...f.elements].filter(b => b.type !== 'text');
  document.getElementById('name').value = known;
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const name = cleanName(document.getElementById('name').value);
    if (!validName(name)) return toast("Écris un prénom ou un surnom, 20 lettres au plus.");
    // Entrée au clavier : rejoindre si un code est écrit.
    const how = DEMO ? 'bots' : e.submitter?.id === 'enter' && !code.value ? 'create' : e.submitter?.value ?? 'create';
    const wanted = how === 'enter' ? code.value.trim() : '';
    if (how === 'enter' && !/^[a-z]{4}$/i.test(wanted)) return toast('Le code du salon fait 4 lettres.');
    const go = how === 'enter' ? document.getElementById('enter') : e.submitter ?? document.getElementById('go');
    const label = go.textContent;
    buttons.forEach(b => { b.disabled = true; });
    go.innerHTML = `${SPIN}Connexion…`;
    net = how === 'bots' ? bots : real;
    local.set('surnom', name);
    try { await net.join(name, { code: wanted, look: myLook(), bad: [...unreadable].slice(-150) }); } catch (err) {
      toast(err.message);
      buttons.forEach(b => { b.disabled = false; });
      go.textContent = label;
    }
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
  codes: () => doubt(me.get()?.codes ?? []).filter(c => !unreadable.has(bare(c))),
};
function myLook() {
  let look = local.get('avatar');
  if (!isLook(look)) local.set('avatar', look = randomLook());
  return look;
}
const picker = () => `<div class="picker" id="picker"><div class="chosen">${face(myLook())}<div><b>${AVATARS[myLook()]}</b><button class="link" id="dice" data-act="dice">Choisis pour moi !</button></div></div>
  <div class="faces" role="group" aria-label="Avatars">${AVATARS.map((name, i) => `<button data-look="${i}" id="look${i}" aria-label="${name}" aria-pressed="${String(i) === myLook()}">${face(i)}</button>`).join('')}</div></div>`;
function setLook(look) {
  local.set('avatar', look);
  const focus = document.activeElement?.id;
  document.getElementById('picker').outerHTML = picker();
  document.getElementById(focus)?.focus({ preventScroll: true });
}

// Posts qui ne se lisent pas ici : ce navigateur ne les propose plus jamais.
// Un seul échec ne suffit pas : c'était peut-être le réseau. L'ancienne liste, trop sévère, est oubliée.
local.set('illisibles', null);
const strikes = local.get('bloques') ?? {};
const unreadable = new Set(Object.keys(strikes).filter(c => strikes[c] > 1));
function forgetPost(code, n = 1) {
  strikes[code] = (strikes[code] ?? 0) + n;
  if (strikes[code] > 1) unreadable.add(code);
  goods.delete(code);
  local.set('bloques', strikes);
}
// Vidéos vues en train de jouer sur ce téléphone.
const goods = new Set(local.get('bons') ?? []);
function good(code) {
  goods.delete(code);
  goods.add(code);
  local.set('bons', [...goods].slice(-800));
  if (strikes[code]) { delete strikes[code]; unreadable.delete(code); local.set('bloques', strikes); }
  if (s) net.send('good', { codes: [code] }).catch(() => {});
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
  if (s) await give(all);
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
  const n = net === bots ? me.codes().length : pl(s.me).count;
  if (n) return `<div class="mine"><p>${deco('etoile', 'inline')}<b>Tes likes sont prêts :</b> ${n} posts ${net === bots ? 'trouvés dans ton fichier, mélangés' : 'tirés au hasard dans ton profil, renouvelés'} à chaque partie.</p></div>`;
  return `<div class="table mine paper"><h2>Il manque tes likes !!</h2>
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
  const head = `<div class="top"><b>${deco('webmaster', 'inline')}Mon profil</b><button class="link" id="home" data-act="home">Retour au jeu</button></div>`;
  const avatar = `<div class="table clouds"><h2 class="w3">Choisis ton gif</h2>${picker()}</div>`;
  if (p && !editing && SOLO) {
    app.innerHTML = `${head}${avatar}<div class="ready solo"><div><h1>C'est prêt !</h1><p class="lead">${esc(p.name)}, ${p.codes.length} likes et reposts trouvés dans ton fichier. Ils restent dans ce navigateur. Dans un salon, seuls 40 posts tirés au hasard sont partagés avec la partie, chiffrés.</p>
      <button class="btn fire-btn" id="play" data-act="home">Jouer</button>${toy()}
      <div class="row"><button class="link" id="edit" data-act="edit">Mettre à jour mes likes</button><button class="link" id="forget" data-act="forget">Effacer mes likes</button></div></div></div>${feed(p)}`;
    return watch();
  }
  if (p && !editing) {
    const link = DEMO ? 'Démo de Qui a liké ?' : `${location.origin}${location.pathname}#k=${p.key}`;
    const qr = qrcode(0, 'M');
    qr.addData(link);
    qr.make();
    profile.link = link;
    app.innerHTML = `${head}${avatar}<div class="ready ${PHONE ? 'phone' : ''}"><div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}</div>
      <div><h1>C'est prêt !</h1><p class="lead">${esc(p.name)}, ${p.codes.length} likes et reposts. ${PHONE ? 'Tu peux jouer. Le QR code sert seulement à retrouver ton profil sur un autre appareil.' : 'Scanne ce code avec ton téléphone pour y retrouver ton profil et jouer.'}</p>
      ${PHONE ? '<button class="btn fire-btn" id="play" data-act="home">Jouer</button>' : ''}
      ${DEMO ? '<p class="lead">Dans la démo, ce code est un exemple et rien n’est enregistré sur le site.</p>' : `<div class="row"><button class="btn" id="copyp" data-act="copyp">Copier mon lien</button></div>
      <p class="lead small">Ton profil est chiffré : le site ne peut pas le lire. Ce code et ce lien en sont la clé, garde-les pour toi.</p>`}
      <div class="row"><button class="link" id="edit" data-act="edit">Mettre à jour mes likes</button><button class="link" id="forget" data-act="forget">Supprimer mon profil</button></div></div></div>
      ${DEMO ? `<div class="card found"><h2>Tes posts trouvés</h2><p>La démo ne peut pas afficher Instagram dans la page. Touche un numéro pour ouvrir le post.</p>
      <div class="nums">${p.codes.map((c, i) => `<a href="https://www.instagram.com/p/${esc(bare(c))}/" target="_blank" rel="noopener noreferrer" aria-label="Post ${i + 1}">${i + 1}</a>`).join('')}</div></div>`
      : feed(p)}`;
    return watch();
  }
  const name = p?.name ?? local.get('surnom') ?? '';
  app.innerHTML = `${head}${avatar}<div class="setup"><h2 class="w2">${p ? 'Mets à jour tes likes' : 'Crée ton profil'}</h2><p>${p ? 'Demande un nouveau fichier et dépose-le ici : les nouveaux likes s’ajoutent aux anciens, donc une période courte suffit.' : 'Une seule fois, sur ton téléphone ou ton ordinateur. Tous tes likes et reposts arrivent d’un coup.'}</p>
    <ol class="steps">
      <li><label for="pname">Ton prénom ou surnom</label><div class="field"><input id="pname" maxlength="20" autocomplete="off" spellcheck="false" value="${esc(name)}"></div></li>
      <li><b>Demande ton fichier à Instagram</b><p><a class="ask-file" href="${EXPORT}" target="_blank" rel="noopener noreferrer">CLIQUE ICI pour ouvrir la page d'Instagram</a></p>
        <p>Touche « Créer un export », ton compte, puis « Exporter vers l'appareil ». Avant de lancer, change ces trois réglages :</p>
        <ul class="ticks"><li>Informations : seulement « J'aime », et les reposts s'ils apparaissent</li><li>Période : ${p ? 'depuis ta dernière mise à jour' : 'depuis le début'}</li><li>Format : JSON, car HTML est choisi d'office</li></ul>
        <p class="note">Instagram te prévient quand le fichier est prêt, souvent en quelques heures. Télécharge-le vite : il reste disponible 4 jours. Tu peux fermer cette page en attendant.</p></li>
      <li><b>Dépose le fichier reçu</b><p>Tel quel, sans le dézipper. S'il y en a plusieurs, choisis-les tous. ${SOLO ? 'Le jeu trie tout seul, et le fichier ne quitte pas ton téléphone.' : "Le jeu trie tout seul et chiffre la liste avant de l'enregistrer."}</p><div id="drop">${byFile}${PHONE ? '' : '<p class="note">ou glisse-le ici</p>'}</div></li>
    </ol></div>`;
  document.getElementById('pname').addEventListener('input', e => { const n = cleanName(e.target.value); if (validName(n)) local.set('surnom', n); });
}

function lobby() {
  const boss = s.host === s.me;
  const dis = boss ? '' : 'disabled';
  const seg = (k, vals, unit) => `<div class="seg">${vals.map(v => `<button id="${k}${v}" data-set="${k}" data-v="${v}" ${dis} aria-pressed="${s.settings[k] === v}">${v}${unit}</button>`).join('')}</div>`;
  return `${ticker('★ On attend les retardataires ★ Vérifie tes likes ★ Ne triche pas, on te voit ★')}<div class="top"><b>${deco('etoile', 'inline')}Qui a liké ?</b><button class="link" id="leave" data-act="leave">Quitter</button></div>
  <div class="lobby"><div>
    <div class="invite">${net === bots ? `<h2>${DEMO ? 'Salon de démo' : 'Partie avec des bots'}</h2><p>${DEMO ? 'Tout est inventé ici.' : 'Tes posts sont répartis au hasard entre toi et quatre bots.'}</p>`
      : `<p><b>Le code du salon c'est :</b></p><p class="code" aria-label="${s.code}">${[...s.code].map(c => `<span>${c}</span>`).join('')}</p><button class="btn" id="copy" data-act="copy">${deco('lettre', 'inline')}Inviter mes amis</button>${SOLO && boss ? '<p class="note or">Ton téléphone tient la partie : garde cette page ouverte à l’écran pendant tout le jeu.</p>' : ''}`}</div>
    ${DEMO ? '' : mine()}${toy()}
    <div class="table clouds"><h2 class="w3">Qui est là ?</h2><ul class="players">${s.players.map(p => `<li class="${p.online ? '' : 'off'}">${face(p.look, p.count ? '' : 'sad')}
      <p class="name">${esc(p.name)}</p><p class="note ${p.count ? '' : 'bad'}">${p.count ? `${p.count} like${p.count > 1 ? 's' : ''}` : 'sans likes'}</p></li>`).join('')}</ul></div>
  </div><div class="leopard"><div class="hole"><h2 class="w2">On joue à quoi ?</h2>${deco('lampes', 'wide')}
    <div class="modes">${Object.entries(MODES).map(([k, [t, d]]) => `<button class="mode" id="mode-${k}" data-set="mode" data-v="${k}" ${dis} aria-pressed="${s.settings.mode === k}"><b>${t}</b>${d}</button>`).join('')}</div>
    <div class="set"><b>Manches :</b>${seg('rounds', [5, 10, 15], '')}</div><div class="set"><b>Temps :</b>${seg('seconds', [15, 30, 60], ' s')}</div>
    ${boss ? `<button class="btn fire-btn" id="start" data-act="start" ${s.blocker ? 'disabled' : ''}>Lancer la partie</button>` : ''}
    ${boss ? `<p class="why">${esc(s.blocker ?? 'Quand tout le monde est là, appuie 1 fois.')}</p>` : waiting(s.blocker ?? `On attend que ${pl(s.host)?.name ?? 'le créateur'} lance la partie`)}</div></div></div>${footer()}`;
}

// Lecteur officiel d'Instagram. « sandbox » sans fenêtres ni navigation : aucun toucher ne peut ouvrir Instagram.
const embed = m => `<span class="ig" data-src="${esc(m.src)}" ${m.reel ? 'data-reel' : m.maybe ? 'data-maybe' : ''}></span>`;
// Une vidéo à vérifier : un reel, ou un post de format inconnu aussi haut qu'un reel.
const isVideo = ig => 'reel' in ig.dataset || ('maybe' in ig.dataset && ig.tall);
const codeOf = ig => ig.dataset.src.split('/').at(-2);

// Savoir si une vidéo joue vraiment, alors que la page n'a pas le droit de regarder dans le lecteur.
// Le lecteur est placé dans un cadre à nous qui déclare une pochette (Media Session). Le navigateur ne va chercher
// cette pochette que si un son démarre dans ce cadre : une vidéo « Regarder sur Instagram » ne la demande jamais.
let order = 0;
// « nest » : profondeur du cadre. Quand plusieurs vidéos jouent, le signal va toujours à la moins profonde : une vidéo lancée après
// une autre doit donc être moins profonde qu'elle pour être entendue.
function frame(box, nest = 1) {
  const f = document.createElement('iframe');
  f.allow = 'autoplay; encrypted-media';
  f.title = 'Publication Instagram';
  box.append(f);
  let w = f.contentWindow;
  for (let i = 0; i < nest; i++) {
    w.document.body.style.cssText = 'margin:0;overflow:hidden';
    const deeper = w.document.createElement('iframe');
    deeper.allow = f.allow;
    deeper.style.cssText = 'display:block;width:100%;height:100vh;border:0';
    w.document.body.append(deeper);
    w = deeper.contentWindow;
  }
  w.document.body.style.cssText = 'margin:0;overflow:hidden;background:#fff';
  box.win = w;
  box.nest = nest;
  box.seq = ++order;
}
// On relit nous-mêmes la liste des téléchargements : le navigateur oublie parfois de prévenir (PerformanceObserver),
// et des vidéos qui jouaient passaient alors pour bloquées. Selon le navigateur, la pochette est demandée par le cadre ou par la page.
const covers = new Map();
setInterval(() => {
  for (const w of new Set([window, ...[...covers.values()].map(b => b.win)])) {
    const list = w.performance.getEntriesByType('resource');
    if (!list.length) continue;
    w.performance.clearResourceTimings();
    for (const e of list) covers.get(e.name)?.heard?.(w.performance.timeOrigin + e.startTime);
  }
  for (const [src, b] of covers) if (!b.isConnected) covers.delete(src);
}, 80);
function listen(box, name) {
  const w = box.win;
  try {
    const src = new URL(`pochette.png?${name}-${box.seq}-${box.uses = (box.uses ?? 0) + 1}`, document.baseURI).href;
    covers.delete(box.cover);
    covers.set(box.cover = src, box);
    w.navigator.mediaSession.metadata = new w.MediaMetadata({ title: 'Qui a liké ?', artwork: [{ src, sizes: '256x256', type: 'image/png' }] });
  } catch { /* navigateur sans Media Session : on ne saura pas */ }
}
// Deux cadres sans vidéo : le premier a le signal quand rien ne joue, le second quand seul notre silence joue (voir « silence »).
const [, idle] = ['vide', 'repos'].map(name => {
  const el = document.createElement('div');
  el.className = 'idle';
  document.body.append(el);
  frame(el, 0);
  listen(el, name);
  return el;
});
// Une vidéo finie affiche « Revoir sur Instagram ». Quand elle s'arrête, le signal repasse au lecteur suivant ou au cadre vide :
// on remet alors le lecteur à neuf, prêt à être relancé dans le jeu.
idle.heard = at => {
  if (hush && at > hush.since) { steady = true; local.set('signal', 1); } // ce navigateur donne bien le signal : on peut juger dès la première vidéo
  app.querySelectorAll('.ig').forEach(ig => finished(ig, at));
};
// Seule, une vidéo finie resterait « en pause » pour le navigateur, qui n'enverrait rien. Avec un deuxième son en cours, il l'oublie
// et le signal repasse au cadre vide. Ce deuxième son est un silence en boucle, dans un cadre d'une autre origine et plus profond :
// il ne prend jamais le signal à une vidéo.
let hush = null;
let steady = false; // le signal du silence a été reçu : une vidéo qui n'en donne pas est donc bien bloquée
function silence() {
  if (hush) return hush.contentWindow?.postMessage('joue', '*');
  let deep = idle.win.document;
  for (let i = 0; i < 9; i++) {
    const f = deep.createElement('iframe');
    f.allow = 'autoplay';
    deep.body.append(f);
    deep = f.contentDocument;
  }
  hush = deep.createElement('iframe');
  hush.allow = 'autoplay';
  hush.since = Date.now();
  hush.setAttribute('sandbox', 'allow-scripts');
  hush.srcdoc = `<script>
    const n = 80000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer);
    const t = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
    t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); t(36, 'data'); v.setUint32(40, n, true);
    const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
    a.loop = true;
    const go = () => a.play().catch(() => {});
    onmessage = go; go();
  <\/script>`;
  deep.body.append(hush);
}
const hushed = () => { hush = null; steady = false; idle.win.document.body.replaceChildren(); };
function finished(ig, at) {
  if (!ig.on || at < ig.on + 300) return;
  ig.on = 0;
  ig.early = true;
  ig.closest('.post').classList.add('over');
  delete ig.sound;
  delete ig.dataset.ok;
  ig.player.src = ig.player.src;
}

// ---- Prendre de l'avance : chaque appui du jeu (une réponse, « Lancer la partie »…) sert aussi à essayer une vidéo d'une manche à venir.
// Instagram ne dit qu'une vidéo est bloquée qu'une fois lancée, et seul un vrai toucher peut la lancer. On pose donc un lecteur
// invisible sur le bouton : il reçoit le toucher, le jeu fait l'action du bouton, et le lecteur est retiré dès que le son démarre.
// Ces cadres sont les moins profonds : un essai est entendu même pendant qu'une vidéo joue (voir « frame »).
const bench = document.createElement('div');
bench.id = 'banc';
document.body.append(bench);
const probes = DEMO ? [] : Array.from({ length: 4 }, () => {
  bench.insertAdjacentHTML('beforeend', '<div class="m"><span class="ig"></span></div>');
  const ig = bench.lastElementChild.firstElementChild;
  ig.probe = true;
  frame(ig, 0);
  return ig;
});
let given = []; // mes posts donnés au salon
const unsure = c => !goods.has(bare(c)) && !strikes[bare(c)];
function toTry() {
  if ((!local.get('signal') && (local.get('muets') ?? 0) > 5) || key === 'home') return [];
  if (!s) return key === 'profile' ? me.codes().filter(unsure).slice(0, 12).map(postOf) : [];
  if (s.phase === 'lobby') return given.filter(unsure).slice(0, 12).map(postOf);
  // Chaque téléphone commence par une vidéo différente.
  const all = (s.probe ?? []).filter(p => unsure(p.code));
  const at = s.players.findIndex(p => p.id === s.me);
  return [...all.filter((_, i) => i % s.players.length === at), ...all.filter((_, i) => i % s.players.length !== at)];
}
function empty(ig) {
  clearTimeout(ig.lost);
  clearTimeout(ig.soon);
  ig.player?.remove();
  ig.free?.();
  const at = queue.indexOf(ig);
  if (at >= 0) queue.splice(at, 1);
  ig.removeAttribute('data-src');
  ig.removeAttribute('data-reel');
  ig.removeAttribute('data-maybe');
  ig.removeAttribute('data-ok');
  Object.assign(ig, { player: null, free: null, told: null, fired: 0, pre: undefined, early: false, rest: Date.now() + 700, sound: undefined, on: 0, aim: null, tall: false });
  ig.parentElement.classList.remove('armed');
  try { ig.win.navigator.mediaSession.metadata = null; } catch { /* non géré */ }
}
function train() {
  const list = toTry();
  const codes = new Set(list.map(p => p.code));
  for (const ig of probes) {
    if (!ig.dataset.src || ig.fired) continue;
    if (!codes.has(codeOf(ig))) empty(ig);
    // Une photo : rien à vérifier.
    else if ('ok' in ig.dataset && !isVideo(ig)) { const c = codeOf(ig); empty(ig); good(c); }
  }
  const busy = new Set(probes.filter(ig => ig.dataset.src).map(codeOf));
  const next = list.filter(p => !busy.has(p.code));
  for (const ig of probes) {
    if (ig.dataset.src || ig.hold || Date.now() < ig.rest || !next.length) continue;
    const { media } = next.shift();
    ig.dataset.src = media.src;
    ig.toggleAttribute('data-reel', !!media.reel);
    ig.toggleAttribute('data-maybe', !!media.maybe);
    mount(ig.parentElement);
  }
  // Un seul bouton peut recevoir plusieurs appuis de suite : le lecteur suivant prend la place dès que le premier est parti.
  const free = [...app.querySelectorAll(s?.phase === 'question' ? '.opt:not(:disabled), .play:not(.next) .pick:not(:disabled)' : '#toy, #more, #start:not(:disabled)')].filter(b => b.offsetWidth);
  for (const ig of probes) {
    if (ig.hold) continue;
    ig.aim = !ig.fired && 'ok' in ig.dataset ? free.shift() ?? null : null;
    ig.parentElement.classList.toggle('armed', !!ig.aim);
    if (ig.aim) cover(ig, ig.parentElement);
  }
}
setInterval(train, 300);
async function tried(ig) {
  const button = ig.aim;
  const code = codeOf(ig);
  if (!steady) silence();
  const sure = steady;
  ig.hold = true; // le lecteur ne bouge pas tant que le doigt est posé
  const heard = new Promise(r => { ig.told = () => r(true); });
  if (button.isConnected && !button.disabled) button.click();
  const wait = sure ? Math.min(9000, Math.max(4000, (local.get('delai') ?? 1500) * 4)) : 2500;
  const ok = await Promise.race([heard, new Promise(r => setTimeout(r, wait, false))]);
  if (ig.dataset.src && codeOf(ig) === code && ig.fired) {
    if (ok) good(code);
    else if (!sure || !steady) local.set('muets', (local.get('muets') ?? 0) + 1);
    else if (navigator.onLine && document.visibilityState === 'visible') {
      forgetPost(code);
      if (s) net.send('bad', { code }).catch(() => {});
    }
    empty(ig);
    count();
  }
  train();
}
// Au salon et dans le profil : un gif à tapoter en attendant.
const toy = () => (DEMO || !me.codes().length ? '' : `<button class="toy" id="toy" data-act="toy">${face(myLook())}<b>Tapote ton gif !</b><span id="tally">${tally()}</span></button>`);
const tally = () => { const n = (s ? given : me.codes()).filter(c => goods.has(bare(c))).length; return n ? `${n} vidéo${n > 1 ? 's' : ''} prête${n > 1 ? 's' : ''} pour le jeu` : 'Chaque appui prépare une vidéo pour le jeu'; };
const count = () => { const el = document.getElementById('tally'); if (el) el.textContent = tally(); };
function jump() {
  const img = document.querySelector('#toy .face');
  img?.animate([{ transform: 'none' }, { transform: `translateY(-26px) rotate(${Math.random() < 0.5 ? -25 : 25}deg) scale(1.25)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
}

// Deux chargements à la fois au plus, pour ménager le téléphone.
const queue = [];
let loading = 0;
function mount(m) {
  const ig = m.querySelector('.ig');
  if (!ig.seq) frame(ig, 4 - (ig.closest('.play.grid [data-i]')?.dataset.i ?? 3));
  listen(ig, codeOf(ig));
  const f = ig.firstElementChild;
  ig.heard = at => {
    app.querySelectorAll('.ig').forEach(x => { if (x.nest < ig.nest) finished(x, at); });
    ig.on = Date.now();
    ig.closest('.post')?.classList.remove('over');
    if (ig.closest('.feed')) good(codeOf(ig)); // lancée à la main depuis le profil
    if (ig.early) return;
    if (!ig.fired) { ig.pre = performance.now(); return; } // le son peut partir avant que l'appui soit remarqué
    ig.sound ??= performance.now() - ig.fired;
    // Appris même si la réponse arrive tard : une connexion lente ne doit pas empêcher la vérification des suivantes.
    local.set('signal', 1);
    local.set('delai', Math.max(ig.sound, (local.get('delai') ?? 0) * 0.8));
    ig.told?.();
  };
  if (!ig.wired) ig.win.addEventListener('message', e => {
    if (e.origin !== 'https://www.instagram.com' || typeof e.data !== 'string') return;
    let d;
    try { d = JSON.parse(e.data); } catch { return; }
    // Le lecteur annonce qu'il se charge, puis sa hauteur. Un post supprimé ou privé n'annonce jamais sa hauteur.
    if (d.type === 'LOADING') ig.lost = setTimeout(() => { ig.free?.(); lost(ig); }, 2000);
    if (d.type !== 'MEASURE' || !(d.details?.height > 0)) return;
    clearTimeout(ig.lost);
    ig.free?.();
    f.style.height = ig.player.style.height = `${d.details.height}px`;
    ig.tall = d.details.height > 590;
    place(m);
    // Le lecteur ignore les appuis pendant un court instant (plus long pour un carrousel) après s'être annoncé.
    clearTimeout(ig.soon);
    const slow = Math.min(1500, Math.max(500, (performance.now() - ig.asked) * 0.4)); // un téléphone lent a besoin de plus
    const ready = () => { ig.dataset.ok = ''; place(m); aim(); };
    if ('ok' in ig.dataset) ready(); else ig.soon = setTimeout(ready, 'reel' in ig.dataset ? slow : slow + 500);
  });
  ig.wired = true;
  queue.push(ig);
  pump();
}
function pump() {
  while (loading < 2 && queue.length) {
    // Les manches passent avant les essais.
    const ig = queue.splice(Math.max(0, queue.findIndex(x => !x.probe)), 1)[0];
    if (!ig.isConnected) continue;
    loading++;
    const { document: d } = ig.win;
    const p = ig.player = d.createElement('iframe');
    p.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    p.allow = 'autoplay; encrypted-media';
    p.style.cssText = 'display:block;width:326px;height:616px;border:0';
    p.src = `${ig.dataset.src.replace('/p/', 'reel' in ig.dataset ? '/reel/' : '/p/')}embed/`;
    let once = false;
    ig.free = () => { if (once) return; once = true; loading--; pump(); };
    setTimeout(ig.free, 6000);
    ig.asked = performance.now();
    d.body.append(p);
  }
}

// Réponse après l'appui : true (la vidéo joue), false (bloquée), null (impossible à dire).
async function plays(ig) {
  if (!isVideo(ig) || ig.early) return null;
  // Une vidéo déjà lancée dans un cadre moins profond garderait le signal pour elle.
  // (Celles de la manche d'avant sont retirées au moment de l'appui.)
  if ([...ig.closest('.play').querySelectorAll('.ig')].some(x => x !== ig && x.sound !== undefined && x.nest < ig.nest)) return null;
  const sure = local.get('signal'); // déjà vu fonctionner sur cet appareil
  const mute = local.get('muets') ?? 0; // vidéos lancées sans jamais recevoir de signal : cet appareil n'en donne pas
  if (!sure && mute > 5) return null;
  const limit = sure ? Math.min(8000, Math.max(2000, (local.get('delai') ?? 1000) * 4)) : 1500;
  if (ig.sound === undefined) await Promise.race([new Promise(r => { ig.told = r; }), new Promise(r => setTimeout(r, limit))]);
  if (ig.sound !== undefined) return true;
  if (!sure && 'reel' in ig.dataset) local.set('muets', mute + 1);
  return sure && steady && navigator.onLine && document.visibilityState === 'visible' ? false : null;
}

function lost(ig) {
  if (!ig.isConnected) return;
  const code = codeOf(ig);
  forgetPost(code, 2);
  if (ig.probe) { empty(ig); if (s) net.send('bad', { code }).catch(() => {}); return; }
  if (ig.closest('.feed')) return ig.closest('.post').remove();
  if (s?.next?.posts.some(p => p.code === code)) net.send('bad', { code }).catch(() => {});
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
  // Seul le milieu de la vidéo passe sous le bouton : sur un carrousel, les bords portent les flèches.
  const k = Math.max(b.width / 180, b.height / (mh - 20));
  const x = b.left - r.left + b.width / 2 - (large / 2) * k;
  const y = b.top - r.top + b.height / 2 - (haut + mh / 2) * k;
  const top = haut + mh / 2 - b.height / 2 / k;
  const side = large / 2 - b.width / 2 / k;
  ig.style.transform = `translate(${x}px,${y}px) scale(${k})`;
  ig.style.clipPath = `inset(${top}px ${side}px ${total - top - b.height / k}px ${side}px)`;
}
const nextPlayers = () => [...app.querySelectorAll('.play[data-next] .post:not(.spare) .ig')].sort((a, b) => a.closest('[data-i]').dataset.i - b.closest('[data-i]').dataset.i);
const toFire = () => { const all = nextPlayers(); return s?.next?.grid ? all : all.slice(0, 1); };
function aim() {
  const targets = new Map();
  const go = document.getElementById('ready');
  const all = nextPlayers();
  // Tous les posts de la manche doivent avoir répondu, pour écarter à temps ceux qui n'existent plus.
  const loaded = all.every(ig => ig.fired || 'ok' in ig.dataset);
  const wait = !loaded && Date.now() < patience;
  // Du cadre le plus profond au moins profond, sinon le signal des suivantes serait perdu (voir « frame »).
  const first = toFire().filter(ig => !ig.fired).sort((a, b) => b.nest - a.nest)[0];
  // Une vidéo après l'autre : la suivante n'est proposée que lorsqu'on sait si la précédente joue.
  const busy = toFire().some(ig => ig.fired && !ig.judged);
  if (go && first && 'ok' in first.dataset && !wait && !busy) targets.set(first, go);
  if (s?.phase === 'question' && s.q.type === 'mystere') {
    app.querySelectorAll('.play:not(.next) .post').forEach((p, i) => {
      const ig = p.querySelector('.ig[data-ok]');
      if (ig && i !== clue && s.q.posts[i]) targets.set(ig, document.getElementById(`clue${i}`));
    });
  }
  app.querySelectorAll('.play .post:not(.spare) .ig').forEach(ig => {
    ig.aim = targets.get(ig) ?? null;
    ig.closest('.post').classList.toggle('armed', !!ig.aim);
    place(ig.closest('.m'));
  });
  if (go) {
    go.disabled = wait || (busy && !!first);
    // Le bouton dit toujours où on en est : ça charge, on vérifie, ou c'est à toi d'appuyer.
    const state = wait ? 'load' : busy && first ? 'check' : 'go';
    if (go.dataset.state !== state) {
      go.dataset.state = state;
      const [big, small] = { load: ['Ça charge…', 'Attends, pas besoin d’appuyer'], check: ['Vérification…', 'On regarde si la vidéo se lit'], go: [go.dataset.label, go.dataset.note] }[state];
      go.querySelector('span').textContent = big;
      go.querySelector('small').textContent = small;
    }
  }
}
let swapped = 0; // manche dont une vidéo bloquée vient d'être remplacée
let patience = 0; // passé ce moment, on peut continuer même si Instagram ne répond pas
// Le toucher part dans le lecteur ; la page le devine parce que le lecteur prend le focus.
let caught = null;
setInterval(() => {
  const ig = document.activeElement?.tagName === 'IFRAME' && document.activeElement.parentElement;
  if (!ig || !ig.aim || caught === ig) return;
  const probe = ig.probe;
  caught = ig;
  ig.fired = performance.now();
  if (ig.fired - ig.pre < 500) setTimeout(() => ig.heard(Date.now()));
  if (probe) tried(ig); else ig.aim.classList.add('pressed');
  // On laisse l'appui se terminer dans le lecteur avant de le déplacer.
  setTimeout(() => {
    caught = null;
    try { ig.win.document.activeElement?.blur(); } catch { /* cadre retiré */ }
    document.activeElement?.blur();
    if (probe) { ig.hold = false; return train(); }
    if (!ig.isConnected || !s) return;
    if (ig.closest('[data-next]')) fired(ig);
    else {
      showClue([...app.querySelectorAll('.play:not(.next) .post')].indexOf(ig.closest('.post')));
      check(ig);
    }
  }, PHONE ? 160 : 400);
}, 40);

// La vidéo vient d'être lancée : on la cache tant qu'on n'a pas vu qu'elle joue.
function fired(ig) {
  ig.fired ??= performance.now();
  ig.checked = check(ig);
  try { navigator.vibrate?.(18); } catch { /* sans vibreur */ }
  goNext();
}
async function check(ig) {
  const post = ig.closest('.post');
  // Déjà vue en train de jouer sur un des téléphones : rien à vérifier, on la montre tout de suite.
  if (ig.sure || goods.has(codeOf(ig))) { ig.judged = true; aim(); return true; }
  if (local.get('signal') && isVideo(ig) && !ig.early) post.classList.add('veil');
  let ok = await plays(ig);
  // Un autre joueur l'a vue jouer : c'est le réseau d'ici qui est lent, pas la vidéo qui est bloquée.
  if (ok === false && s?.next?.seen && ig.closest('[data-next]')) ok = null;
  ig.proof = ok === true;
  post.classList.remove('veil');
  if (ig.proof) good(codeOf(ig));
  if (ok !== false || !ig.isConnected) { ig.judged = true; aim(); return true; }
  const code = codeOf(ig);
  forgetPost(code);
  if (ig.closest('[data-next]')) swapped = s?.next?.n;
  net.send('bad', { code }).catch(() => {});
  return false;
}

// Appui sur le bouton : une vidéo de plus est lancée. Quand toutes le sont et jouent, on se dit prêt.
async function goNext(skip) {
  if (!s.next) return net.send('ready', {}).catch(err => toast(err.message));
  const { n } = s.next;
  const all = toFire();
  if (skip) { const ig = all.find(x => !x.fired); if (ig) { ig.fired = performance.now(); ig.judged = true; ig.checked = Promise.resolve(true); } } // bouton touché sans lecteur dessous
  drawGame();
  if (all.some(ig => !ig.fired)) return;
  const good = await Promise.all(all.map(ig => ig.checked));
  if (good.includes(false) || s?.next?.n !== n || s.ready || toFire().some(ig => !ig.fired)) return;
  s = { ...s, ready: true, late: s.late?.filter(id => id !== s.me) };
  drawGame();
  net.send('ready', { n, seen: all.length > 0 && all.every(ig => ig.proof) }).catch(err => toast(err.message));
}

const feed = p => `${watchdog()}<h2 class="feedtitle">Tes posts, comme dans le jeu</h2><div class="feed">${p.codes.filter(c => !unreadable.has(bare(c))).map(c => `<figure class="post embed" data-code="${esc(c)}"><span class="m"></span></figure>`).join('')}</div>`;
const watchdog = () => {
  const n = unreadable.size;
  const state = local.get('signal') ? 'active' : (local.get('muets') ?? 0) > 5 ? 'impossible avec ce navigateur, utilise « Changer »' : 'elle démarre à la première vidéo lue';
  return `<p class="note check">Vérification des vidéos bloquées : ${state}. ${n} post${n > 1 ? 's' : ''} écarté${n > 1 ? 's' : ''}.</p>`;
};
const watch = () => app.querySelectorAll('.feed .post').forEach(f => near.observe(f));
// Dans la liste du profil, un post n'est chargé que lorsqu'il approche de l'écran.
const near = new IntersectionObserver(list => {
  for (const { isIntersecting, target } of list) {
    if (!isIntersecting) continue;
    near.unobserve(target);
    if (!target.isConnected) continue;
    const m = target.firstElementChild;
    m.innerHTML = embed(postOf(target.dataset.code).media);
    mount(m);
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

// Une case de L'intrus. Son cadre de rechange est créé avant les quatre lecteurs : si la vidéo est bloquée,
// la remplaçante y est prête tout de suite, à la même profondeur, donc vérifiable elle aussi.
function cell(w, i) {
  const box = document.createElement('div');
  box.className = 'cell';
  box.dataset.i = i;
  box.innerHTML = `<figure class="post embed spare"><span class="m"><span class="ig"></span></span></figure><button class="pick" id="p${w.n}o${i}" data-vote="${i}" disabled></button>`;
  return box;
}

function drawGame() {
  if (!app.querySelector('.game')) {
    html.clear();
    app.innerHTML = `<div class="game"><div class="plays"></div><div class="hud"></div><div class="rail"></div><div class="ask"></div><div class="extra"></div><div class="stage" aria-hidden="true">${deco('tele', 'tv')}${deco('etoile3d', 's1')}${deco('neon', 's2')}${deco('etoile', 's3')}${deco('argent', 's4')}${deco('ballon', 's5')}${face(0, 'deco s6')}</div></div>`;
    fit.disconnect();
    fit.observe(app.querySelector('.ask'));
    fit.observe(app.querySelector('.game'));
  }
  const { q, next } = s;
  const game = app.querySelector('.game');
  const plays = game.firstElementChild;
  // Mes vidéos de la manche suivante sont lancées, en tout ou partie : elles prennent l'écran.
  const mineNow = next && plays.querySelector(`[data-n="${next.n}"]`);
  const begun = !!mineNow && [...mineNow.querySelectorAll('.ig')].some(ig => ig.fired);
  const live = !!next && (s.ready || begun);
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
      if (w.grid) for (let i = w.posts.length - 1; i >= 0; i--) {
        el.prepend(cell(w, i));
        if (w.posts[i].media.kind === 'embed') frame(el.firstElementChild.querySelector('.ig'), 4 - i);
        else el.querySelector('.spare').remove();
      }
    }
    const waiting = w === next && !live;
    const was = el.classList.contains('next');
    el.className = `play ${w.grid ? 'grid' : 'one'} ${waiting ? 'next' : ''}`;
    if (!waiting && (was || !el.children.length)) clue = 0;
    el.toggleAttribute('data-next', w === next);
    for (let i = w.posts.length - 1; i >= 0; i--) {
      const p = w.posts[i];
      let box = el.querySelector(`[data-i="${i}"]`);
      if (box?.dataset.code !== p.code) {
        if (!w.grid) {
          box?.remove();
          box = document.createElement('div');
          box.className = 'solo';
          box.dataset.i = i;
          box.innerHTML = figure(p, i > 0);
          el.insertBefore(box, [...el.children].find(x => Number(x.dataset.i) > i) ?? null);
        } else if (box.dataset.code && box.querySelector('.spare') && p.media.kind === 'embed') {
          box.querySelector('.post:not(.spare)').remove();
          const post = box.querySelector('.spare');
          post.classList.remove('spare');
          const ig = post.querySelector('.ig');
          ig.dataset.src = p.media.src;
          ig.toggleAttribute('data-reel', !!p.media.reel);
          ig.toggleAttribute('data-maybe', !!p.media.maybe);
        } else {
          box.querySelector('.post:not(.spare)')?.remove();
          box.insertAdjacentHTML('afterbegin', figure(p));
        }
        box.dataset.code = p.code;
        if (w === next) { patience = Date.now() + 8000; setTimeout(aim, 8100); }
        const m = box.querySelector('.post.embed:not(.spare) .m');
        if (m) { mount(m); watchSize(m); }
      }
      const ig = box.querySelector('.post:not(.spare) .ig');
      if (ig) ig.sure = !!w.sure?.[i];
      if (w.grid) box.classList.toggle('dark', w === next && !!ig && !ig.fired && !s.ready);
    }
  }
  const shown = s.phase === 'reveal' && !live;
  const quiz = q && !live;
  game.className = `game ${quiz ? q.type : live && next.grid ? 'intrus' : ''} ${shown ? 'shown' : ''} ${quiz || live ? '' : 'idle-stage'}`;
  if (quiz) question(q, shown); else pause(live, begun);
  const time = s.phase === 'question' ? q : s.wait;
  fill('.hud', `${time ? `<div class="time"><i data-t="${s.phase}${q?.n ?? next?.n}" style="transform:scaleX(${(time.left / time.ms).toFixed(1)});animation-duration:${Math.ceil(time.left / 1000)}s"></i></div>` : ''}
      <div class="top"><b>${Math.min(s.settings.rounds, s.round + (quiz ? 0 : 1))} / ${s.settings.rounds}</b>${shown && q.type !== 'intrus' && q.posts[clue]?.url ? `<a class="src" href="${esc(q.posts[clue].url)}" target="_blank" rel="noopener noreferrer">voir le post d’origine</a>` : ''}<button class="link" id="leave" data-act="leave">Quitter</button></div>`);
  aim();
}

// Entre deux manches : la vidéo suivante est déjà chargée, elle démarre avec l'appui sur le bouton.
const SPIN = '<i class="spin" aria-hidden="true"></i>';
const waiting = text => `<p class="wait" role="status">${SPIN}<span>${esc(text)}</span></p>`;
const waitFor = ids => { const names = ids.map(id => pl(id)?.name).filter(Boolean); return names.length > 3 ? `On attend ${names.length} joueurs` : `On attend ${list(names)}`; };
const readyBtn = label => {
  const videos = s.next?.grid ? toFire().length : 0;
  const lit = toFire().filter(ig => ig.fired).length;
  const text = videos && (lit || label === 'Lancer') ? `Lancer la vidéo ${lit + 1}/${videos}` : label === 'Lancer' && s.next?.posts[0].media.kind === 'embed' ? 'Lancer la vidéo' : label;
  const note = !s.next ? 'Appuie 1 fois' : swapped === s.next.n ? 'Encore un appui pour celle-ci' : videos ? (videos - lit > 1 ? `Encore ${videos - lit} appuis, un par vidéo` : 'Dernier appui') : 'Appuie 1 fois, le post s’ouvre';
  const first = videos && !lit && swapped !== s.next.n ? `Appuie ${videos} fois, un appui par vidéo` : note;
  return `<button class="btn sun go" id="ready" data-act="ready" data-label="${text}" data-note="${first}"><i class="mark" aria-hidden="true"></i><span></span><small></small>${videos ? `<span class="pips" aria-hidden="true">${Array.from({ length: videos }, (_, i) => `<i class="${i < lit ? 'on' : ''}"></i>`).join('')}</span>` : ''}</button>`;
};
function pause(live, begun) {
  fill('.rail', '');
  const left = toFire().some(ig => !ig.fired);
  if (live && begun && !s.ready && left) return fill('.ask', readyBtn('Lancer'));
  if (live && !s.ready) {
    fill('.ask', waiting('On vérifie que la vidéo se lit'));
    // Si ça dure, chaque appui de plus essaie une autre vidéo en même temps.
    clearTimeout(pause.t);
    pause.t = setTimeout(() => { if (app.querySelector('.veil') && probes.some(ig => ig.dataset.src)) fill('.extra', '<button class="btn sun go" id="more" data-act="toy" data-state="go"><i class="mark"></i><span>Tape vite plein de fois !</span><small>Chaque appui essaie une autre vidéo</small></button>'); }, 900);
    return;
  }
  clearTimeout(pause.t);
  fill('.extra', '');
  if (live) return fill('.ask', `<h2>C’est bon pour toi !</h2>${waiting(s.late?.length ? waitFor(s.late) : 'Ça commence')}`);
  fill('.ask', `<h2>${swapped === s.next?.n ? 'Allez, une autre !' : 'Prêt ?'}</h2>${readyBtn('Lancer')}`);
}

function question(q, shown) {
  clearTimeout(pause.t);
  fill('.extra', '');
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
  const voters = c => (by(c).length ? `<span class="by" title="Choisi par ${esc(list(by(c).map(nm)))}">${by(c).map(id => face(pl(id).look)).join('')}</span>` : '');
  let opts = '';
  if (q.type === 'vf') opts = `<div class="opts two">${q.choices.map(c => `<button class="opt vf ${cls(c)}" id="o${c}" data-vote="${c}" ${lock ? 'disabled' : ''}>${c === 'vrai' ? 'Vrai' : 'Faux'}${voters(c)}</button>`).join('')}</div>`;
  else if (q.type !== 'intrus') opts = `<div class="opts">${q.choices.map((c, i) => `<button class="opt ${cls(c)}" id="o${i}" data-vote="${esc(c)}" ${lock ? 'disabled' : ''}>${face(pl(c).look)}<span class="name">${esc(pl(c).name)}</span>${voters(c)}</button>`).join('')}</div>`;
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
  fill('.rail', DEMO || shown ? '' : `${s.host === s.me ? `<button id="replace" data-act="replace">${icon('other')}<span>Changer</span></button>` : ''}${q.type === 'intrus' ? '' : `<button id="again" data-act="again">${icon('again')}<span>Revoir</span></button><button id="zoom" data-act="zoom">${icon('zoom')}<span>Agrandir</span></button>`}`);
  fill('.ask', `${tabs}${credit}<h2>${esc(title)}</h2>${opts}
      ${shown ? `<div class="gains">${gains}</div><div class="score">${ranked().map(p => `<span class="${p.online ? '' : 'off'}">${face(p.look)}${p.score}</span>`).join('')}</div><div class="after">${last ? (s.host === s.me ? readyBtn('Voir le podium') : waiting(`${pl(s.host)?.name ?? 'Le créateur'} affiche le podium`)) : readyBtn('Manche suivante')}</div>` : '<p class="status" id="status" role="status"></p>'}`);
  patch();
}

const ranked = () => [...s.players].sort((a, b) => b.score - a.score);

function end() {
  const r = ranked();
  const top = r.filter(p => p.score === r[0].score);
  const place = p => r.findIndex(x => x.score === p.score) + 1;
  const step = (p, h, first) => (p ? `<li>${first ? deco('feu', 'winner') : ''}${face(p.look)}<p class="name">${esc(p.name)}</p><div class="step" style="height:${h}px"><p class="big">${place(p)}</p><b>${p.score} pts</b></div></li>` : '<li></li>');
  return `${ticker('★ Félicitations ★ Le perdant offre les pizzas ★ Une revanche ? ★')}<div class="end">${deco('etoiles', 'wide')}<h2 class="w1">${top.length > 1 ? 'Égalité !' : top[0].id === s.me ? 'Tu gagnes !' : `${esc(top[0].name)} gagne !`}</h2>
    <ul class="podium">${step(r[1], 110)}${step(r[0], 160, true)}${step(r[2], 86)}</ul>
    <div class="rest">${r.length > 3 ? `<ol>${r.slice(3).map(p => `<li><span>${place(p)}. ${esc(p.name)}</span><span>${p.score} pts</span></li>`).join('')}</ol>` : '<b>Quelle bande !</b>'}</div>
    <div class="row" style="justify-content:center">${s.host === s.me ? '<button class="btn fire-btn" id="lobby" data-act="lobby">Rejouer</button>' : `<p><b>${esc(pl(s.host)?.name ?? '')} peut relancer une partie.</b></p>`}<button class="link" id="leave" data-act="leave">Quitter</button></div></div>`;
}

function patch() {
  const { q } = s;
  const st = document.getElementById('status');
  if (!st || !q) return;
  const done = q.vote !== null;
  const rest = q.voters - q.voted;
  st.classList.toggle('sent', done);
  st.innerHTML = done ? `${SPIN}<span>Réponse envoyée. ${rest > 0 ? `On attend ${rest} joueur${rest > 1 ? 's' : ''}` : 'Résultat…'}</span>`
    : `<span>${q.type === 'intrus' ? 'Touche « C’est lui » sous un post' : 'Touche ta réponse, 1 seule fois'}</span><b>${q.voted}/${q.voters}</b>`;
  app.querySelectorAll('[data-vote]').forEach(b => {
    if (q.vote === null) return;
    b.disabled = true;
    b.classList.toggle('mine', b.dataset.vote === q.vote);
  });
}

// Changer d'indice : l'ancien est rechargé, sinon son son continuerait.
function showClue(i) {
  const posts = [...app.querySelectorAll('.play:not(.next) .post')];
  if (i === clue || !posts[i] || !s.q?.posts[i]) return;
  reload(posts[clue].querySelector('.ig'));
  clue = i;
  posts.forEach((p, n) => p.classList.toggle('off', n !== i));
  drawGame();
}

function reload(ig) {
  if (!ig) return;
  ig.early = true; // la pochette n'est demandée qu'une fois : plus rien à en apprendre
  delete ig.dataset.ok;
  delete ig.sound;
  ig.on = 0;
  if (isVideo(ig)) ig.closest('.post').classList.add('over');
  delete ig.fired;
  if (ig.player) ig.player.src = ig.player.src;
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
  stayAwake();
  silence();
  if (inGame) {
    key = 'game';
    drawGame();
  } else if (JSON.stringify(s) !== key) {
    const focus = document.activeElement?.id;
    key = JSON.stringify(s);
    app.innerHTML = s.phase === 'lobby' ? lobby() : end();
    calm();
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
    if (first) scrollTo(0, 0);
  }
  // Nouveau tirage à chaque arrivée dans le salon.
  const codes = arrived && !DEMO ? me.codes() : [];
  if (codes.length) give(codes).catch(() => {});
  train();
}

// Les vidéos déjà vérifiées d'abord, le reste au hasard.
async function give(codes) {
  given = net === bots ? codes : merge([...sample(codes.filter(c => goods.has(bare(c)))).slice(0, 20), ...sample(codes)]).slice(0, MAX_CODES);
  await net.send('likes', { codes: given });
  const known = given.map(bare).filter(c => goods.has(c));
  if (known.length) await net.send('good', { codes: known });
  count();
}

const copy = (text, ok) => navigator.clipboard.writeText(text).then(() => toast(ok), () => toast(text));

app.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const { act, set, v, vote } = b.dataset;
  if (b.dataset.clue) return showClue(Number(b.dataset.clue));
  if (act === 'zoom') return zoom();
  if (act === 'again') return reload(current());
  if (act === 'ready') return goNext(true);
  if (act === 'toy') return jump();
  if (act === 'dice') return setLook(randomLook());
  if (b.dataset.look) return setLook(b.dataset.look);
  if (act === 'calm') { local.set('calme', !local.get('calme')); return calm(); }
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
      const url = `${location.origin}${location.pathname}?s=${s.code}`;
      if (PHONE && navigator.share) await navigator.share({ text: `Qui a liké ? Rejoins mon salon, code ${s.code}`, url }).catch(() => {});
      else await copy(url, 'Lien copié, envoie-le à tes amis.');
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

const bots = demo({ onState, codes: DEMO ? undefined : () => me.codes() });
const real = SOLO ? salon({ onState, onGone: home, onSilence }) : online({ onState, onGone: home });
let net = DEMO ? bots : real;
function onSilence(quiet) { document.body.classList.toggle('silent', quiet); }

// L'écran reste allumé pendant le jeu, surtout chez le créateur dont le téléphone tient la partie.
let awake = null;
async function stayAwake() {
  if (!s || awake || document.visibilityState !== 'visible') return;
  try { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } catch { awake = null; }
}
document.addEventListener('visibilitychange', stayAwake);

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
if (net.resume()) app.innerHTML = `<div class="back"><h2>On te remet dans ton salon</h2>${waiting('Connexion')}<button class="btn" id="leave" data-act="leave">Annuler</button></div>`;
else home();
sync();
addEventListener('hashchange', sync);
