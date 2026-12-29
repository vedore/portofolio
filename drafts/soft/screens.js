// What the monitors show. They start on a desktop with a moving wallpaper. Behind it waits the page
// each one opens: a section from the site's own data file on the main monitors, and on the small ones a
// made-up page that looks like a well-known website, with the name in plain text and no logo.
import * as THREE from 'three';
import sections from '../../src/data/ScopeViewSections.data.js';
import { canvasTexture } from './kit.js';

export { sections };
const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const PAPER = '#f1f4ea';
const INK = '#0d1716';
const GREEN = '#065f46';
const NIGHT = '#10201f';
const MIST = '#a9bdb4';
const MINT = '#7fd6b0';
const AMBER = '#f0c283';

function write(ctx, text, x, y, { size, weight = 500, color = INK, width = Infinity, line = 1.4, max = 9 }) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  const rows = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(next).width > width) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  rows.push(row);
  rows.slice(0, max).forEach((r, i) => ctx.fillText(r, x, y + i * size * line));
  return y + Math.min(rows.length, max) * size * line;
}
const fill = (ctx, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); };

function drawCard(section, index) {
  return (ctx, w, h) => {
    fill(ctx, w, h, PAPER);
    const x = w * 0.09;
    write(ctx, `0${index + 1}`, x, h * 0.17, { size: 30, weight: 600, color: GREEN });
    ctx.letterSpacing = '-8px';
    write(ctx, section.title, x, h * 0.22, { size: 154, weight: 600 });
    ctx.letterSpacing = '0px';
    write(ctx, section.scopeText, x, h * 0.53, { size: 31, color: '#33443f', width: w * 0.62 });
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.roundRect(x, h * 0.71, 150, 66, 33);
    ctx.fill();
    write(ctx, 'Open', x + 38, h * 0.71 + 18, { size: 29, weight: 600, color: '#fff' });
  };
}

// The curved monitor: the project list, the card in the middle, and the first project.
const SIDE = 560;
function drawWide(section, index) {
  return (ctx, w, h) => {
    fill(ctx, w, h, NIGHT);
    let y = 52;
    for (const project of section.projects) {
      const end = write(ctx, project.title, 48, y, { size: 27, weight: 600, color: PAPER, width: SIDE - 90, line: 1.2, max: 1 });
      write(ctx, project.type, 48, end + 6, { size: 20, color: MIST });
      write(ctx, project.status, 48, end + 35, { size: 20, color: AMBER });
      y += 128;
    }
    const x = w - SIDE + 48;
    const [first] = section.projects;
    y = write(ctx, first.title, x, 52, { size: 36, weight: 600, color: PAPER, width: SIDE - 96, line: 1.2 });
    y = write(ctx, first.summary, x, y + 22, { size: 23, color: MIST, width: SIDE - 96, line: 1.5 });
    y += 30;
    for (const tag of first.tags) y = write(ctx, tag, x, y, { size: 22, color: MINT, line: 1.7 });

    ctx.save();
    ctx.translate(SIDE, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w - 2 * SIDE, h);
    ctx.clip();
    drawCard(section, index)(ctx, w - 2 * SIDE, h);
    ctx.restore();
  };
}

const pill = (ctx, x, y, w, h, color, radius = h / 2) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
};

// Placeholder songs, models and mails: João can replace any of these lines.
const SONGS = [['Tram 28', '3:12'], ['River Light', '4:05'], ['Blue Tiles', '2:48'], ['Seven Hills', '3:37'], ['Compile Again', '3:54']];
const MODELS = [
  ['dmis-lab/biobert-v1.1', 'Feature Extraction'],
  ['google-bert/bert-base-uncased', 'Fill-Mask'],
  ['sentence-transformers/all-MiniLM-L6-v2', 'Sentence Similarity'],
  ['FacebookAI/roberta-base', 'Fill-Mask'],
];
const MAILS = [
  ['Ana', 'Coffee next week?', '10:42', true], ['Miguel', 'A project idea', '09:15', true], ['Sofia', 'Re: Meeting notes', 'Mon'],
  ['Tiago', 'Photos from Sunday', 'Mon'], ['Rita', 'Re: Your question', 'Sun'], ['Pedro', 'Dinner on Friday', 'Sat'], ['Marta', 'Thank you!', 'Sat'],
];

