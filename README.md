# Neon Snake

A juicy, modern take on the classic Snake game — glowing neon visuals, particle bursts, screen shake, and a combo multiplier that rewards fast play.

![version](https://img.shields.io/badge/version-1.1.0-blue) ![tech](https://img.shields.io/badge/Canvas-2D-00f0ff) ![deps](https://img.shields.io/badge/dependencies-none-ff2bd6) ![license](https://img.shields.io/badge/license-MIT-yellow)

## Features
- **Combo system** — chain orbs quickly to multiply your score (up to x9)
- **Golden bonus orb** — grab it before it fades for a big point bonus and a golden burst
- **Difficulty selector** — Chill, Normal, or Insane sets the base speed; your last pick is remembered
- **Sound effects** — WebAudio tones generated in code (a blip on eating that gets richer as the combo climbs, and a crunchy crash on game over), with a mute toggle that persists
- **Game feel** — particle explosions, screen shake, pulsing food, gradient snake, directional eyes, animated grid glow
- **Speed ramp** — the snake accelerates the longer you survive
- **Persistent high score** via `localStorage`
- **Touch support** — swipe to steer on mobile
- Zero dependencies, single folder, runs from any static host

## Controls
| Key | Action |
|-----|--------|
| Arrow keys / WASD | Move |
| `P` | Pause |
| `Space` | Restart |
| `M` | Mute / unmute |
| Swipe | Move (touch) |

Pick a difficulty on the start screen, and use the on-screen SOUND button to toggle audio.

## Run it
Just open `index.html` in a browser. No build step, no server required.

Or with XAMPP: drop the folder in `htdocs` and visit `http://localhost/neon-snake/`.

## Built with
Vanilla JavaScript + HTML5 Canvas. No frameworks.

## License
MIT — do whatever you like.
