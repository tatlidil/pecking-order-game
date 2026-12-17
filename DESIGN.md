# Pecking Order — design

> **Get a secret number. Say something that fits it. Line up the flock.**

One phone, 2–10 players, ages 13+, offline. English. Every design choice and the reason for it is recorded here.

## 1. The brief
- A meetup game in the Spot On style (polished, one phone, iOS via Capacitor), but clearly different from Spot On
  (solo precision mini-games), Who, Me? (word imposter) and Garlicville (vampire/werewolf).
- It must not feel boring at the second meetup. 13+ is fine. English. No ads, no purchases, no data collected.

## 2. Concepts considered
Scored 1–5. **Fun** = laughter and table talk with a group. **Replay** = still fresh at the 2nd and 10th meetup.
**Diff** = distance from Spot On / Who, Me? / Garlicville. **Feas** = offline, one phone, buildable to Spot On quality.
**Risk** = originality and content safety (5 = safest: not a clone, no objectionable content). **Share** = shareable moments.

| # | Concept | Fun | Replay | Diff | Feas | Risk | Share | Total |
|---|---|---|---|---|---|---|---|---|
| 1 | **Secret-number lineup**: everyone gets a hidden 1–100, names a thing from a theme that fits their number, the group lines itself up (co-op climb, hot seat, teams) | 5 | 5 | 5 | 5 | 4 | 4 | **28** |
| 2 | Sketch telephone, pass-and-play (write → draw → guess → draw …), chain revealed at the end | 5 | 5 | 3 | 3 | 3 | 5 | 24 |
| 3 | Bid-to-name: "I can name 9 cheeses in 30 s", highest bidder must prove it | 4 | 4 | 5 | 5 | 4 | 2 | 24 |
| 4 | Physical sensor party games (pass the phone without spilling virtual water, steady hand, quick grab) | 4 | 2 | 2 | 4 | 4 | 4 | 20 |
| 5 | Estimation betting (Wits & Wagers style): everyone guesses a number fact, bet on the closest guess | 4 | 3 | 4 | 4 | 4 | 2 | 21 |
| 6 | Ambient secret missions for the whole evening ("make someone say *banana*"), accuse to score | 4 | 4 | 4 | 5 | 2 | 2 | 21 |
| 7 | Asymmetric co-op lock: each player privately sees part of a procedural puzzle, the table solves it by talking | 3 | 5 | 5 | 3 | 4 | 2 | 22 |
| 8 | Constraint Pictionary (one line, eyes closed, canvas spins) | 4 | 3 | 2 | 4 | 3 | 4 | 20 |
| 9 | Pass-the-bomb word hot potato | 4 | 2 | 4 | 5 | 1 | 2 | 18 |
| 10 | "Most likely to" group voting | 3 | 1 | 3 | 5 | 2 | 3 | 17 |
| 11 | Herd mind: answer a question, score by matching the majority | 4 | 3 | 4 | 3 | 4 | 2 | 20 |
| 12 | Reverse singing / hum-to-guess with the microphone | 5 | 3 | 5 | 3 | 2 | 5 | 23 |

### Why #1 won
- **The content is made by the players every time.** The phone supplies a theme and secret numbers; the jokes come
  from what people say ("a toaster that only toasts one side is a 12 on *Inventions*"). The same card played by a
  different group, or the same group a month later, gives a different evening. This is the strongest answer to "not
  boring at the second meetup": the board games this is built around (the ito / Top Ten family) are long-running party
  hits for exactly that reason.
- **Talk is the game.** Arguments ("invisibility is NOT a 95") produce laughter and table talk, which every other
  concept gets only some of the time.
- **Clearly different** from my other party games: no precision skill (Spot On), no lying or hidden roles
  (Who, Me?, Garlicville). The default mode is co-operative, so mixed groups (quiet + loud friends) all win together.
- **Fully offline, one phone.** The phone deals secrets (pass and peek), keeps the theme deck, the twists, the hearts,
  the lineup and the dramatic reveal. Everything else happens out loud.
- **Original.** Generic mechanic, original content, art and code. Apps named Wavelength/Spectrum exist, but
  they use a single psychic clue and a dial; nothing we found does the full secret-number lineup with a co-op climb,
  twists and a group record book.

### Why the others lost
- **#2 Sketch telephone:** great reveal, but with one phone the other players wait while each person draws in secret;
  drawing also brushes against Spot On (circle/square drawing); clones of telephone-drawing apps exist.
