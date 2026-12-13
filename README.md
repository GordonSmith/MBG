# MBG

A video-led portfolio preview for Mountain Bike Guy, built with React, Vite, and
TypeScript. The layout is original; the open-licensed sample media is not
MBG's work.

## Media and 3D studio

The film uses a lightweight poster and `preload="none"`: playback and video
downloads start on request, not automatically. The 3D viewer and GLB load
only after **Explore in 3D** is selected. Visitors can orbit/zoom, choose an
existing surface to edit, change its colour and finish, optionally rotate it,
and reset the original appearance. Motion is opt-in.

**Surface to edit** chooses the existing material slot that receives edits;
selecting it alone does not change the model's appearance or replace a material.
For example, choose **Fabric**, then **Coral** to recolour the display cloth.
The controls show which surface is being edited.
Choosing a swatch replaces that surface's base-colour texture with the chosen
solid colour, rather than tinting its original paint or fabric texture.
**Reset model** restores the original textures and colours. Lighting,
reflections, and glass transparency still affect the rendered shade; a shaded
3D surface will not look pixel-identical to a flat swatch.

The surface and finish dropdowns use page-rendered menus in browsers that
support customizable selects, so they work in VS Code's integrated browser.
Other browsers retain standard native select menus.

Placeholder assets are hosted locally in `public/media/`:

- **Big Buck Bunny trailer and movie-frame poster**, Blender Foundation,
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
  [Official source and attribution requirements](https://peach.blender.org/about/).
  The video is unchanged; the poster is resized, converted to JPEG, and compressed.
- **Toy Car GLB and preview**, Guido Odendahl and Eric Chadwick,
  [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
  [Khronos sample and license](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ToyCar).
  The model is unchanged; the preview is resized and compressed.

Attributions appear in the page footer and [asset credits](public/media/credits.txt).

To replace them, export the Blender model as glTF Binary (`.glb`) with named
materials, copy it and a compressed MP4/poster into `public/media/`, and update
the paths in [src/media.ts](src/media.ts). Update the sample labels, alt text,
and credits when using MBG's real work. The surface selector reads the
model's materials automatically; swatches remove the selected material's
base-colour texture while editing, without modifying the GLB file.
Keep the video short and web-compressed, and optimize model geometry/textures
before publishing.

## Live NAM audio

The **Sound studio** streams microphone/audio-interface input through
`@hpcc-js/wasm-nam-core` in an AudioWorklet. This is the published HPCC package;
`@hpcc-js/wasm-nam` is not available on npm. Its embedded WASM is downloaded
only when **Start live audio** is selected.

- Use HTTPS (GitHub Pages) or localhost and a browser with AudioWorklet support.
- Use headphones and start at low volume to avoid acoustic feedback. Connect
  a guitar through an audio interface and select that input in your browser/OS.
- Start explicitly requests microphone permission after the model initializes.
  Audio/model files stay local; nothing is recorded or uploaded.
- The built-in demo is the MIT-licensed upstream **Test LSTM** by Steven
  Atkinson, not a production-quality amp capture. [Model credits](public/audio/credits.txt)
  and the [full license](public/audio/LICENSE.txt) are included.
- Pick a local mono `.nam` file (up to 20 MB) to replace the demo. Model
  changes require stopping audio first. Invalid/unsupported models show an error.
- The audio context uses the model's sample rate (48 kHz if unspecified).
  Output starts at 10%, is clamped and compressed; the meter reports processed
  signal before the volume control. Stop releases the microphone and audio context.

## Local development

Use Node.js 22.12+ (Node 22 is specified in `.nvmrc`).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, under `/MBG/`.

```sh
npm run lint
npm test
npm run build
npm run preview
```

The build type-checks the project and writes the static site to `dist/`.
Preview serves that production build locally.

### VS Code shortcuts

After `npm ci`, open this repository in VS Code:

- **Ctrl+Shift+B** (Windows/Linux) or **Cmd+Shift+B** (macOS) starts Vite's
  dev server with file watching and hot module replacement.
- **F5** starts the same task, waits for Vite to be ready, and launches Chrome
  with the VS Code JavaScript debugger. Chrome must be installed. Set
  breakpoints in the TypeScript/TSX source files.

Both use <http://127.0.0.1:5173/MBG/>. The port is fixed, so a conflict
fails explicitly instead of launching the debugger against a different port.
If the build task is already running, F5 reuses it.
Stopping the debugger leaves the dev server running; use **Tasks: Terminate
Task** to stop it.

## GitHub Pages

1. In the repository's **Settings > Pages > Build and deployment**, set
   **Source** to **GitHub Actions**. This requires repository admin access.
2. Commit and push the project, including `package-lock.json`, to `main`.

The [workflow](.github/workflows/deploy.yml) installs locked dependencies,
lints, tests the NAM worklet, type-checks, and builds on pull requests and pushes to `main`.
Successful pushes to `main` automatically publish to GitHub Pages. Pull
requests only run CI; they do not deploy. You can also deploy `main` manually
from the Actions tab using **Run workflow**.

The published site will be at <https://GordonSmith.github.io/MBG/>.
The Vite `base` is `/MBG/` to serve assets correctly at that URL.
Update it if the repository is renamed or the site moves to a custom domain.
No deployment secrets are needed; the workflow uses GitHub's built-in token.
