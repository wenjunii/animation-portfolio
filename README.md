# Rabbit God

A static projection-design portfolio for seven cues from the Rabbit God show. The page uses TouchDesigner renders of the GLSL animations, with the full 16:3 composition and no audio.

| Cue | TouchDesigner cue | Clip length |
| --- | --- | --- |
| 09 | 2a-2-new (glitter) | 12 seconds |
| 10 | 2b-1 (glitter) | 12 seconds |
| 32 | 3f | 12 seconds |
| 49 | 5f (inverted) | 10 seconds |
| 50 | 5f copy | 10 seconds |
| 53 | 6a (glitter) | 12 seconds |
| 58 | 6c | 12 seconds |

Cues 49 and 50 keep their saved show durations. The other cues use short excerpts because their show durations are open-ended. Each clip starts from its own cue and presents the clean cue canvas.

## Run locally

Run `python -m http.server 8000` from the repository root and open `http://localhost:8000/`. Cue links such as `#cue-58` open that animation directly in the player.

## GitHub Pages

The site publishes directly from the `main` branch at `/`. The repository contains the site, silent H.264 MP4s, and WebP stills. No build or TouchDesigner installation is required to visit the site.
