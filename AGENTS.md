# AGENTS.md

João Vedor's frontend-only portfolio, two HTML pages built by Vite:

- `/` (`index.html`, `src/soft/`): four tables in plain Three.js, turned by
  dragging and entered by clicking.
- `/bio` (`bio/index.html`, `src/main.jsx`): a scroll-driven microscope scene in
  React that leads into a circular "scope" carousel with detail pages.

See `README.md` for setup and where to edit content.

React 19 (plain JavaScript), Vite 7, Tailwind CSS 3, React Three Fiber/Drei, npm.
There is no backend, router, lint, typecheck, CI, or deployment config. Do not
invent them.

## Verify changes

```bash
npm run build
node --test
```

Both must pass after source changes. For interaction work, also check by hand on
desktop and mobile. `/`: dragging, table clicks, menu, Back, arrow keys, Escape,
globe, and opening/closing a page. `/bio`: hero, scrolling, direct navigation,
arrow keys, scope arrows, scroll meter, and opening/closing a detail page.

## How `/` works

1. `src/soft/main.js` builds the scene, draws it, and handles pointer, keyboard,
   and menu. It draws only when something changes.
2. `turn.js` is the camera; `stops.js` works out where it rests from `layout.js`.
3. `desk.js` says what is on each table, `real.js` makes the shapes, and
   `screens.js` paints the monitors.
4. The second click on a screen lazy-loads `pages.jsx`, which shows the same
   `SectionPage` as `/bio`.

## How `/bio` works

1. `src/App.jsx` owns the scroll container, hero, keyboard navigation, and modal
   state. The body does not scroll; the container does.
2. `useScrollProgress` turns container scroll into one smoothed progress value.
3. `useScopeProgress` derives phases, fades, lens entry, and scope progress.
   `useScrollNavigation` maps UI actions back to `scrollTop` and snaps the scope
   to a specimen when scrolling stops.
4. `Scene` renders the microscope. `ScrollCamera` moves the camera,
   `LensTransition` darkens the view, then `ScopeView` takes over.
5. Opening a card lazy-loads `SectionPage`, which picks a layout from
   `section.layout`.

Pure math lives in `src/utils/`, with tests beside it.

## Where things belong

- Portfolio content: `src/data/ScopeViewSections.data.js`. Treat names, links,
  contact details, and biography as facts; confirm before changing them. Asset
  paths start with `/`.
- Camera positions: `src/config/cameraPath.js`.
- Scroll, fade, and modal timing: `src/config/scopeTiming.js`. Never duplicate
  these values locally.
- Microscope surfaces and bench size: `src/config/sceneAppearance.js`.
- Detail-page motion: `section-pages/DetailPageElements.jsx` and `src/index.css`.
- A new section needs data first; add a layout and `SectionPage` case only if
  `DefaultSectionPage` does not fit.

## Rules

- Do not commit `dist/`, `node_modules/`, or `.env*`.

For `/`:

- Without WebGL2 it sends the visitor to `/bio/`, which has a fallback.
- Chairs share no material with the tables: the name covers chairs, not tables.
- Keep keyboard support, `prefers-reduced-motion`, and the DPR limits.

For `/bio`:

- Scroll through `scrollContainerRef`, never `window.scrollTo`.
- Keep `frameloop="demand"`. Anything animated must call `invalidate()` while it
  needs frames.
- Keep the DPR limits (1.5 desktop, 1 mobile) and no shadow map on mobile.
  Desktop shadows are baked once; re-bake if geometry or lights start moving.
- Scene themes are `warm` and `cold`. They alternate on a timer that stops for
  hidden tabs and reduced motion.
- `MicroscopeModel` matches materials in `microscope.glb` by name. Check those
  names before replacing the model.
- Keep the plain-background fallback for browsers without WebGL2.
- Keep `ScopeView`'s memo comparison and quantized progress.
- Keep keyboard support (arrows/Space change phase, Escape closes a page, the
  meter is a slider), visible focus styles, and `prefers-reduced-motion`.
- `VITE_ENABLE_ORBIT=true` swaps `ScrollCamera` for `CameraTuner`. It is the only
  environment variable. Outside that mode, `c` logs the camera position.

Timing is coupled: changing `cameraPath.js`, `scopeTiming.js`, `ScrollCamera`,
`LensTransition`, `ScopeView`, or the scroll hooks usually shifts the others, so
recheck the whole journey.

## Task tracking (beads)

Track multi-step or follow-up work with `bd`, not Markdown TODO lists. Skip it
for small one-off edits. If `bd` is not installed, say so and carry on.

```bash
bd ready                                   # unblocked work
bd create "Title" -t task -p 2 -d "Why"    # types: task, bug, feature, epic
bd update <id> --claim                     # start
bd close <id> --reason "What changed"      # finish
```

- `bd prime` prints the full workflow. Avoid `bd edit`; it opens an editor.
- The database in `.beads/embeddeddolt/` is git-ignored. Commit the other
  `.beads/` files.
- The GitHub repo is public, so `dolt.local-only` is on to keep issues private.
  Do not turn it off or run `bd dolt push` unless asked.
- Commit or push only when asked.
