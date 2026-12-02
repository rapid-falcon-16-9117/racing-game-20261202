// Ember Ridge Grand Prix — bootstrap: canvas, game loop, and the ?shot= scenes.
// Opens the race on a 1280×960 canvas, steps the physics at a fixed 60 Hz, and draws every frame.
// With ?shot=start|race|finish in the URL the game stages that screenshot scene instead of
// waiting on the title screen, so a screenshot is a real render of the game's own code.

import { STEP, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { Race } from './game.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const input = new Input();
input.attach(canvas);
const sound = new SoundEngine();
const race = new Race(input, sound);
// Handle for headless play-tests: read lap, position, speed and screen from the console.
window.__emberRidge = { race };

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  stageShot(shotName, race);
} else {
  // A click anywhere wakes the audio graph so the engine hum can start with the race.
  canvas.addEventListener('pointerdown', () => sound.ensure(), { once: true });
}

let accumulator = 0;
let lastTime = performance.now();

/** Fixed-step loop: physics always advances in STEP slices, rendering follows. */
function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    race.step(STEP);
    accumulator -= STEP;
  }
  drawFrame(ctx, race.scene());
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
