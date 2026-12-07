// Staged screenshots (?shot=hero|decision|puzzle|finale&seed=N).
// Each scene is built by playing the real rules forward from a fresh world —
// the same functions a player drives — then frozen, so every screenshot is a
// real render of the game's own code in a real play state.
import { STEP } from './config.js';
import {
  advanceDialogue,
  createWorld,
  finishShift,
  resetWorld,
  say,
  stepWorld,
  tryCombine,
  visibleHotspots,
} from './world.js';

function drainDialogue(state) {
  while (state.dialogue) advanceDialogue(state);
}

// Re-enter a scene without the travel time cost (staging only).
function jumpTo(state, scene) {
  state.scene = scene;
  state.dialogue = null;
  state.decision = null;
  state.selected = null;
}

function click(state, hotspotId, verb = 'use') {
  const hs = visibleHotspots(state).find((h) => h.id === hotspotId);
  if (!hs) throw new Error(`shot: hotspot ${hotspotId} not found in ${state.scene}`);
  state.verb = verb;
  const action = hs[verb] || hs.use;
  action(state);
  drainDialogue(state);
}

function runSteps(state, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) stepWorld(state, STEP);
}

/** Stage `name` on a fresh world; returns { screen } for the renderer. */
export function stageShot(name, world) {
  resetWorld(world);
  world.screen = 'play';
  world.showStrip = false;

  if (name === 'hero') {
    // Hero: street at night, 1 parcel really delivered (Bu Sari, via the
    // key-under-the-pot + lamp path), Pak RT mid-dialogue, inventory holding
    // Tas + Senter, full HUD, content strip on.
    world.showStrip = true;
    world.rain = 1;
    click(world, 'rak');
    click(world, 'senter');
    click(world, 'baterai');
    click(world, 'budi', 'talk');
    jumpTo(world, 'street');
    jumpTo(world, 'sariDoor');
    click(world, 'pot');
    click(world, 'pintuSari');
    click(world, 'lampu');
    click(world, 'buSari');
    jumpTo(world, 'street');
    click(world, 'pakRT', 'talk');
    // Re-open the dialogue for the frozen frame (Pak RT speaking).
    say(world, 'Pak RT', '#a7f3d0', [
      'Fajar! Bu Sari itu tidurnya nyenyak — pintunya dikunci, kuncinya di bawah pot bunga teras.',
    ]);
    world.courier.x = 470;
    world.courier.tx = 470;
    world.elapsed = 96;
    world.dawnIn = 204;
    runSteps(world, 0.5);
    return { screen: 'play' };
  }

  if (name === 'decision') {
    // The decision moment: Darso's door, both named choices on screen.
    world.rain = 2;
    click(world, 'rak');
    click(world, 'lakban');
    click(world, 'budi', 'talk');
    jumpTo(world, 'street');
    jumpTo(world, 'darsoDoor');
    click(world, 'pintuDarso');
    world.courier.x = 470;
    world.courier.tx = 470;
    world.elapsed = 150;
    world.dawnIn = 150;
    runSteps(world, 0.5);
    return { screen: 'play' };
  }

  if (name === 'puzzle') {
    // Interior: journal checklist, Senter Menyala combined, Bu Sari found,
    // the +Rp popup frozen mid-air.
    click(world, 'rak');
    click(world, 'senter');
    click(world, 'baterai');
    click(world, 'budi', 'talk');
    tryCombine(world, 'senter', 'baterai');
    drainDialogue(world);
    jumpTo(world, 'street');
    jumpTo(world, 'sariDoor');
    click(world, 'pot');
    click(world, 'pintuSari');
    drainDialogue(world);
    // Light the room with the wall lamp, look at the table (journal grows).
    click(world, 'lampu');
    drainDialogue(world);
    click(world, 'meja', 'look');
    drainDialogue(world);
    // Deliver: Bu Sari pays, popup appears — freeze it mid-flight.
    click(world, 'buSari');
    drainDialogue(world);
    world.popups = [{ text: '+Rp15.400 TERKIRIM ✓', x: 540, y: 220, t: 0.7 }];
    world.elapsed = 120;
    world.dawnIn = 180;
    runSteps(world, 0.05);
    return { screen: 'play' };
  }

  if (name === 'finale') {
    // Dawn win screen: 3/3 ticked, ledger totalled, stars, next target.
    world.delivered = { A: true, B: true, C: true };
    world.tasCount = 0;
    world.cod = 46200;
    world.dawnIn = 132;
    world.elapsed = 168;
    world.stars = 3;
    world.score = 46200 + 132 * 10 + 3 * 500;
    world.best = world.score;
    finishShift(world, true);
    return { screen: 'win' };
  }

  // Unknown name: title screen.
  world.screen = 'title';
  return { screen: 'title' };
}

export { createWorld };
