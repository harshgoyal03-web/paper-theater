import {projects} from './studio.js';
// The catalogue. Every design starts as "soon" (Coming soon).
// MEDIA: covers and preview videos are intentionally empty for now.
// When your assets are ready, drop them in /public/media/designs/ and fill in
//   cover: '/media/designs/<slug>.webp'   (4:5 poster image)
//   video: '/media/designs/<slug>.mp4'    (muted looping preview, plays on hover)
//   opening: '/media/designs/<slug>-opening.mp4' (3D opening film for the detail/order page)
// Until then the site shows elegant empty placeholders in those spaces.
// Flip a design to live from the admin panel (/admin) — no code change needed.
// `palette` drives the animated cover, the 3D envelope and the invitation page.

const templates = [
  {
    slug: 'ivory-plume', name: 'Ivory Plume', occ: 'wedding', motif: 'feather',
    mood: 'Ivory paper, soft plumes and blind-pressed edges',
    palette: { bg: '#efe8dc', bg2: '#d9cfbe', paper: '#fbf8f2', ink: '#5b4b36', accent: '#b49a6a', seal: '#e9e1d2', sealInk: '#8d7650', flap: '#f1ebe0' },
    sample: { a: 'Amara', b: 'Rohan' },
  },
  {
    slug: 'crimson-seal', name: 'Crimson Seal', occ: 'wedding', motif: 'monogram',
    mood: 'Red lacquer, a gold monogram and deep velvet',
    palette: { bg: '#2a0b0f', bg2: '#5a0f18', paper: '#f6efe4', ink: '#4a1018', accent: '#c9a24a', seal: '#8e1522', sealInk: '#e6c983', flap: '#6d121c' },
    sample: { a: 'Sofia', b: 'Daniel' },
  },
  {
    slug: 'silver-script', name: 'Silver Script', occ: 'wedding', motif: 'type',
    mood: 'Brushed silver and pure typography — nothing ornamental',
    palette: { bg: '#16171a', bg2: '#2b2d31', paper: '#eceef0', ink: '#1d1f23', accent: '#a9afb7', seal: '#c5cad1', sealInk: '#2b2d31', flap: '#d3d7dc' },
    sample: { a: 'Nina', b: 'Arjun' },
  },
  {
    slug: 'ribbon-box', name: 'Ribbon Box', occ: 'wedding', motif: 'ribbon',
    mood: 'Velvet and a satin bow, opened like a gift box',
    palette: { bg: '#10221d', bg2: '#1d3d33', paper: '#f5f0e6', ink: '#173229', accent: '#c8a46a', seal: '#7d1e2c', sealInk: '#f0d9a8', flap: '#244a3e' },
    sample: { a: 'Elena', b: 'Marco' },
  },
  {
    slug: 'rosewood-lace', name: 'Rosewood Lace', occ: 'wedding', motif: 'lace',
    mood: 'Rosewood velvet under fine ivory lace',
    palette: { bg: '#2c0d16', bg2: '#5b1a2a', paper: '#f7efe6', ink: '#5b1a2a', accent: '#e8d5c4', seal: '#efe4d6', sealInk: '#5b1a2a', flap: '#4a1422' },
    sample: { a: 'Isabel', b: 'Kabir' },
  },
  {
    slug: 'midnight-masque', name: 'Midnight Masque', occ: 'wedding', motif: 'mask',
    mood: 'Candlelight, a velvet mask and a slow theatrical reveal',
    palette: { bg: '#0b0b0d', bg2: '#25242a', paper: '#1c1b20', ink: '#e7e2d8', accent: '#b8a07a', seal: '#2d2c33', sealInk: '#d8c39a', flap: '#18171c' },
    sample: { a: 'Clara', b: 'Theo' },
  },
  {
    slug: 'pearl-letter', name: 'Pearl Letter', occ: 'wedding', motif: 'pearl',
    mood: 'Scarlet romance, pearl strands and a letter that unfolds',
    palette: { bg: '#3d0710', bg2: '#8a1020', paper: '#fbf3ea', ink: '#7a0e1c', accent: '#f1e6d6', seal: '#b3172b', sealInk: '#fbeee0', flap: '#9b1325' },
    sample: { a: 'Mira', b: 'Aditya' },
  },
  {
    slug: 'starlit-garden', name: 'Starlit Garden', occ: 'wedding', motif: 'stars',
    mood: 'A night garden of stars and drifting butterflies',
    palette: { bg: '#070b1f', bg2: '#1b2350', paper: '#f2f1fa', ink: '#1b2350', accent: '#cfd6ff', seal: '#2a3470', sealInk: '#e7ebff', flap: '#141b40' },
    sample: { a: 'Lena', b: 'Vikram' },
  },
  {
    slug: 'marigold-vows', name: 'Marigold Vows', occ: 'wedding', motif: 'marigold',
    mood: 'Marigold garlands, saffron silk and temple-gold detail',
    palette: { bg: '#3a1404', bg2: '#8a3b06', paper: '#fff6e5', ink: '#7a2e05', accent: '#f2a516', seal: '#b4400b', sealInk: '#ffe0a3', flap: '#a2470b' },
    sample: { a: 'Ananya', b: 'Siddharth' },
  },
  {
    slug: 'velvet-keyhole', name: 'Velvet Keyhole', occ: 'birthday', motif: 'keyhole',
    mood: 'Plum velvet, gold leaf and a glimpse through the keyhole',
    palette: { bg: '#1c0b1f', bg2: '#45193f', paper: '#f7efe8', ink: '#45193f', accent: '#d7b46a', seal: '#5f2257', sealInk: '#f0d79c', flap: '#3a1236' },
    sample: { a: 'Leila', age: 30 },
  },
  {
    slug: 'candle-glow', name: 'Candle Glow', occ: 'birthday', motif: 'candle',
    mood: 'Wine velvet and a table lit with tall candles',
    palette: { bg: '#1e0709', bg2: '#4d0f16', paper: '#f8eee4', ink: '#4d0f16', accent: '#f0b75c', seal: '#6b1520', sealInk: '#f6d79a', flap: '#3f0c12' },
    sample: { a: 'Zara', age: 25 },
  },
  {
    slug: 'blush-fifteen', name: 'Blush Fifteen', occ: 'birthday', motif: 'blush',
    mood: 'A fifteenth birthday in blush pink and soft pastels',
    palette: { bg: '#f6dfe4', bg2: '#e9b9c5', paper: '#fff8fa', ink: '#8b3a54', accent: '#d98aa1', seal: '#f3c7d3', sealInk: '#8b3a54', flap: '#f0cdd6' },
    sample: { a: 'Valentina', age: 15 },
  },
  {
    slug: 'azure-lake', name: 'Azure Lake', occ: 'birthday', motif: 'azure',
    mood: 'Blue shimmer and an evening on the lake',
    palette: { bg: '#04172a', bg2: '#0c3c66', paper: '#f1f6fb', ink: '#0c3c66', accent: '#7fc4f2', seal: '#145189', sealInk: '#d6ecff', flap: '#0b2f52' },
    sample: { a: 'Noah', age: 40 },
  },
  {
    slug: 'golden-hour', name: 'Golden Hour', occ: 'birthday', motif: 'sun',
    mood: 'Champagne gold, warm light and a toast at sunset',
    palette: { bg: '#2a1a08', bg2: '#6b4512', paper: '#fffaf0', ink: '#5a3a0f', accent: '#e8c27a', seal: '#8a5a17', sealInk: '#fff0cf', flap: '#5c3b10' },
    sample: { a: 'Maya', age: 50 },
  },
];

for (const d of templates) d.media = { cover: '', video: '', opening: '', ...(d.media || {}) };

// Feature film assets are for the shop only. Guest invitations use the client's own media.
const published = projects.map((project, index) => {
  const base = templates.find(d => d.slug === project.base);
  const folder = '/examples/' + project.slug + '/';
  const [a, b] = project.couple.split(' & ');
  return {
    ...base, slug: project.slug, name: project.name, mood: project.mood, sample: { a, b },
    initialStatus: 'live', initialPosition: index - 1,
    media: { ...base.media, cover: folder + project.cover },
    example: {
      url: folder + (project.url || 'full/'), preview: folder + project.preview,
      opening: folder + project.opening, webm: project.webm ? folder + project.webm : '',
    },
  };
});

// A published template replaces its placeholder without changing its slug.
const publishedSlugs = new Set(published.map(d => d.slug));
export const designs = [...published, ...templates.filter(d => !publishedSlugs.has(d.slug))];

export const occasions = ['wedding', 'birthday'];
