// SPELLFORGE bootstrap: input, the frame loop, and the deterministic ?shot=
// modes the screenshots are taken from. A shot renders one fixed frame, so the
// cover is the same every time it is taken.

import { newGame, startGame, addTile, removeTile, clearCurrent, backspace, forgeWord, nextNight, tick } from './forge.js';
import { draw } from './draw.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot') || '';

let best = 0;
try { best = Number(localStorage.getItem('spellforge-best') || 0); } catch { /* no storage */ }

let state = newGame(seed, best);

// Rack layout, kept in step with draw.js: 7 tiles of 92px, 14px gaps, centred.
const TILE = 92;
const GAP = 14;
const RACK_X0 = (1280 - (7 * TILE + 6 * GAP)) / 2;
const RACK_Y0 = 440;

function rackHit(x, y) {
  if (y < RACK_Y0 || y > RACK_Y0 + TILE) return -1;
  for (let i = 0; i < 7; i++) {
    const tx = RACK_X0 + i * (TILE + GAP);
    if (x >= tx && x <= tx + TILE) return i;
  }
  return -1;
}

function saveBest() {
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('spellforge-best', String(state.best)); } catch { /* no storage */ }
  }
}

// ---- deterministic shot states (screenshots only; normal play never uses these) ----

function seedPlay(s) {
  startGame(s);
  s.night = 3;
  s.score = 1240;
  s.heat = 64;
  s.timeLeft = 38;
  s.combo = 3;
  s.bestCombo = 4;
  s.wordsForged = 9;
  s.longest = 'FORGE';
  s.forged = [
    { word: 'FORGE', points: 96, ember: true },
    { word: 'FLAME', points: 84, ember: false },
    { word: 'EMBER', points: 78, ember: true },
    { word: 'STEEL', points: 66, ember: false },
    { word: 'HEAT', points: 42, ember: false },
    { word: 'GLOW', points: 38, ember: false },
    { word: 'SPARK', points: 58, ember: false },
    { word: 'ANVIL', points: 54, ember: false },
    { word: 'COAL', points: 30, ember: false },
  ];
  // A known rack, mid-word: S P A R K E L, the R tile burning as an ember.
  const letters = ['S', 'P', 'A', 'R', 'K', 'E', 'L'];
  s.rack = letters.map((letter, i) => ({ id: 100 + i, letter, ember: i === 3 }));
  s.current = [0, 1, 2]; // building "SPA"
  s.orders[0].done = true;
  s.orders[0].progress = s.orders[0].goal;
  s.feedback = { text: '"FORGE" FORGED — EMBER x2!  +96 PTS', kind: 'good', until: 9999 };
  s.elapsed = 23.4;
}

function seedEnd(s) {
  s.screen = 'over';
  s.endReason = 'win';
  s.night = 7;
  s.score = 4820;
  s.wordsForged = 34;
  s.longest = 'FURNACE';
  s.bestCombo = 5;
  s.elapsed = 1.2;
}

if (shot === 'play') seedPlay(state);
else if (shot === 'end') seedEnd(state);
else state.elapsed = 1.2;

// ---- input ----

function toGameCoords(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (1280 / r.width),
    y: (e.clientY - r.top) * (720 / r.height),
  };
}

canvas.addEventListener('click', (e) => {
  const { x, y } = toGameCoords(e);
  if (state.screen === 'start') { startGame(state); return; }
  if (state.screen === 'night') { nextNight(state); return; }
  if (state.screen === 'over') { state = newGame((Math.random() * 1e9) | 0, state.best); return; }
  const hit = rackHit(x, y);
  if (hit >= 0) {
    if (state.current.includes(hit)) removeTile(state, hit);
    else addTile(state, hit);
    return;
  }
  if (x >= 60 && x <= 260 && y >= 344 && y <= 374) { forgeWord(state); return; }
  if (x >= 276 && x <= 396 && y >= 344 && y <= 374) { clearCurrent(state); }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (state.screen === 'start') startGame(state);
    else if (state.screen === 'night') nextNight(state);
    else if (state.screen === 'over') state = newGame((Math.random() * 1e9) | 0, state.best);
    else forgeWord(state);
    return;
  }
  if (state.screen !== 'play') return;
  if (e.key === 'Backspace') { backspace(state); e.preventDefault(); return; }
  if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') { clearCurrent(state); return; }
  const letter = e.key.toUpperCase();
  if (/^[A-Z]$/.test(letter)) {
    for (let i = 0; i < state.rack.length; i++) {
      if (state.rack[i].letter === letter && !state.current.includes(i)) { addTile(state, i); break; }
    }
  }
});

// ---- frame loop ----

let last = performance.now();
let announced = '';
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot === '') {
    tick(state, dt);
    if (state.screen === 'over' && state.endReason) saveBest();
    draw(state, ctx);
    const line = state.screen === 'play'
      ? `Night ${state.night} of 7. Score ${state.score}. Heat ${Math.round(state.heat)} percent. ${Math.ceil(state.timeLeft)} seconds left.`
      : state.screen;
    if (line !== announced) { statusEl.textContent = line; announced = line; }
    requestAnimationFrame(frame);
  }
}

if (shot === '') {
  requestAnimationFrame(frame);
} else {
  // One fixed frame: the screenshot is the same every time.
  draw(state, ctx);
}

// For local debugging and the shot script: the live state, read-only-ish.
window.__spellforge = () => state;
