// Chaque joueur est un cœur : couleur, yeux, bouche et accessoire, notés « 3-0-2-5 ».
const INK = '#26060f';
const line = `fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`;
const edge = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
export const COLORS = ['#ffd23f', '#4cc9f0', '#80ed99', '#ff9f1c', '#b794f6', '#ffffff', '#2ec4b6', '#f7a6c4', '#a3b18a', '#90a8ff', '#e9c46a', '#c9d6df', '#ff5d5d', '#c6f432', '#8d6e63', '#5c5470'];
export const EYES = [
  '<circle cx="37" cy="42" r="6"/><circle cx="63" cy="42" r="6"/>',
  '<path d="M28 38h18a9 9 0 0 1-18 0zM54 38h18a9 9 0 0 1-18 0z"/>',
  '<path d="M24 34h52v7q-3 13-14 12-9-1-12-11-3 10-12 11-11 1-14-12z"/>',
  `<circle cx="37" cy="42" r="6"/><path d="M55 43q8-8 16 0" ${line}/>`,
  `<path d="M29 44q8-9 16 0M55 44q8-9 16 0" ${line}/>`,
  `<g fill="#fff" ${edge}><circle cx="36" cy="42" r="11"/><circle cx="64" cy="42" r="11"/></g><circle cx="39" cy="44" r="4.5"/><circle cx="61" cy="44" r="4.5"/>`,
  `<path d="M31 36l12 12M43 36L31 48M57 36l12 12M69 36L57 48" ${line}/>`,
  '<path d="M37 34l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1zM63 34l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  `<g fill="#fff" fill-opacity=".6" ${edge}><circle cx="35" cy="42" r="12"/><circle cx="65" cy="42" r="12"/><path d="M47 41q3-3 6 0"/></g><circle cx="35" cy="42" r="4"/><circle cx="65" cy="42" r="4"/>`,
  `<path d="M27 33l17 6M73 33l-17 6" ${line}/><circle cx="38" cy="45" r="5"/><circle cx="62" cy="45" r="5"/>`,
];
export const MOUTHS = [
  `<path d="M39 60q11 12 22 0" ${line}/>`,
  `<path d="M41 63q12 5 18-4" ${line}/>`,
  `<path d="M42 64h16" ${line}/>`,
  `<path d="M37 58h26q-2 15-13 15T37 58z"/><path d="M43 69q7-5 14 0-7 6-14 0z" fill="#ff5d7a"/>`,
  '<ellipse cx="50" cy="64" rx="6" ry="8"/>',
  `<path d="M39 60q11 10 22 0" ${line}/><path d="M50 65v6a5 5 0 0 0 10 0v-9" fill="#ff5d7a" ${edge}/>`,
  `<path d="M37 60h26v8H37z" fill="#fff" ${edge}/><path d="M46 60v8M54 60v8" stroke="${INK}" stroke-width="3"/>`,
  `<path d="M50 58q-6-7-13-2-5 4-11 1 3 10 13 8 7-1 11-5 4 4 11 5 10 2 13-8-6 3-11-1-7-5-13 2z"/><path d="M45 71q5 4 10 0" ${line}/>`,
];
export const EXTRAS = [
  '',
  `<path d="M28 13L24-13l14 11 12-15 12 15 14-11-4 26z" fill="#ffd23f" ${edge}/>`,
  `<path d="M32 13L50-24l18 37q-18 7-36 0z" fill="#4cc9f0" ${edge}/><path d="M41-3l16 7M36 8l22 7" stroke="#fff" stroke-width="4"/><circle cx="50" cy="-24" r="6" fill="#ff5d5d" ${edge}/>`,
  `<path d="M76 9L58-3v22zM76 9l18-12v22z" fill="#ff5d9e" ${edge}/><circle cx="76" cy="9" r="6" fill="#ff5d9e" ${edge}/>`,
  `<path d="M7 38C2-22 98-22 93 38" fill="none" stroke="${INK}" stroke-width="7"/><rect x="-3" y="28" width="16" height="28" rx="7" fill="#ff5d5d" ${edge}/><rect x="87" y="28" width="16" height="28" rx="7" fill="#ff5d5d" ${edge}/>`,
  `<path d="M22 8Q8-2 14-18q6 14 22 20zM78 8Q92-2 86-18q-6 14-22 20z" fill="#d61c3c" ${edge}/>`,
  `<ellipse cx="50" cy="-9" rx="25" ry="7" fill="none" stroke="${INK}" stroke-width="10"/><ellipse cx="50" cy="-9" rx="25" ry="7" fill="none" stroke="#ffd23f" stroke-width="5"/>`,
  `<path d="M12 18Q14-20 50-20t38 38z" fill="#5b7cfa" ${edge}/><rect x="8" y="12" width="84" height="13" rx="6" fill="#fff" ${edge}/><circle cx="50" cy="-22" r="8" fill="#fff" ${edge}/>`,
  `<g fill="#fff" ${edge}><circle cx="76" cy="-4" r="7"/><circle cx="88" cy="5" r="7"/><circle cx="83" cy="18" r="7"/><circle cx="69" cy="18" r="7"/><circle cx="64" cy="5" r="7"/></g><circle cx="76" cy="8" r="6" fill="#ffd23f"/>`,
  `<path d="M29 10v-32h42v32z" fill="#3a2540" ${edge}/><path d="M29-1h42v8H29z" fill="#ff5d5d"/><path d="M15 11h70" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`,
  `<path d="M10 18L9-14l26 17zM90 18l1-32L65 3z" fill="#8d6e63" ${edge}/><path d="M16 7L15-4l10 7zM84 7l1-11-10 7z" fill="#f7a6c4"/>`,
  `<path d="M14 16Q18-14 52-14q30 0 34 28z" fill="#2ec4b6" ${edge}/><path d="M60 13q30-5 44 7-20 5-44 0z" fill="#2ec4b6" ${edge}/>`,
];
const SETS = [COLORS, EYES, MOUTHS, EXTRAS];
export const parts = look => (typeof look === 'string' ? look.split('-').map(Number) : [look, look % 4, look % 4, 0]).map((n, i) => (n || 0) % SETS[i].length);
export const randomLook = () => SETS.map(set => Math.floor(Math.random() * set.length)).join('-');

export function heart(look, mood = '') {
  const [c, e, m, x] = parts(look);
  const mouth = mood === 'sad' ? `<path d="M40 68q10-9 20 0" ${line}/>` : MOUTHS[m];
  return `<svg class="heart" viewBox="0 0 100 94" aria-hidden="true"><path d="M50 92C18 68 3 50 3 29 3 13 15 3 28 3c10 0 18 5 22 13C54 8 62 3 72 3c13 0 25 10 25 26 0 21-15 39-47 63z" fill="${COLORS[c]}" ${edge}/><g fill="${INK}">${EYES[e]}${mouth}</g>${EXTRAS[x]}</svg>`;
}
