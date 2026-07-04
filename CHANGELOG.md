# Changelog

All notable changes to this project are documented here.
The format is based on Keep a Changelog.

## [1.1.0] - 2026-07-04

### Added
- WebAudio sound effects generated entirely in code (no audio files): a blip when
  eating that grows richer and higher as the combo rises, a sparkly arpeggio for the
  golden bonus orb, and a crunchy descending crash on game over.
- Mute toggle that persists in localStorage, exposed as an on-screen SOUND button and
  bound to the M key.
- Start-screen difficulty selector (Chill / Normal / Insane) that sets the base speed
  and speed ramp; the last choice is remembered in localStorage.
- Occasional golden bonus orb worth extra points that despawns after a few seconds
  (blinking as it is about to vanish) with a distinct golden particle burst when eaten.
- Directional eyes on the snake head that face the travel direction.
- Subtle animated background: a pulsing radial glow and a breathing grid.
- Polished game-over overlay with a pop-in title and plain-text "NEW BEST!" callout.

### Changed
- Base speed and speed ramp are now driven by the selected difficulty.

## [1.0.0] - 2026-07-04

Initial release.
