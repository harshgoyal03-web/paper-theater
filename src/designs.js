import { projects } from './studio.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Compute once at startup. A changed page gets a fresh URL without evicting unchanged videos.
function samplePage(path) {
  const page = new URL(path, 'https://papertheater.studio');
  const file = page.pathname + (page.pathname.endsWith('/') ? 'index.html' : '');
  const html = readFileSync(new URL('../public' + file, import.meta.url), 'utf8').replaceAll('\r', '');
  page.searchParams.set('v', createHash('sha256').update(html).digest('hex').slice(0, 12));
  return page.pathname + page.search;
}


// Themes are shared by catalogue designs and the personalized invitation renderer.
const themes = {
  crimson: { motif: 'monogram', palette: { bg: '#2a0b0f', bg2: '#5a0f18', paper: '#f6efe4', ink: '#4a1018', accent: '#c9a24a', seal: '#8e1522', sealInk: '#e6c983', flap: '#6d121c' } },
  midnight: { motif: 'stars', palette: { bg: '#070b1f', bg2: '#1b2350', paper: '#f2f1fa', ink: '#1b2350', accent: '#cfd6ff', seal: '#2a3470', sealInk: '#e7ebff', flap: '#141b40' } },
  marigold: { motif: 'marigold', palette: { bg: '#3a1404', bg2: '#8a3b06', paper: '#fff6e5', ink: '#7a2e05', accent: '#f2a516', seal: '#b4400b', sealInk: '#ffe0a3', flap: '#a2470b' } },
  pearl: { motif: 'pearl', palette: { bg: '#3d0710', bg2: '#8a1020', paper: '#fbf3ea', ink: '#7a0e1c', accent: '#f1e6d6', seal: '#b3172b', sealInk: '#fbeee0', flap: '#9b1325' } },
};

export const designs = projects.map((project, index) => {
  const folder = '/examples/' + project.slug + '/';
  const [a, b] = project.couple.split(' & ');
  return {
    ...themes[project.theme], slug: project.slug, name: project.name, mood: project.mood,
    occ: 'wedding', style: project.style, sample: { a, b },
    initialStatus: 'live', initialPosition: index + 1,
    media: { cover: folder + project.cover, video: '', opening: '' },
    example: {
      url: samplePage(folder + 'full/'), preview: samplePage(folder + project.preview),
      opening: folder + project.opening, webm: project.webm ? folder + project.webm : '',
    },
  };
});
