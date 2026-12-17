# Pecking Order

A one-phone party game for 2–10 players: everyone gets a secret number from 1 to 100, names something from the
round's theme that fits it, and the group tries to line the flock up from lowest to highest.

<p>
  <img src="docs/screenshots/lineup.png" width="280" alt="Lining up the chickens on the roost">
  <img src="docs/screenshots/result.png" width="280" alt="The reveal: eggs crack from the bottom up">
</p>

## What it does

- Each round shows a theme card (for example *Superpowers: 1 = Useless, 100 = Godlike*). The phone is passed around;
  each player presses and holds an egg to see their number, which hides again on release.
- The group lines the chickens up by drag or tap-to-move, then the eggs crack from the bottom up. A chicken is
  "out of place" if it is not part of the longest run that is already in order.
- Three modes: Climb (co-operative, hearts and rungs), Hot Seat (one judge orders everyone else) and Head to Head
  (two teams, balanced egg counts for uneven splits).
- 11 round twists (one-word answers, charades, a narrow number band, flipped scale, a 60-second timer and so on), with
  explicit compatibility rules so combined twists never contradict each other.
- Saved groups ("flocks") remember which of the 400 theme cards they have played, their records, saved quotes and
  their own custom cards.
- Fully offline; the game state is saved after every action and resumes on relaunch.

## Tech

- **Vite + TypeScript**, DOM UI, all art built as SVG in code, procedural Web Audio for sound, **Capacitor 8** for iOS.
- **Pure reducer engine** (`src/engine/game.ts`): `(state, action) → state`, with no DOM, no clock and no
  `Math.random`. The seeded RNG state lives inside the game state, so a saved game resumes exactly and every round
  is reproducible in tests.
- **Scoring** (`src/engine/score.ts`): out-of-place count = n − longest increasing subsequence, with ties between
  equally long runs broken towards keeping chickens closest to their true rank.
- **Twists** (`src/engine/twists.ts`): eligibility by mode and player count, an incompatibility table, and no repeats
  within a run until every eligible twist has been used.
- **Untrusted storage** (`src/engine/validate.ts`): everything read back from storage is validated field by field;
  a malformed saved game is dropped, and flock metadata is repaired or trimmed item by item. User text is re-cleaned
  on load and only ever rendered with `textContent`.
- **Content checks** (`tests/content.test.ts`): 400 cards in 8 packs are checked for duplicates, length limits and a
  banned-word list, so content rules are enforced by tests rather than by review alone.
- Sharing (`src/services/share.ts`): a result card rendered to canvas, sent through the native share sheet on iOS
  or Web Share / clipboard on the web. No network access otherwise; strict CSP.
- Design reasoning (concepts considered, rules, modes, twists, content limits) is in [`DESIGN.md`](DESIGN.md).

## Project layout

| Path | What |
|---|---|
| `src/engine/` | Pure game logic: RNG, dealing, scoring, twists, reducer, flock metadata, save validation |
| `src/content/` | Theme cards (400, 8 packs) and the host's lines |
| `src/ui/` | Screens, the chicken SVG builder, the drag-and-drop lineup, share card |
| `src/services/` | Storage (Capacitor Preferences on iOS), audio, haptics, share, preferences |
| `tests/` | `node --test` unit tests for engine, content and save validation |
| `tools/` | End-to-end runner, icon renderer, iOS export options |
| `ios/` | Capacitor iOS project |
| `public/fonts/` | Lilita One (SIL Open Font License, see `OFL.txt`) |

## Run it

Requires Node 24+.

```bash
npm ci
npm run dev        # http://127.0.0.1:5440
npm run build      # type-check + production build into dist/
```

iOS (Xcode 26+):

```bash
npm run build && npx cap sync ios
open ios/App/App.xcodeproj
```

Set your own Apple Team ID in Xcode (Signing & Capabilities) before building to a device; `DEVELOPMENT_TEAM` is
left empty in this repository.

## Tests

```bash
npm run unit       # 35 unit tests (node --test): engine, content rules, save validation
npm test           # tsc + unit tests + end-to-end runs at 390x844, 375x667 and 430x932
```

`npm test` drives the real UI in headless Chrome through puppeteer-core and needs the dev server running
(`npm run dev`). Set `CHROME_PATH` if Chrome is not at the default macOS location.

## How it was built

Pecking Order is a personal project. It was built with an AI-directed workflow: I set the product direction, the
design rules and the acceptance tests, and Claude Code agents wrote most of the implementation under that review.

## License

Copyright (c) 2026 Onur Tatlidil. All rights reserved. The source is published for review only.

The bundled Lilita One font is licensed separately under the SIL Open Font License 1.1 (`public/fonts/OFL.txt`).
