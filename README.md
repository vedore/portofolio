# Microscope Portfolio

João Vedor's interactive portfolio. You start in front of a 3D microscope,
scroll into its lens, and browse four "specimens" inside the scope: About,
Projects, Skills, and Contact. Opening one shows its full-screen detail page.

It is a frontend-only site built with React, Vite, Tailwind CSS, and Three.js
(through React Three Fiber). There is no backend, database, or router.

## Run it

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev       # development server
npm run build     # production build in dist/
npm run preview   # serve the production build
node --test       # unit tests
```

## Change it

| To change | Edit |
| --- | --- |
| Text, projects, skills, links, CV, announcement | `src/data/ScopeViewSections.data.js` |
| Hero headline and intro | `src/App.jsx` |
| Camera path | `src/config/cameraPath.js` |
| Scroll and transition timing | `src/config/scopeTiming.js` |
| Microscope materials and bench | `src/config/sceneAppearance.js` |
| Images, 3D model, PDF | `public/` |

To tune the camera by hand, put `VITE_ENABLE_ORBIT=true` in `.env.local` and
restart the dev server. This enables orbit controls.

## Track work

Tasks live in [beads](https://github.com/gastownhall/beads), a command-line
issue tracker. Install it with `brew install beads`, then:

```bash
bd ready                                  # what can be worked on now
bd create "Fix mobile nav" -t bug -p 2    # add an issue
bd close <id>                             # finish it
```

Issues stay on this machine; they are not pushed to GitHub.

## More

[AGENTS.md](AGENTS.md) covers the architecture and the rules to follow when
changing code. Licensed under [GPL-3.0](LICENSE).
