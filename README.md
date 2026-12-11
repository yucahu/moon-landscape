# Moon Landscape

Drive a rover across the Moon, meet twelve settlers in five settlements, and help them finish a space elevator.
Each settlement is a nod to a classic of science fiction.

Vibe coded with [Claude](https://claude.com/claude-code) and [Three.js](https://threejs.org), following a FutureSpaces
workshop by Dré Labre on December 11, 2026.

## Controls

| Key | Does |
| --- | --- |
| Click | Look around |
| W A S D | Walk, drive, climb |
| Shift / Space | Run / jump (brake in the rover, let go on the ladder) |
| E | Talk, get in or out of the rover, use the ladder |
| M / I | Big map / info |

On a phone, drag the left half of the screen to move and the right half to look.

## Run it

Needs [Node.js](https://nodejs.org) 20.19 or newer.

```
npm install   # first time only
npm run dev   # then open http://localhost:5175
```

`npm run build` makes the finished site in `dist/`, and `npm run preview` shows it at http://localhost:4175.

## Publishing

Every push to `main` builds the site and publishes it to GitHub Pages (see `.github/workflows/pages.yml`).
In the repository's Settings > Pages, the source must be "GitHub Actions" and the custom domain
`moon.lawrencenieves.com`. The site has no server, passwords or keys.

## What is where

| File | What it does |
| --- | --- |
| `src/settings.js` | Colours, sun, hills, craters, map. Start here to change things |
| `src/terrain.js` | Shapes the ground and lights it |
| `src/objects.js` | Rocks, lander, Earth, sun, stars |
| `src/people.js` | Who you can meet and everything they say |
| `src/crew.js` | Conversations and the people-met count |
| `src/sites.js` | The five settlements |
| `src/stories.js` | Signs and props that match what people say |
| `src/looking.js` | Looking around with the mouse |
| `src/rover.js` | The rover and how it drives |
| `src/kit.js` | Simple shapes used to build the models |
| `src/player.js` | Walking, jumping, looking |
| `src/map.js` | The corner map |
| `src/main.js` | Puts it all together and draws each frame |
