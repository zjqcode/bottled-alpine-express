# The Bottled Alpine Express

An interactive 360° diorama built with Three.js: a miniature snow-covered alpine
railway — station, cable car, mountain terrain and a little train — sealed inside
a glass bottle.

**Live demo:** https://zjqcode.github.io/bottled-alpine-express/

![The Bottled Alpine Express](docs/preview.png)

## What's inside

| Path | Purpose |
| --- | --- |
| `src/main.js` | Bootstrap: renderer, camera, controls, render loop, HUD wiring |
| `src/scene/createBottle.js` | Glass bottle shell, cork, refraction material |
| `src/scene/createTerrainAndCutaway.js` | Mountain terrain and the soil cutaway layers |
| `src/scene/createStationAndCableway.js` | Station building, platform, cable car |
| `src/scene/createTrainAndTracks.js` | Track spline and the train |
| `src/scene/createEnvironment.js` | Sky, fog, lighting, environment map |
| `src/scene/createSnowAndAtmosphere.js` | Snow particles and drifting motes |
| `src/textures/proceduralTextures.js` | Noise / texture generation, no external assets |
| `src/scene/audioEngine.js` | Optional ambient audio |

Everything is generated procedurally — there are no image or model files to load.

## Controls

- **Drag** — orbit the camera
- **Scroll** — zoom in / out
- **Space** — pause the animation
- Click the bottle to focus / release

## Local development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # emits a single self-contained dist/index.html
```

The build uses `vite-plugin-singlefile`, so `dist/index.html` is one ~590 kB file
that runs from any static host with no additional assets.

## Deployment

GitHub Pages serves the `gh-pages` branch, which contains the built
`dist/index.html` at its root.

```bash
npm run build
# then publish dist/ to the gh-pages branch
```

## Tech

- [Three.js](https://threejs.org/) r174
- [Vite](https://vitejs.dev/) 6
- No frameworks, no external assets, no backend
