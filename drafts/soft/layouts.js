// The drafts. Only the placement of desks, the surroundings and the camera journey differ.
const deg = Math.PI / 180;

const arcDesk = (angle, radius = 3.1, cz = 1.2) => ({ x: Math.sin(angle * deg) * radius, y: 0, z: cz - Math.cos(angle * deg) * radius, ry: -angle * deg });
const arcCorner = (angle, radius = 4.25, cz = 1.2) => [Math.sin(angle * deg) * radius, cz - Math.cos(angle * deg) * radius];

// Carousel: desks back to back around the middle, screens outward, in a closed square room.
const HALF = 5.4;
const RUG_TOP = 0.0135;
const ringDesk = (angle, radius = 1.3) => ({ x: Math.sin(angle * deg) * radius, y: RUG_TOP, z: Math.cos(angle * deg) * radius, ry: angle * deg });

export const layouts = {
  // Two tables side by side, two more behind them, backs together, in white space like /bio.
  rectangle: {
    name: 'Rectangle',
    hero: 'top',
    // About, Projects, then round the right end to Skills and Contact.
    desks: [{ x: -0.9, y: 0, z: 0.41, ry: 0 }, { x: 0.9, y: 0, z: 0.41, ry: 0 }, { x: 0.9, y: 0, z: -0.41, ry: Math.PI }, { x: -0.9, y: 0, z: -0.41, ry: Math.PI }],
    white: true,
    // Turned by dragging and entered by clicking a screen, instead of scrolling.
    turn: true,
    // Turns around the middle of what you see. The chairs stand towards one end, so that is 20 cm from the tables' own middle.
    far: { pos: [-8.25, 4.41, 7.94], look: [-0.2, 0.62, 0], fov: 35 },
    portrait: {
      far: { pos: [-8.28, 4.52, 8.0], look: [-0.2, 0.62, 0], fov: 48 },
    },
  },
  carousel: {
    name: 'Carousel',
    hero: 'top',
    // About, Projects, Skills, Contact.
    desks: [0, 90, 180, 270].map((a) => ringDesk(a)),
    // The camera may not leave this square, so narrow windows get a wider lens instead of more distance.
    closed: HALF - 0.3,
    room: {
      // Walls in order: behind Projects, behind About (the opening view), behind Contact, behind Skills.
      corners: [[-HALF, HALF], [-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]],
      windows: [[[-3.9, 3.9]], [[-3.9, 3.9]], [], []],
      options: { sill: 1.15, head: 3.35, panes: 1.3, height: 6.6 },
      floorSize: HALF * 2,
      pillar: { radius: 0.35 },
      rug: { x: 0, z: 0, radius: 2.95, color: '#7c3b33', inner: '#5d4a3c' },
      shelves: [
        { at: [HALF, 1.6, 1.35], ry: -Math.PI / 2, width: 2.1, seed: 7, trailing: false, full: [44, 29] },
        { at: [-1.45, 1.6, HALF], ry: Math.PI, width: 2.1, seed: 15, trailing: false, full: [33, 47] },
      ],
      posters: [
        { at: [HALF, 2.0, -0.75], ry: -Math.PI / 2, w: 0.75, h: 1.05, colors: ['#2f6f5b', '#d8a24a', '#b84a35'] },
        { at: [HALF, 2.0, -1.75], ry: -Math.PI / 2, w: 0.75, h: 1.05, colors: ['#7c3b33', '#e0c27a', '#35564b'] },
        { at: [0.75, 2.0, HALF], ry: Math.PI, w: 0.75, h: 1.05, colors: ['#4c7f93', '#ddd5c0', '#b84a35'] },
        { at: [1.75, 2.0, HALF], ry: Math.PI, w: 0.75, h: 1.05, colors: ['#d8a24a', '#35564b', '#ddd5c0'] },
      ],
    },
    // Only the opening view so far; the camera movement is the next step.
    openingOnly: true,
    far: { pos: [0, 1.95, 5.05], look: [0, 1.6, 0], fov: 42 },
    portrait: { far: { pos: [0, 1.95, 5.05], look: [0, 1.52, 0], fov: 57 } },
  },
  row: {
    name: 'Row',
    hero: 'top',
    desks: [-3.45, -1.15, 1.15, 3.45].map((x) => ({ x, y: 0, z: 0, ry: 0 })),
    room: {
      corners: [[-6.4, 14], [-6.4, -0.6], [6.4, -0.6], [6.4, 14]],
      windows: [[], [[-4.9, 4.9]], []],
      options: { sill: 1.5, head: 2.75, panes: 1.22 },
      rug: { x: 0, z: 1.25, w: 8.6, d: 1.5, color: '#7c3b33', inner: '#5d4a3c' },
      shelves: [{ at: [6.4, 1.5, 1.6], ry: -Math.PI / 2, seed: 7, scope: true }],
      posters: [{ at: [-6.4, 1.8, 1.2], ry: Math.PI / 2, colors: ['#2f6f5b', '#d8a24a', '#b84a35'] }],
      plants: [{ at: [-5.6, 0, 0.1] }, { at: [5.55, 0, 0], seed: 5, tall: true, scale: 2.6, pot: '#ddd5c0' }],
    },
    far: { pos: [0, 2.1, 9.7], look: [0, 1.92, -0.6], fov: 35 },
    approach: { pos: [-1.5, 1.85, 4.3], look: [-2.35, 1.12, -0.3], fov: 35 },
    portrait: {
      far: { pos: [0, 2.6, 14.6], look: [0, 3.9, 0], fov: 66 },
      approach: { pos: [-4.4, 2.0, 4.4], look: [-2.9, 1.15, 0], fov: 54 },
    },
    via: [[[-2.3, 1.6, 2.35]], [[0, 1.6, 2.35]], [[2.3, 1.6, 2.35]]],
  },
  square: {
    name: 'Square',
    hero: 'left',
    desks: [
      { x: -1.62, y: 0, z: 0.1, ry: 20 * deg },
      { x: 1.62, y: 0, z: 0.1, ry: -20 * deg },
      { x: -1.2, y: 0.3, z: -3.15, ry: 8 * deg },
      { x: 1.2, y: 0.3, z: -3.15, ry: -8 * deg },
    ],
    room: {
      corners: [[-4.3, 14], [-4.3, -4.0], [4.3, -4.0], [4.3, 14]],
      windows: [[], [[-3.3, 3.3]], []],
      options: { sill: 1.85, head: 3.2, panes: 1.1 },
      platform: { x: 0, z: -2.65, w: 8.6, d: 2.7, h: 0.3 },
      rug: { x: 0, z: 1.75, radius: 1.35, color: '#7c3b33', inner: '#5d4a3c' },
      shelves: [{ at: [4.3, 1.55, 0.3], ry: -Math.PI / 2, seed: 7, scope: true }],
      posters: [{ at: [4.3, 1.95, -2.6], ry: -Math.PI / 2, colors: ['#2f6f5b', '#d8a24a', '#b84a35'] }],
      plants: [{ at: [3.75, 0.3, -3.5], seed: 5, tall: true, scale: 2.6, pot: '#ddd5c0' }, { at: [-3.6, 0.3, -3.4] }],
    },
    far: { pos: [-0.5, 3.1, 8.9], look: [-1.35, 1.2, -1], fov: 35 },
    approach: { pos: [-0.35, 2.15, 4.4], look: [-0.75, 1.0, -0.6], fov: 35 },
    portrait: {
      far: { pos: [0, 4.3, 11.4], look: [0, 3.2, -1], fov: 56 },
      approach: { pos: [-0.5, 2.3, 5], look: [-0.95, 1.1, -0.4], fov: 50 },
    },
    via: [[[0, 1.7, 2.5]], [[0.35, 1.75, 1.9], [0, 1.85, 0.2]], [[0, 1.85, -1.05]]],
  },
  arc: {
    name: 'Arc',
    hero: 'top',
    desks: [-60, -20, 20, 60].map((a) => arcDesk(a)),
    room: {
      corners: [[-4.6, 14], arcCorner(-80, 4.45), arcCorner(-40, 4.45), arcCorner(0, 4.45), arcCorner(40, 4.45), arcCorner(80, 4.45), [4.6, 14]],
      windows: [[], ...Array.from({ length: 4 }, () => [[-1.2, 1.2]]), []],
      options: { sill: 1.45, head: 2.85, panes: 1.2 },
      rug: { x: 0, z: 1.2, radius: 1.55, color: '#7c3b33', inner: '#5d4a3c' },
      shelves: [{ at: [4.55, 1.55, 2.6], ry: -Math.PI / 2, seed: 7, scope: true }],
      posters: [{ at: [-4.55, 1.85, 2.7], ry: Math.PI / 2, colors: ['#2f6f5b', '#d8a24a', '#b84a35'] }],
      plants: [{ at: [3.95, 0, 1.75], seed: 5, tall: true, scale: 2.6, pot: '#ddd5c0' }, { at: [-3.95, 0, 1.8] }],
    },
    far: { pos: [0, 2.35, 8.4], look: [0, 1.85, -1], fov: 35 },
    approach: { pos: [0.5, 1.95, 4.2], look: [-1.7, 1.1, -0.6], fov: 35 },
    portrait: {
      far: { pos: [0, 3.4, 12.7], look: [0, 3.5, -1], fov: 60 },
      approach: { pos: [0.4, 2.1, 4.6], look: [-2.1, 1.15, -0.4], fov: 54 },
    },
    // Always back through the middle of the room, then turn.
    via: [[[-0.45, 1.6, 1.15]], [[0, 1.6, 1.0]], [[0.45, 1.6, 1.15]]],
  },
};
