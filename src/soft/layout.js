// Where the tables stand and where the opening view looks from.
export const layout = {
  // Two tables side by side, two more behind them, backs together: About, Projects, then round the right end to
  // Skills and Contact.
  desks: [{ x: -0.9, y: 0, z: 0.41, ry: 0 }, { x: 0.9, y: 0, z: 0.41, ry: 0 }, { x: 0.9, y: 0, z: -0.41, ry: Math.PI }, { x: -0.9, y: 0, z: -0.41, ry: Math.PI }],
  // Turns around the middle of what you see. The chairs stand all around, so that is the tables' own middle.
  far: { pos: [-6.44, 3.65, 6.35], look: [0, 0.62, 0], fov: 35 },
  // The same, for windows taller than they are wide.
  portrait: { pos: [-8.08, 4.52, 8.0], look: [0, 0.62, 0], fov: 48 },
};