const websites = {
  about(ctx, w, h) { // Spotify
    const GREY = '#b3b3b3';
    const PLAY = '#1ed760';
    fill(ctx, w, h, '#000');
    pill(ctx, 10, 10, 236, 468, '#121212', 12);
    write(ctx, 'Spotify', 32, 32, { size: 34, weight: 700, color: PLAY });
    ['Home', 'Search', 'Your Library'].forEach((t, i) => write(ctx, t, 32, 98 + i * 42, { size: 22, weight: 600, color: i ? GREY : '#fff' }));
    ['#8d5a97', '#c2553c', '#4c7f93', '#d8a24a'].forEach((c, i) => {
      pill(ctx, 32, 246 + i * 56, 42, 42, c, 6);
      write(ctx, ['Coding', 'Morning', 'Focus', 'Weekend'][i], 88, 256 + i * 56, { size: 20, color: GREY });
    });
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(256, 10, w - 266, 468, 12);
    ctx.clip();
    fill(ctx, w, h, '#121212');
    const top = ctx.createLinearGradient(0, 10, 0, 250);
    top.addColorStop(0, '#7a4a86');
    top.addColorStop(1, '#121212');
    ctx.fillStyle = top;
    ctx.fillRect(256, 10, w, 240);
    ctx.restore();
    pill(ctx, 284, 38, 132, 132, '#8d5a97', 8);
    pill(ctx, 318, 72, 64, 64, '#e0c27a');
    write(ctx, 'Playlist', 442, 50, { size: 19, weight: 500, color: '#fff' });
    write(ctx, 'Coding', 438, 76, { size: 76, weight: 700, color: '#fff', line: 1 });
    pill(ctx, 284, 188, 52, 52, PLAY);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(303, 201); ctx.lineTo(303, 227); ctx.lineTo(324, 214);
    ctx.fill();
    SONGS.forEach(([title, time], i) => {
      const y = 262 + i * 42;
      write(ctx, String(i + 1), 290, y, { size: 21, color: i ? GREY : PLAY });
      write(ctx, title, 336, y, { size: 21, weight: 600, color: i ? '#fff' : PLAY });
      write(ctx, time, w - 96, y, { size: 20, color: GREY });
    });
    pill(ctx, 20, 498, 56, 56, '#8d5a97', 6);
    write(ctx, SONGS[0][0], 92, 512, { size: 21, weight: 600, color: '#fff' });
    pill(ctx, w / 2 - 19, 494, 38, 38, '#fff');
    ctx.fillStyle = '#000';
    ctx.fillRect(w / 2 - 7, 505, 5, 16);
    ctx.fillRect(w / 2 + 2, 505, 5, 16);
    pill(ctx, w / 2 - 200, 548, 400, 5, '#4d4d4d');
    pill(ctx, w / 2 - 200, 548, 150, 5, '#fff');
  },
  skills(ctx, w, h) { // Hugging Face
    fill(ctx, w, h, '#fff');
    write(ctx, 'Hugging Face', 32, 22, { size: 30, weight: 700, color: '#111827' });
    pill(ctx, 256, 18, 270, 42, '#f3f4f6', 21);
    write(ctx, 'Search models', 278, 28, { size: 18, color: '#9ca3af' });
    ['Models', 'Datasets', 'Spaces', 'Docs'].forEach((t, i) => write(ctx, t, 568 + i * 112, 28, { size: 20, weight: 500, color: i ? '#4b5563' : '#111827' }));
    ctx.fillStyle = '#ffd21e';
    ctx.fillRect(0, 78, w, 4);
    ctx.fillStyle = '#f9fafb';
    ctx.fillRect(0, 82, 290, h);
    write(ctx, 'Tasks', 32, 108, { size: 22, weight: 600, color: '#111827' });
    ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#ffedd5'].forEach((c, i) => {
      pill(ctx, 32, 152 + i * 56, 232, 40, c, 10);
      write(ctx, ['Text Classification', 'Token Classification', 'Fill-Mask', 'Feature Extraction', 'Text Generation', 'Summarization'][i], 48, 162 + i * 56, { size: 18, weight: 500, color: '#374151' });
    });
    write(ctx, 'Models', 322, 104, { size: 28, weight: 600, color: '#111827' });
    MODELS.forEach(([name, task], i) => {
      const y = 154 + i * 100;
      pill(ctx, 320, y, w - 350, 86, '#e5e7eb', 12);
      pill(ctx, 322, y + 2, w - 354, 82, '#fff', 10);
      write(ctx, name, 342, y + 15, { size: 23, weight: 600, color: '#1f2937' });
      write(ctx, task, 342, y + 50, { size: 18, color: '#6b7280' });
    });
  },
  contact(ctx, w, h) { // Gmail
    fill(ctx, w, h, '#f6f8fc');
    write(ctx, 'Gmail', 34, 24, { size: 32, weight: 500, color: '#5f6368' });
    pill(ctx, 232, 16, 560, 50, '#eaf1fb');
    write(ctx, 'Search mail', 262, 30, { size: 20, color: '#5f6368' });
    pill(ctx, w - 70, 20, 42, 42, '#2f6f5b');
    write(ctx, 'J', w - 55, 28, { size: 24, weight: 500, color: '#fff' });
    pill(ctx, 20, 88, 154, 60, '#c2e7ff', 18);
    write(ctx, 'Compose', 48, 106, { size: 21, weight: 500, color: '#001d35' });
    pill(ctx, 0, 170, 206, 40, '#d3e3fd', 20);
    ['Inbox', 'Starred', 'Snoozed', 'Sent', 'Drafts'].forEach((t, i) => write(ctx, t, 34, 179 + i * 46, { size: 20, weight: i ? 400 : 700, color: '#202124' }));
    pill(ctx, 224, 84, w - 244, h - 104, '#fff', 18);
    MAILS.forEach(([from, subject, time, unread], i) => {
      const y = 100 + i * 64;
      const weight = unread ? 700 : 400;
      pill(ctx, 246, y + 6, 20, 20, '#c4c7c5', 4);
      pill(ctx, 248, y + 8, 16, 16, '#fff', 3);
      write(ctx, from, 290, y + 3, { size: 21, weight, color: '#202124' });
      write(ctx, subject, 420, y + 3, { size: 21, weight, color: '#202124' });
      write(ctx, time, w - 100, y + 5, { size: 18, weight, color: '#5f6368' });
      ctx.fillStyle = '#eceff1';
      ctx.fillRect(224, y + 46, w - 244, 1.5);
    });
  },
};

