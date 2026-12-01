# Rabbit God

**[Open the live portfolio](https://wenjunii.github.io/animation-portfolio/)**

A GitHub Pages portfolio for seven cues from the Rabbit God show. The browser runs the TouchDesigner fragment shaders in WebGL 2, using the saved cue settings and the full 16:3 composition.

| Cue | TouchDesigner cue |
| --- | --- |
| 09 | 2a-2-new (glitter) |
| 10 | 2b-1 (glitter) |
| 32 | 3f |
| 49 | 5f (inverted) |
| 50 | 5f copy |
| 53 | 6a (glitter) |
| 58 | 6c |

All seven cues use procedural motion and play continuously. Selecting a new cue during playback starts it from its first frame. Play can queue a start while a cue loads. **Pause** holds the current position and **Stop** cancels a pending start and returns to the first frame. The seek range expands as a cue runs. The player shows a still if WebGL 2 is unavailable.

**Enter fullscreen** renders the cue at the display’s aspect ratio with playback controls over the animation. Exiting fullscreen returns to the 16:3 panorama.
Play and Stop are above the animation on the portfolio page. In fullscreen, the controls fade during playback. Move the mouse or tap to reveal them. The controls stay visible when you pause or stop. Drag the animation to pan the view.

## Site scripts

| Script | Purpose |
| --- | --- |
| [`player.js`](player.js) | Cue selection, playback, and timeline |
| [`renderer.js`](renderer.js) | WebGL 2 shader loading and rendering |
| [`stage-controls.js`](stage-controls.js) | Fullscreen, panning, and control visibility |
| [`gallery.js`](gallery.js) | Photo and YouTube gallery |

## Shader source

- `shaders/ink-dream.frag`, `shaders/ink-brush.frag`, and `shaders/ink-radial.frag` contain the ink shaders from the [TD ImageFX Library](https://github.com/wenjunii/td-imagefx-library).
- `shaders/color-adjustment.frag` applies the show’s color pass for cue 49.
- `shaders/cues.json` contains the effective uniforms and starting phases from the active show. `renderer.js` supplies the WebGL texture and coordinate bindings.

The `glitterRate` setting gives cues 09 and 10 a separate clock for the movement of their glitter grains.

The port omits the recorded dance input. [Original cue video exports in Git history](https://github.com/wenjunii/animation-portfolio/tree/d6d8452553de972eb237efde204460f5b7b6417f/media)

## Update photos and video

Upload photos to [`media/`](media/) and edit [`media/gallery.json`](media/gallery.json).

- For each photo, enter its uploaded filename in `file` and add descriptive `alt` text and a caption.
- For each video, paste a YouTube share link into `url` and update its title and caption. The video must allow embedding.

Add or remove entries in either list to change what appears. Changes go live after they’re merged into `main`.

## Run locally

Run `python -m http.server 8000` from the repository root and open `http://localhost:8000/` in a WebGL 2 browser. Cue links such as `#cue-58` open that animation directly in the player.

## GitHub Pages

Merge a pull request into `main` to publish the site from the repository root. The HTML, shaders, and settings are served as static files. Visiting the site requires no build or TouchDesigner installation. [Deployment status](https://github.com/wenjunii/animation-portfolio/actions)

For playback script or shader updates, use a new matching `?v=` value for the player in `index.html` and the renderer import in `player.js`. Cue settings and fullscreen controls use the player’s version, and shader files use the renderer’s version. When the gallery script or stylesheet changes, update its version in `index.html`.

## License

The portfolio source code is licensed under MIT. The imported TouchDesigner shaders include their original MIT notice. [Project license](LICENSE) · [Shader license](shaders/LICENSE)
