// Avatars : des gifs du web d'époque, rangés dans gifs/ (a0.gif, a1.gif…). Un avatar est noté par son numéro.
export const AVATARS = ['Mort de rire', 'Smiley', 'Gêné', 'Smiley en or', 'Grimace', 'Fantôme', 'Panda', 'Escargot', 'Abeille', 'Poulet', 'Pingouin', 'Crabe', 'Crabe cool',
  'Ours à moustache', 'Bestiole arc-en-ciel', 'Citrouille', 'Pirate', 'Magicien', 'Bonhomme jaune', 'Brique de lait', 'Banane', 'Pomme', 'Burger', 'Pizza', 'Caca volant', 'Montgolfière'];
export const isLook = look => /^\d{1,2}$/.test(look) && Number(look) < AVATARS.length;
export const randomLook = () => String(Math.floor(Math.random() * AVATARS.length));
export const face = (look, mood = '') => `<img class="face ${mood}" src="gifs/a${(parseInt(look, 10) || 0) % AVATARS.length}.gif" alt="" draggable="false">`;
// Décor : il ne reçoit jamais les touchers et disparaît quand on coupe les gifs.
export const deco = (name, where = '') => `<img class="deco ${where}" src="gifs/${name}.gif" alt="" draggable="false">`;
