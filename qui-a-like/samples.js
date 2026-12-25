// Publications fictives pour la démo et pour le développement sans jeton.
const P = [['#ffb703', '#fb5607', '#3a0ca3'], ['#8ecae6', '#219ebc', '#12355b'], ['#ffc8dd', '#ef476f', '#5a189a'], ['#caffbf', '#2a9d8f', '#1d3557']];
const eyes = (x, y, d, r = 9) => `<circle cx="${x - d}" cy="${y}" r="${r}" fill="#111"/><circle cx="${x + d}" cy="${y}" r="${r}" fill="#111"/>`;

const scenes = {
  chat: (a, b, c, i) => `<path d="M0 380h400v120H0z" fill="${b}"/><path d="M110 400q-10-150 30-210l-6-80 56 46h40l56-46-6 80q40 60 30 210z" fill="${c}"/><circle cx="172" cy="215" r="22" fill="#fff"/><circle cx="248" cy="215" r="22" fill="#fff"/>${eyes(210, 217, 38, i % 2 ? 7 : 14)}<path d="M200 245h20l-10 12z" fill="#ff8fa3"/><path d="M310 390q80-30 40-120" stroke="${c}" stroke-width="26" fill="none" stroke-linecap="round"/>`,
  foot: (a, b, c, i) => `<path d="M0 300h400v200H0z" fill="#3a9d4a"/><path d="M0 360h400v50H0z" fill="#48b058"/><path d="M60 300V130h280v170" stroke="#fff" stroke-width="12" fill="none"/><path d="M60 180h280M60 230h280M130 130v170M200 130v170M270 130v170" stroke="#fff" stroke-width="2" opacity=".7"/><g transform="translate(${130 + i * 45} ${390 - i * 55})"><circle r="46" fill="#fff"/><path d="M0-20l19 14-7 22h-24l-7-22z" fill="#111"/><path d="M0-20v-25M19-6l24-8M12 16l15 21M-12 16l-15 21M-19-6l-24-8" stroke="#111" stroke-width="5"/></g>`,
  pizza: (a, b, c, i) => `<circle cx="200" cy="260" r="165" fill="#fff"/><g transform="rotate(${i * 35} 200 260)"><circle cx="200" cy="260" r="138" fill="#c9762b"/><circle cx="200" cy="260" r="118" fill="#ffd166"/>${[[160, 200], [250, 220], [210, 290], [145, 290], [260, 310], [205, 350]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20" fill="#c1121f"/>`).join('')}<path d="M200 260L330 150 380 250z" fill="${a}"/><path d="M185 235q20-20 30 5M150 335q20-20 30 5" stroke="#2d6a4f" stroke-width="9" fill="none" stroke-linecap="round"/></g>`,
  concert: (a, b, c, i) => `<path d="M0 0h400v500H0z" fill="${c}"/><path d="M${60 + i * 20} 0L0 400h160zM${220 + i * 20} 0l-60 400h170z" fill="${a}" opacity=".55"/><path d="M340 0l-90 400h150V0z" fill="${b}" opacity=".6"/><path d="M0 340h400v160H0z" fill="#111"/>${[40, 105, 170, 235, 300, 365].map((x, k) => `<circle cx="${x}" cy="${385 + (k % 2) * 22}" r="34" fill="#111" stroke="${b}" stroke-width="3"/><path d="M${x + 22} ${390}l14-${70 + (k * 13 + i * 9) % 40}" stroke="#111" stroke-width="15" stroke-linecap="round"/>`).join('')}<circle cx="200" cy="215" r="24" fill="#fff"/><path d="M165 340l12-90h46l12 90z" fill="#fff"/>`,
  plage: (a, b, c, i) => `<circle cx="${100 + i * 60}" cy="130" r="58" fill="#fff"/><path d="M0 230h400v130H0z" fill="${b}"/><path d="M0 285q50-22 100 0t100 0 100 0 100 0v60H0z" fill="#fff" opacity=".35"/><path d="M0 350q200-50 400 0v150H0z" fill="#ffe0a3"/><path d="M250 440l30-190" stroke="#7a4a21" stroke-width="9"/><path d="M175 285q30-95 110-90 85 20 85 125z" fill="#e63946"/><path d="M235 298q5-90 50-103 30 40 28 114z" fill="#fff"/>`,
  montagne: (a, b, c, i) => `<circle cx="${310 - i * 50}" cy="110" r="42" fill="#fff"/><path d="M-40 400L130 150l170 250z" fill="${b}"/><path d="M130 150l-48 70 32-10 18 22 20-24 26 14z" fill="#fff"/><path d="M130 420L290 190l170 230z" fill="${c}"/><path d="M290 190l-42 60 28-8 16 20 20-22 22 10z" fill="#fff"/><path d="M0 390h400v110H0z" fill="#2d6a4f"/>${[40, 95, 330].map(x => `<path d="M${x} 330l34 90h-68z" fill="#1b4332"/>`).join('')}`,
  plante: (a, b, c, i) => `<path d="M0 410h400v90H0z" fill="${c}"/>${[-60, -30, 0, 30, 60].slice(0, 3 + i % 3).map(r => `<g transform="rotate(${r} 200 320)"><path d="M200 320q-48-110 0-215 48 105 0 215z" fill="#2d8a4e"/><path d="M200 320V130" stroke="#1b5e34" stroke-width="4"/></g>`).join('')}<path d="M130 310h140l-20 130H150z" fill="#d9643a"/><path d="M120 295h160v32H120z" fill="#b84e28"/>`,
  jeu: (a, b, c, i) => `<g transform="rotate(${i * 8 - 12} 200 260)"><path d="M110 180h180q70 0 80 110 6 90-46 90-34 0-62-60H138q-28 60-62 60-52 0-46-90 10-110 80-110z" fill="${c}"/><path d="M95 250h26v-26h22v26h26v22h-26v26h-22v-26H95z" fill="#fff"/><circle cx="270" cy="226" r="13" fill="#ffd60a"/><circle cx="300" cy="256" r="13" fill="#ef476f"/><circle cx="240" cy="256" r="13" fill="#4cc9f0"/><circle cx="270" cy="286" r="13" fill="#80ed99"/></g>`,
};

const text = {
  chat: ['Il a encore volé ma place', 'POV : il est 4 h du matin', 'Le regard qui juge', 'Lui, zéro remords'],
  foot: ['Ce but à la 94e', 'La lucarne, propre', 'Le dimanche avec les copains', 'Il la met de là ?!'],
  pizza: ['Pâte maison, 48 h de repos', 'La meilleure de la ville', 'Sans ananas, merci', 'Recette en 3 étapes'],
  concert: ['On y était', 'Le drop à 2:14', 'Plus de voix, aucun regret', 'La fosse ce soir'],
  plage: ['Ramenez-moi là-bas', 'Eau à 26 degrés', 'Le spot secret', 'Bureau du jour'],
  montagne: ['1 200 m de dénivelé plus tard', 'Réveil à 5 h, ça valait le coup', 'Refuge complet, vue parfaite', 'Première neige'],
  plante: ['Elle a fait une nouvelle feuille', 'Comment ne pas la tuer', 'Ma jungle de salon', 'Rempotage réussi'],
  jeu: ['Un dernier niveau', 'Clutch à 1 contre 4', 'Il a lancé la manette', 'Les jeux de notre enfance'],
};
const creators = { chat: 'chats.du.soir', foot: 'lucarne.fc', pizza: 'four.et.farine', concert: 'fosse.live', plage: 'sable.et.sel', montagne: 'cretes.sauvages', plante: 'pouce.vert', jeu: 'manette.club' };
export const THEMES = Object.keys(scenes);

export function samplePosts(themes) {
  return themes.flatMap(t => P.map((p, i) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500"><path d="M0 0h400v500H0z" fill="${p[0]}"/>${scenes[t](...p, i)}</svg>`;
    return { code: `${t}-${i}`, caption: text[t][i], creator: creators[t], url: null, media: { kind: 'image', src: 'data:image/svg+xml,' + encodeURIComponent(svg) } };
  }));
}

// Le même pseudo donne toujours les mêmes thèmes.
export function samplesFor(name) {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const a = h % 8;
  return samplePosts([THEMES[a], THEMES[(a + 1 + (h >>> 8) % 7) % 8]]);
}
