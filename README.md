# João Vedor's Portfolio

Two interactive 3D pages with the same four sections: About, Projects, Skills,
and Contact.

- `/` (Software Engineer): four work tables. Drag to turn them, click a screen
  to go to its table, click again to open its page.
- `/bio` (Bioinformatics): a microscope. Scroll into its lens and browse the
  sections as "specimens". The glass globe on the About table leads here.

It is a frontend-only site built with React, Vite, Tailwind CSS, and Three.js
(through React Three Fiber on `/bio`). There is no backend, database, or router.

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
| `/`: name, job, title | `index.html` |
| `/`: where the tables stand, opening view | `src/soft/layout.js` |
| `/`: what is on and around each table | `src/soft/desk.js` |
| `/`: turning speed and camera flights | `src/soft/turn.js` |
| `/`: font | `src/soft/font.js` |
| `/bio`: hero headline and intro | `src/App.jsx` |
| `/bio`: camera path | `src/config/cameraPath.js` |
| `/bio`: scroll and transition timing | `src/config/scopeTiming.js` |
| `/bio`: microscope materials and bench | `src/config/sceneAppearance.js` |
| Images, 3D model, PDF | `public/` |

To tune the `/bio` camera by hand, put `VITE_ENABLE_ORBIT=true` in `.env.local` and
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
