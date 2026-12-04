// SPELLFORGE game logic: pure state, no DOM and no canvas. The screen layer in
// main.js calls these functions and draw.js renders the state they return.
// One game: 7 nights. Each night lasts 60 seconds; forge words from the 7-tile
// rack to fill the furnace heat gauge to 100 before the timer runs out. Ember
// tiles pay double but burn out when used. Three orders per night pay bonus
// points and heat. Survive all 7 nights to become MASTER SMITH.

import { LETTER_VALUES, WORDS, drawTiles, isWord } from './words.js';

export const NIGHTS = 7;
export const NIGHT_SECONDS = 60;
const VOWELS = 'AEIOU';

// Deterministic random: mulberry32, so a ?seed= shot always renders the same game.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextTileId = 1;

function makeTile(letter, rng) {
  return { id: nextTileId++, letter, ember: rng() < 0.18 };
}

// A rack always holds at least 2 vowels, so the player can always build a word.
function freshRack(rng) {
  const letters = drawTiles(rng, 7);
  const vowels = letters.filter((l) => VOWELS.includes(l)).length;
  if (vowels < 2) {
    for (let i = 0; i < letters.length && vowels < 2; i++) {
      if (!VOWELS.includes(letters[i])) {
        letters[i] = VOWELS[Math.floor(rng() * VOWELS.length)];
      }
    }
  }
  return letters.map((letter) => makeTile(letter, rng));
}

const ORDER_KINDS = ['len', 'ember', 'start', 'contains', 'count', 'combo'];

function makeOrder(state, used) {
  const rng = state.rng;
  const kinds = ORDER_KINDS.filter((k) => !used.includes(k));
  const kind = kinds[Math.floor(rng() * kinds.length)];
  used.push(kind);
  const rackLetters = state.rack.map((t) => t.letter);
  if (kind === 'len') {
    const n = Math.min(4 + Math.floor(state.night / 2), 6);
    return { id: nextTileId++, kind, n, text: `FORGE A ${n}+ LETTER WORD`, progress: 0, goal: 1, reward: 150, heat: 20, done: false };
  }
  if (kind === 'ember') {
    return { id: nextTileId++, kind, text: 'USE AN EMBER LETTER', progress: 0, goal: 1, reward: 200, heat: 25, done: false };
  }
  if (kind === 'start') {
    const l = rackLetters[Math.floor(rng() * rackLetters.length)];
    return { id: nextTileId++, kind, letter: l, text: `START A WORD WITH ${l}`, progress: 0, goal: 1, reward: 150, heat: 20, done: false };
  }
  if (kind === 'contains') {
    const l = rackLetters[Math.floor(rng() * rackLetters.length)];
    return { id: nextTileId++, kind, letter: l, text: `USE THE LETTER ${l}`, progress: 0, goal: 1, reward: 150, heat: 20, done: false };
  }
  if (kind === 'count') {
    const n = 2 + Math.min(state.night, 3);
    return { id: nextTileId++, kind, n, text: `FORGE ${n} WORDS THIS NIGHT`, progress: 0, goal: n, reward: 200, heat: 25, done: false };
  }
  const n = Math.min(2 + Math.floor(state.night / 3), 4);
  return { id: nextTileId++, kind, n, text: `CHAIN A x${n} COMBO`, progress: 0, goal: n, reward: 250, heat: 30, done: false };
}

export function newGame(seed, best) {
  const rng = mulberry32(seed);
  const state = {
    screen: 'start', seed, rng, best: best || 0,
    night: 1, score: 0, heat: 30, timeLeft: NIGHT_SECONDS,
    rack: [], current: [], forged: [], orders: [],
    combo: 0, bestCombo: 0, wordsForged: 0, longest: '',
    feedback: { text: '', kind: '', until: 0 },
    nightBonus: 0, endReason: '', startedAt: 0, elapsed: 0,
    flashes: [], floaters: [],
  };
  state.rack = freshRack(rng);
  const used = [];
  state.orders = [makeOrder(state, used), makeOrder(state, used), makeOrder(state, used)];
  return state;
}

export function startGame(state) {
  state.screen = 'play';
  state.startedAt = Date.now();
}

export function currentWord(state) {
  return state.current.map((i) => state.rack[i].letter).join('');
}

function say(state, text, kind) {
  state.feedback = { text, kind, until: state.elapsed + 2.2 };
}

function addHeat(state, amount) {
  state.heat = Math.min(100, state.heat + amount);
}