- **#3 Bid-to-name:** fun, but the phone only keeps time; judging is human, so the app adds little.
- **#4 Sensor games:** short shelf life once each mini-game is known; skill-based like Spot On.
- **#5 Estimation:** needs hundreds of exact facts; one wrong fact ruins trust; less laughter.
- **#6 Secret missions:** the app would mostly be a list, hard to referee.
- **#7 Asymmetric lock:** clever, procedural, but more puzzle than party; quieter tables.
- **#8 Pictionary:** crowded genre; drawing again.
- **#9 Pass the bomb:** many near-identical apps already exist.
- **#10 Most likely to:** wears out fast, drifts into roasting real people.
- **#11 Herd mind:** pass-and-play typing of every answer is slow.
- **#12 Reverse singing:** strong, but microphone permission and many existing apps; songs drag in music copyright.

## 3. Name
**Pecking Order.** Lining up from lowest to highest is literally a pecking order; it gives an instant, ownable look
(a rowdy flock of cartoon chickens on a roost) and a vocabulary for the whole game: you *crack* your egg to see your
number, you *squawk* your answer, you *line up the roost*, a perfect lineup is a *Perfect Roost*.
- Name check (iTunes Search API, 2026-11-05): no game named Pecking Order. Two small non-game apps use it with a
  suffix, so the full title is **"Pecking Order: Line Up Party"** and the home-screen name is **"Pecking Order"**.
- Other names checked: Numbskulls (free on the store, but too close to the publisher "Numskull Games"), Ranky Panky
  (free, innuendo), Hundredish (free, flat), Rankle (taken), Read the Room (taken), Rule the Roost (taken),
  Hunch Bunch (free, says nothing about ordering).
- Bundle ID `com.tatlidil.peckingorder`.

## 4. Core loop (one round ≈ 2–3 minutes)
1. **Theme card.** e.g. *Superpowers — 1 = Useless · 100 = Godlike*, plus this round's twist if any.
2. **Crack your egg (deal).** The phone is passed around. "Pass to MAYA" → Maya presses and holds the egg; it cracks
   and shows her number; letting go hides it. Numbers are unique, 1–100.
3. **Squawk (talk).** The phone sits in the middle showing the theme. A random player starts; everyone names one thing
   from the theme that fits their number. Free table talk. Optional: tap your chicken to jot your answer (a few words),
   which shows up in the reveal and can be saved to the Book.
4. **Line up the roost.** Drag the chickens into order, lowest at the bottom, highest at the top (tap-to-move works
   too). Lock it in.
5. **Reveal.** Eggs crack from the bottom up with a drumroll. A chicken that is out of place gets feathers knocked off.
6. **Result.** "Out of place" = the fewest chickens you would have to remove so the rest are in order
   (n − longest increasing run). Mode-specific scoring follows.

## 5. Modes
### Climb (co-op, 2–10) — the main mode
- The flock climbs rungs. Start with 3 hearts (max 5). Each chicken out of place costs 1 heart. A Perfect Roost with
  at least 3 eggs gives a heart back.
- Rung 1 has no twist. From rung 2 every round has one twist; from rung 6, two twists that combine safely.
- Small groups get more eggs so the lineup stays interesting: 2 players → 3 eggs each, 3 players → 2 eggs each.
- The run ends when the hearts run out. Score = highest rung cleared. The flock's best climb is saved.

### Hot Seat (versus, 3–10)
- Each round one player is the **Judge**: no egg. Everybody else cracks an egg and squawks; the Judge alone lines them
  up while the others keep a straight face (no hints!).
- Every chicken that ends up in place scores 1 point for itself and 1 point for the Judge. A Perfect Roost gives the
  Judge +2.
- Everybody judges once (or twice: setting). Highest total wins; ties share the podium.

### Head to Head (teams, 4–10)
- Two teams (auto-split, editable). Teams alternate rounds on fresh themes; the playing team cracks, squawks and lines
  up; the other team may heckle but may not lie about rules.
- Both teams always play with the same number of eggs (the larger of the two teams' natural counts, spread evenly and
  rotating through the team), so an odd split like 4 v 3 is fair.
- Score per round = chickens in place; Perfect Roost +2. 3 or 5 rounds each. Most points wins.

## 6. Twists (round modifiers)
| id | Name | Rule | Notes |
|---|---|---|---|
| double | Double Yolk | Everyone gets two eggs and gives two answers. | only when players ≤ 5 and not already multi-egg |
| charades | Charades | Act your answer out. No words, no sounds. | |
| oneword | One Word | Answers must be a single word. | |
| tight | Tight Squeeze | All numbers fall inside a narrow band; the phone shows the band. | band 35 wide, never with Open Egg |
| silent | Silent Roost | Once you start lining up, nobody talks. | |
| timer | Ticking Egg | You have 60 seconds to line up. | timer pauses if the app goes to the background |
| open | Open Egg | One random egg is shown to everyone before anyone squawks. | in Hot Seat it is never the Judge's |
| flip | Topsy-Turvy | The scale is flipped: 1 means what 100 usually means. | lineup still goes low→high |
| noises | Sound Effects Only | Answer only with sounds. | |
| famous | Celebrity Chicken | Your answer must be a famous person or character. | |
| captain | Captain Peck | One random player lines up the roost alone. Everyone else stays silent. | Climb and Head to Head only |

