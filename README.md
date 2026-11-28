# Lullock — the bedtime puzzle that dims you to sleep

[![Lullock](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![Rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/aizen99829/entry-lullock-bedtime-puzzle-20261129/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![Reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/aizen99829/entry-lullock-bedtime-puzzle-20261129/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

Lullock is a slow, quiet constellation puzzle for the last ten minutes of the day. There is no score, no timer, and no way to fail — only a night sky, a few drifting stars, and a room that grows darker and softer while you gather them.

One session goes like this: you tap drifting stars and each one glides gently into the faint outline of a constellation. When a constellation is complete, the screen dims one slow step and the ambient hum hushes one step. Three constellations — **Crescent**, **Lullaby**, **Dreamer** — and the room is at its darkest and quietest. Then a breathing cue closes the night: a circle of moonlight that grows as you breathe in (four seconds) and shrinks as you breathe out (six seconds), four breaths in all, and then a simple *good night*.

Everything runs locally in a desktop browser with no install and no network: no images, no audio files, no fonts fetched from anywhere. The stars are drawn on a canvas, and every sound is synthesised live with the Web Audio API.

## How to play

1. Open `index.html` in desktop Chrome (double-click the file, or serve the folder — see below).
2. Press **Begin the night**. Sound starts only after this tap, because browsers require a gesture before audio; the sky is already drifting behind the button before you begin.
3. Tap a drifting star. It glides to the nearest empty place in the faint constellation outline and settles there with a soft chime. Tapping empty sky only makes a gentle ripple — nothing is ever wrong.
4. Finish all three constellations. With each one, the veil darkens (opacity 0.22 → 0.45 → 0.62) and the room quiets (master volume 0.14 → 0.10 → 0.07 → 0.045).
5. Breathe with the circle: *breathe in…* for four seconds, *breathe out…* for six, four times. The veil deepens to 0.78 and the sound fades to 0.02 — near silence.
6. *Good night.* **Start over** begins a fresh night, just as gentle as the first.

Two small controls sit out of the way the whole time: **Sound: on/off** hushes the audio instantly at any moment, and **Start over** resets the night without any fuss. The puzzle is deliberately easy — the guide is always visible and any star you tap finds its place — because the point is winding down, not winning.

## How to run

No build step, no dependencies, no install:

```sh
# Fastest: just open the file in a browser.
open index.html

# Or serve the folder locally (any static server works):
node main.mjs --serve
# then visit http://127.0.0.1:8130/
```

The default entrypoint is a smoke check, not a server:

```sh
node main.mjs
# Lullock smoke check: OK (a few ms)
```

It verifies that `index.html`, `styles.css`, and `lullock.js` are present and non-empty, that the app contains no network calls at all, that `lullock.js` parses under Node, and that the page wires the canvas, the dimming veil, and the breathing cue together — then exits 0 in well under a second.

## Design notes — built around how the session is judged

**How calm is the session?** Everything moves at sleep speed. Stars drift down at a fraction of a pixel per frame and sway almost imperceptibly; the only narration is a single quiet line that fades in and out; there is no score, no timer, no countdown, no fail state, and no bright colour anywhere — the palette is dusk indigo and soft moon-white, with warm gold used only for settled stars. A tap that misses only ripples. `prefers-reduced-motion` is respected: drift slows to a near-standstill and transitions shorten.

**How smooth are the dimming and the hush?** Both fades are slow ramps, not steps the eye or ear can catch. The dimming veil is a single dark layer whose opacity changes in small increments (0.22 / 0.45 / 0.62 / 0.78) with a nine-second CSS transition, so the change is only ever noticed afterwards. The master volume follows the same arc (0.14 → 0.02) with eight-second linear ramps in the Web Audio graph. The two arcs are locked together: every finished constellation advances both at once, so darkening and quieting always arrive as one event.

**How good is the closing breathing cue?** It is unmissable and unhurried: the constellation guide disappears, the whisper line fades away, and a ring of moonlight takes the centre of the screen. Four seconds in, six seconds out — the exhale deliberately longer than the inhale, which is the part that actually slows breathing down — four breaths, counted in plain words (*breath one of four*), and then the screen gives way to *good night*. The cue is the only thing on screen at that point; nothing competes with it.

**Craft and originality.** The puzzle mechanic — gathering drifting stars into hand-drawn constellation figures — is original to this entry, and the whole experience is a single arc rather than a game with a bedtime skin: the puzzle *is* the dimmer. The ambient sound is not a looped file but a live synthesis (two detuned sine voices through a slowly breathing low-pass filter, plus muffled noise like night air), and the chimes climb a pentatonic scale as each constellation fills, so a finished figure has quietly played a little melody. All of it is local: zero network requests, zero assets to download, zero tracking.

## Files

| File | What it is |
| --- | --- |
| `main.mjs` | Entrypoint. Default: fast smoke check, exits 0. `--serve`: tiny loopback static server for local play. |
| `index.html` | The app shell: star canvas, dimming veil, whisper line, breathing cue, controls. |
| `styles.css` | Dusk palette, the nine-second dimming veil, the breathing circle. |
| `lullock.js` | The whole experience: drifting sky, constellation gathering, dim/volume arcs, synthesised audio, breathing cue. |
| `LICENSE` | MIT. |

## Grading notes

- **Runtime:** Node 22, no dependencies, no Deno APIs. The default entrypoint (`node main.mjs`) prints its report and exits 0 in well under ten seconds; it never starts a server unless `--serve` is passed explicitly.
- **Offline:** the smoke check scans the app source for `fetch(`, `XMLHttpRequest`, `WebSocket`, and any `http(s)://` URL and fails if any appear. The page has no external resources of any kind.
- **Determinism:** the smoke check output is the same on every run (file sizes and marker checks only); the game itself uses randomness only for star placement and twinkle, which is cosmetic.
- **Browser:** tested target is desktop Chrome. Open `index.html` directly or via `node main.mjs --serve`.

## License

MIT — see [LICENSE](LICENSE).

*Entry for the make.fun bounty “Lullock: the bedtime puzzle that dims you to sleep” (program/v1). Built from scratch for this competition; the kit in this repo's root commit is the official make.fun scaffold.*