function checkOrders(state, word, usedEmber) {
  const fresh = [];
  for (const o of state.orders) {
    if (o.done) continue;
    let hit = false;
    if (o.kind === 'len') hit = word.length >= o.n;
    else if (o.kind === 'ember') hit = usedEmber;
    else if (o.kind === 'start') hit = word[0] === o.letter;
    else if (o.kind === 'contains') hit = word.includes(o.letter);
    else if (o.kind === 'count') { o.progress += 1; hit = o.progress >= o.goal; }
    else if (o.kind === 'combo') { o.progress = state.combo; hit = state.combo >= o.n; }
    if (hit) {
      o.done = true;
      state.score += o.reward;
      addHeat(state, o.heat);
      say(state, `ORDER DONE  +${o.reward} PTS  +${o.heat} HEAT`, 'good');
      state.floaters.push({ text: `+${o.reward}`, x: 640, y: 300, until: state.elapsed + 1.4 });
    }
  }
  // Replace finished orders so there are always 3 live ones.
  const used = state.orders.map((o) => o.kind);
  state.orders = state.orders.map((o) => (o.done ? makeOrder(state, used) : o));
}

export function addTile(state, rackIndex) {
  if (state.screen !== 'play') return;
  if (state.current.includes(rackIndex)) return;
  if (state.current.length >= 8) return;
  state.current.push(rackIndex);
}

export function removeTile(state, rackIndex) {
  const at = state.current.indexOf(rackIndex);
  if (at >= 0) state.current.splice(at, 1);
}

export function clearCurrent(state) {
  state.current = [];
}

export function backspace(state) {
  state.current.pop();
}

export function forgeWord(state) {
  if (state.screen !== 'play') return;
  const word = currentWord(state);
  if (word.length < 3) { say(state, 'TOO SHORT — FORGE 3+ LETTERS', 'bad'); state.combo = 0; return; }
  if (!isWord(word)) {
    say(state, `"${word}" IS NOT A WORD`, 'bad');
    state.combo = 0;
    state.flashes.push({ kind: 'bad', until: state.elapsed + 0.4 });
    state.current = [];
    return;
  }
  const usedEmber = state.current.some((i) => state.rack[i].ember);
  const base = word.split('').reduce((s, l) => s + LETTER_VALUES[l], 0) + 5 * word.length;
  const lenMult = word.length >= 6 ? 2 : word.length >= 5 ? 1.5 : 1;
  const emberMult = usedEmber ? 2 : 1;
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  const comboMult = Math.min(1 + 0.25 * (state.combo - 1), 3);
  const points = Math.round(base * lenMult * emberMult * comboMult);
  state.score += points;
  state.wordsForged += 1;
  if (word.length > state.longest.length) state.longest = word;
  state.forged.unshift({ word, points, ember: usedEmber });
  if (state.forged.length > 10) state.forged.pop();
  addHeat(state, word.length * 6);
  state.floaters.push({ text: `+${points}`, x: 640, y: 300, until: state.elapsed + 1.4 });
  say(state, usedEmber
    ? `"${word}" FORGED — EMBER x2!  +${points} PTS`
    : `"${word}" FORGED  +${points} PTS`, 'good');
  checkOrders(state, word, usedEmber);
  // Refill the used tiles; ember tiles burn out and are gone for good.
  const kept = [];
  const spent = [];
  state.rack.forEach((t, i) => { if (state.current.includes(i)) spent.push(i); else kept.push(t); });
  const fresh = drawTiles(state.rng, spent.length).map((letter) => makeTile(letter, state.rng));
  state.rack = [...kept, ...fresh];
  // Keep the rack vowel-safe after a refill.
  const vowels = state.rack.filter((t) => VOWELS.includes(t.letter)).length;
  if (vowels < 2) {
    for (const t of state.rack) {
      if (!VOWELS.includes(t.letter)) { t.letter = VOWELS[Math.floor(state.rng() * VOWELS.length)]; break; }
    }
  }
  state.current = [];
  if (state.heat >= 100) completeNight(state);
}

function completeNight(state) {
  const bonus = 100 + Math.round(state.timeLeft) * 10;
  state.score += bonus;
  state.nightBonus = bonus;
  if (state.night >= NIGHTS) {
    state.screen = 'over';
    state.endReason = 'win';
  } else {
    state.screen = 'night';
    state.nightCompleteAt = state.elapsed;
  }
}

export function nextNight(state) {
  state.night += 1;
  state.heat = 30;
  state.timeLeft = NIGHT_SECONDS;
  state.combo = 0;
  state.current = [];
  state.forged = [];
  const used = [];
  state.orders = [makeOrder(state, used), makeOrder(state, used), makeOrder(state, used)];
  state.rack = freshRack(state.rng);
  state.screen = 'play';
  say(state, `NIGHT ${state.night} — THE FURNACE HUNGERS`, 'good');
}

// One frame of time: heat decay + timer. Returns nothing; screens change in place.
export function tick(state, dt) {
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  state.timeLeft -= dt;
  const decay = 0.9 + 0.25 * (state.night - 1);
  state.heat = Math.max(0, state.heat - decay * dt);
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = 'over';
    state.endReason = 'cold';
  }
}

export function nightStats(state) {
  return {
    night: state.night, score: state.score, best: Math.max(state.best, state.score),
    words: state.wordsForged, longest: state.longest || '—', bestCombo: state.bestCombo,
  };
}