Twists never repeat inside a run until all eligible ones have been used. Incompatible pairs: charades+noises,
charades+oneword, charades+famous, noises+oneword, noises+famous, silent+captain, tight+open; Double Yolk only pairs
with Silent Roost, Ticking Egg and Topsy-Turvy. A round never costs more hearts than the flock has.

## 7. Flocks and the Book (meta that changes play)
- A **Flock** is a saved group (name + chickens). Each chicken gets a color and a hat. Flocks remember:
  - **Themes already played**, so the deck never repeats for that flock until every enabled card is used.
  - **Records:** best climb, perfect roosts, rounds played, Hot Seat wins per chicken, "most readable" chicken
    (in place most often), "wildcard" chicken (out of place most often).
  - **The Book:** quotes saved after a round ("MAYA · 97 on *Superpowers*: rewinding 10 seconds").
- **Custom themes:** a flock can write its own theme cards (title + low + high). They join that flock's deck. This turns
  the group's inside jokes into future rounds.
- Card packs can be switched on/off per game (8 packs, 400 cards). No locks, no unlocks, no purchases: every pack and
  mode is available from the first launch (no hidden or disabled features).

## 8. Content
- 400 theme cards in 8 packs (`src/content/themes.ts`): Barnyard Classics 70, Snack Attack 45, Screen Time 45,
  Hot Takes 50, Spicy Coop 50, Deep End 40, Fowl Play 50, Nerd Nest 50. A typical night uses 6–12 cards, so a weekly
  group goes 30+ meetups before a repeat even with only the default packs.
- Host lines (the Rooster's quips for every result band, deal, reveal) in `src/content/lines.ts`.
- Rules for cards: a category of nameable things; easy answers exist at 1, 50 and 100; opinion scales preferred.
- Content limits (13+): no sexual content or innuendo, no alcohol/drugs/gambling, no hate or group stereotypes, no real
  people or brands, no realistic violence or self-harm. Mild crude/gross-out humor and spooky/cartoon-villain themes are
  in. Checked by `tests/content.test.ts` (banned word list, length limits, duplicates).

## 9. Look, sound, tone
- **Look:** "barnyard after dark". Deep plum-night background (`#2A1433`), straw yellow (`#FFC93C`), barn red
  (`#E8434F`), egg white cards (`#FFF6E8`), ink `#1C0F24`. Bold cartoon chickens built from SVG shapes in code, each
  with a color and one of 12 hats (crown, shades, mohawk, beanie, bandana, top hat, chef hat, party hat, cowboy hat,
  headphones, bow, halo). Numbers are big and chunky.
- **Type:** Lilita One (OFL, bundled) for headings and numbers; the iOS system font for body text, which follows
  Dynamic Type (`-apple-system-body`), clamped so layouts never break. Extra in-app text size setting.
- **Motion:** eggs wobble, crack and pop; chickens hop into place; out-of-place chickens shake and lose feathers.
  `prefers-reduced-motion` and the in-app setting tone it down.
- **Sound:** procedural Web Audio, no files: clucks, egg crack, drumroll, ding per correct chicken, "bwamp" for a
  mistake, fanfare for a Perfect Roost, a short banjo-and-kick menu loop. Sound, music and haptics toggles.
- **Tone:** a cheeky game-show Rooster host. Teasing the flock, never a player's looks or identity.

## 10. Tech and rules of the product
- Vite + TypeScript + Capacitor 8 (iOS), same pipeline as Spot On. DOM UI (no canvas needed), SVG art.
- `src/engine/` is pure TypeScript (no DOM): seeded RNG, dealing, scoring, twists, the game reducer, save validation.
  Unit-tested with `node --test`.
- The whole game state is one serializable object; it is saved after every action (Capacitor Preferences on iOS) and
  restored on launch ("Continue the game?"). Loaded data is validated field by field; anything invalid is dropped.
- The screen stays awake while the app is open (party table use).
- Security: no network at all, no analytics, no accounts, strict CSP, user text only via `textContent`, no remote code,
  minimal Capacitor config. Privacy label "Data Not Collected".

## 11. Session length and counts
- Players 2–10 (best 4–8). A round 2–3 min. A Climb night 15–40 min. Hot Seat: one judge rotation ≈ 15 min for 6.