// Muted greens and greys, from back to front, a little different on each table.
const WALLPAPERS = [
  ['#dfe6df', '#a9bdb0', '#6f8f80', '#2f4f46'],
  ['#e2e4e1', '#b4bfbe', '#7b9092', '#33474b'],
  ['#e6e6dc', '#bdc4ae', '#8b9a7c', '#46563f'],
  ['#e0e3e4', '#a8b6b9', '#6d8583', '#2b423f'],
];
const ICONS = ['#f1f4ea', '#7fa593', '#33474b', '#d9d2c0', '#5d7f86', '#c9b48a'];

// The clock and the row of icons, drawn over the wallpaper.
function drawDesktop(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const now = new Date();
  ctx.textAlign = 'center';
  write(ctx, `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`, w / 2, h * 0.13, { size: h * 0.15, weight: 600, color: 'rgba(23,36,33,0.86)' });
  write(ctx, now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), w / 2, h * 0.305, { size: h * 0.04, weight: 500, color: 'rgba(23,36,33,0.78)' });
  ctx.textAlign = 'left';
  const size = h * 0.075;
  const gap = size * 0.32;
  const wide = ICONS.length * (size + gap) + gap;
  const y = h * 0.955 - size - gap * 2;
  pill(ctx, (w - wide) / 2, y, wide, size + gap * 2, 'rgba(240,244,240,0.42)', size * 0.42);
  ICONS.forEach((color, i) => {
    const x = (w - wide) / 2 + gap + i * (size + gap);
    const [cx, cy, top] = [x + size / 2, y + gap + size / 2, y + gap];
    pill(ctx, x, top, size, size, color, size * 0.24);
    ctx.fillStyle = ctx.strokeStyle = i === 0 || i === 3 || i === 5 ? '#2f4f46' : '#f1f4ea';
    ctx.lineWidth = size * 0.075;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (i === 0) { ctx.rect(cx - size * 0.22, cy - size * 0.16, size * 0.44, size * 0.32); ctx.stroke(); }
    if (i === 1) { ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2); ctx.stroke(); }
    if (i === 2) { ctx.moveTo(cx - size * 0.2, cy - size * 0.14); ctx.lineTo(cx - size * 0.05, cy); ctx.lineTo(cx - size * 0.2, cy + size * 0.14); ctx.moveTo(cx + size * 0.04, cy + size * 0.16); ctx.lineTo(cx + size * 0.2, cy + size * 0.16); ctx.stroke(); }
    if (i === 3) [-0.13, 0, 0.13].forEach((dy) => pill(ctx, cx - size * 0.2, cy + size * dy - size * 0.03, size * 0.4, size * 0.06, '#2f4f46'));
    if (i === 4) { ctx.arc(cx, cy, size * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy, size * 0.21, -0.9, 0.9); ctx.moveTo(cx - size * 0.13, cy + size * 0.165); ctx.arc(cx, cy, size * 0.21, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); }
    if (i === 5) { ctx.arc(cx - size * 0.09, cy + size * 0.13, size * 0.085, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx - size * 0.02, cy + size * 0.13); ctx.lineTo(cx - size * 0.02, cy - size * 0.2); ctx.lineTo(cx + size * 0.16, cy - size * 0.13); ctx.stroke(); }
  });
}

