// The font of /soft: its page, its screens and the name in the scene.
import { letters } from './letters.js';

// To change the font, write 'newsreader' here instead of 'fraunces'.
const USE = 'fraunces';

// `tight` is the space added between the letters of big titles, in letter sizes.
const FONTS = {
  fraunces: { label: 'Fraunces', tight: -0.01, file: new URL('./assets/fonts/fraunces.woff2', import.meta.url).href },
  newsreader: { label: 'Newsreader', tight: -0.01, file: new URL('./assets/fonts/newsreader.woff2', import.meta.url).href },
};
const { label, tight, file } = FONTS[USE];
export const TIGHT = tight;
export const FONT = `"${label}", Georgia, serif`;
export const outlines = letters[USE];
// The made-up websites on the small screens keep a plain font, as the real ones have.
export const PLAIN = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

document.documentElement.style.setProperty('--font', FONT);
document.documentElement.style.setProperty('--tight', `${TIGHT}em`);

// The screens are painted once, so the font has to be here first. If it cannot load, Georgia is used.
const face = new FontFace(label, `url("${file}") format("woff2")`, { weight: '400 700' });
document.fonts.add(face);
await face.load().catch(() => {});
