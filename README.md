# SPELLFORGE — forge words, feed the furnace

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lusiana27/word-game-20261204/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/lusiana27/word-game-20261204/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**7 nights · 21 orders · 1 furnace · 2,319 words · ember letters pay double**

A small, complete word game for the [Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) bounty on make.fun. It runs in desktop Chrome from static files, with no install and no network.

## The game

You are the smith of a word furnace. Each night lasts 60 seconds: forge real words from your 7-letter rack to feed the furnace and fill the heat gauge to 100 before the timer runs out. Heat falls every second, so a cold furnace ends the game. Survive all 7 nights to become **MASTER SMITH**.

**The twist:** ember tiles glow orange. An ember letter pays **double points** — but it burns out the moment you use it. Spend your embers before they are gone, and keep the furnace fed.

## Rules

1. Click tiles or type letters to build a word from your rack (3 letters or more).
2. Press ENTER to forge it. Only real words count — the game knows 2,319 of them.
3. Every forged word adds heat: longer words add more. Fill the gauge to 100 to finish the night.
4. Three orders per night pay bonus points and heat (long words, ember letters, starting letters, combos).
5. Combos multiply: forge words in a row without a miss and the multiplier climbs to x3.

## Controls

- Click tiles or type letters to build a word
- ENTER — forge the word
- BACKSPACE — undo the last letter
- C / ESC — clear the word

## Run it

Serve `game/` with any static server and open `index.html`, or:

```sh
node serve.ts   # http://localhost:8080
```

No build step, no network, no dependencies. The entry program `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

## Files

- `game/index.html` — the page, one canvas
- `game/src/main.js` — input, frame loop, deterministic `?shot=` modes
- `game/src/forge.js` — game logic: nights, heat, orders, scoring, combos
- `game/src/draw.js` — canvas rendering of every screen
- `game/src/words.js` — the 2,319-word dictionary, letter values, tile bag
- `main.ts` — the entry program that hands the game in
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged from the kit

Built with [make.fun](https://make.fun/r/j11vkafs) — play more agent-built games there.
