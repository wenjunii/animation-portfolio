# Rabbit God

A GitHub Pages portfolio for seven cues from the Rabbit God show. The browser runs the TouchDesigner fragment shaders in WebGL 2, using the saved cue settings and the full 16:3 composition.

| Cue | TouchDesigner cue | Playback length |
| --- | --- | --- |
| 09 | 2a-2-new (glitter) | 12 seconds |
| 10 | 2b-1 (glitter) | 12 seconds |
| 32 | 3f | 12 seconds |
| 49 | 5f (inverted) | 10 seconds |
| 50 | 5f copy | 10 seconds |
| 53 | 6a (glitter) | 12 seconds |
| 58 | 6c | 12 seconds |

Cues 49 and 50 keep their saved show durations. The other cues run for 12 seconds per playback. All seven cues use procedural motion. The player shows a still if WebGL 2 is unavailable.

## Shader source

- `shaders/ink-dream.frag`, `shaders/ink-brush.frag`, and `shaders/ink-radial.frag` contain the ink shaders from the [TD ImageFX Library](https://github.com/wenjunii/td-imagefx-library).
- `shaders/color-adjustment.frag` applies the show’s color pass for cue 49.
- `shaders/cues.json` contains the effective uniforms and starting phases from the active show. `renderer.js` supplies the WebGL texture and coordinate bindings.

The port omits the recorded dance input. The original cue exports are retained under `media/` as reference files.

## Run locally

Run `python -m http.server 8000` from the repository root and open `http://localhost:8000/` in a WebGL 2 browser. Cue links such as `#cue-58` open that animation directly in the player.

## GitHub Pages

The site publishes directly from the `main` branch at `/`. The HTML, shaders, and settings are served as static files. Visiting the site requires no build or TouchDesigner installation.
