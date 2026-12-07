// Boot and the one loop for PAKET TERAKHIR.
// The world advances in fixed 1/60 s steps; the renderer paints what is there.
// Screens: title, play, paused, win, lose.
//
// ?seed=N fixes the rain pattern. ?shot=hero|decision|puzzle|finale (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, finishShift, resetWorld, statusLine, stepWorld } from './world.js';
import { createRenderer } from './render.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { stageShot } from './shots.js';
import { isMuted } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

world.best = readBest();
world.muted = isMuted();
// Debug handle for automated playtests (read-only from the outside).
window.__game = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, world.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, {
    start() {
      world.screen = 'play';
      world.elapsed = 0;
      world.dawnIn = 300;
      announce('Bermain. Antar 3 paket sebelum subuh.');
    },
    restart() {
      resetWorld(world);
      world.best = readBest();
      world.screen = 'play';
      announce('Shift baru. Antar 3 paket sebelum subuh.');
    },
    resume() {
      world.screen = 'play';
      announce('Lanjut.');
    },
  });
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function syncScreen() {
    if (world.screen !== screen) {
      screen = world.screen;
      if (screen === 'win') saveBest(world.best);
      if (screen === 'lose') saveBest(world.best);
      announce(statusLine(world));
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === 'title') {
        world.screen = 'play';
        announce('Bermain. Antar 3 paket sebelum subuh.');
      } else if (screen === 'win' || screen === 'lose') {
        resetWorld(world);
        world.best = readBest();
        world.screen = 'play';
        announce('Shift baru. Antar 3 paket sebelum subuh.');
      } else if (screen === 'paused') {
        world.screen = 'play';
        announce('Lanjut.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === 'play') {
        world.screen = 'paused';
        announce('Jeda.');
      } else if (screen === 'paused') {
        world.screen = 'play';
        announce('Lanjut.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    syncScreen();
    if (world.screen === 'play') {
      while (accumulator >= STEP) {
        stepWorld(world, STEP);
        accumulator -= STEP;
        if (world.screen !== 'play') {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, world.best);
  }

  // Leaving the tab pauses a running game rather than letting dawn arrive unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.screen === 'play') {
      world.screen = 'paused';
      announce('Jeda.');
    }
  });

  announce('Paket Terakhir. Klik MULAI SHIFT atau tekan Spasi.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