const vertexShader = 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// Slow folds of cloth, one in front of the other. Colours are written as they are, without tone mapping.
const fragmentShader = `
  uniform float time, open, point, blank, aspect, seed;
  uniform vec3 folds[4];
  uniform sampler2D desktop, page;
  varying vec2 at;
  void main() {
    float x = at.x * aspect;
    vec3 color = mix(folds[0] * 0.93, folds[0] * 1.06, at.y);
    for (int i = 1; i < 4; i += 1) {
      float n = float(i);
      float t = time * (0.10 + n * 0.035);
      float line = 0.80 - n * 0.20
        + 0.115 * sin(x * (1.25 + n * 0.35) + t + seed + n * 2.1)
        + 0.05 * sin(x * (2.9 - n * 0.4) - t * 1.35 + seed * 1.7 + n);
      float below = line - at.y;
      float shade = smoothstep(-0.2, 0.0, below) * 0.07;
      color *= 1.0 - shade * (1.0 - step(0.0, below));
      vec3 fold = mix(folds[i] * 1.13, folds[i] * 0.84, smoothstep(0.0, 0.42, below));
      color = mix(color, fold, smoothstep(0.0, 0.004, below));
    }
    vec4 over = texture2D(desktop, at);
    color = mix(color, over.rgb, over.a);
    color = mix(color, vec3(1.0), point * 0.22); // pointed at
    vec3 paper = vec3(0.945, 0.957, 0.918);
    color = mix(color, mix(texture2D(page, at).rgb, paper, blank), open);
    gl_FragColor = vec4(color * 0.97, 1.0);
  }`;

export function createScreens() {
  const time = { value: 12 };
  const desktops = [];
  const plain = (texture) => { texture.colorSpace = THREE.NoColorSpace; return texture; };
  const desktop = (w, h) => {
    const texture = plain(canvasTexture(w, h, drawDesktop));
    desktops.push(texture);
    return texture;
  };
  const over = { normal: desktop(1280, 720), wide: desktop(2400, 720) };
  const material = (page, index, small, wide) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader, toneMapped: false,
    uniforms: {
      time, open: { value: 0 }, point: { value: 0 }, blank: { value: 0 }, aspect: { value: wide ? 3.33 : 1.78 }, seed: { value: index * 1.9 + (small ? 4.3 : 0) },
      folds: { value: WALLPAPERS[index % 4].map((c) => new THREE.Vector3(...[1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255))) },
      desktop: { value: wide ? over.wide : over.normal }, page: { value: plain(page) },
    },
  });
  const list = sections.map((section, index) => {
    const wide = section.id === 'projects';
    return {
      main: material(wide ? canvasTexture(1280 + 2 * SIDE, 720, drawWide(section, index)) : canvasTexture(1280, 720, drawCard(section, index)), index, false, wide),
      second: websites[section.id] && material(canvasTexture(1024, 576, websites[section.id]), index, true, false),
    };
  });
  let minute = new Date().getMinutes();
  return {
    list,
    // Moves the wallpapers on, and keeps the clocks right.
    advance(seconds) {
      time.value += seconds;
      if (minute === new Date().getMinutes()) return;
      minute = new Date().getMinutes();
      desktops.forEach((texture) => {
        const { width, height } = texture.image;
        drawDesktop(texture.image.getContext('2d'), width, height);
        texture.needsUpdate = true;
      });
    },
  };
}
