// Mouse + keyboard input for PAKET TERAKHIR.
// Clicks resolve against render.clickTargets; the world owns what happens.
import { W, H } from './config.js';
import { advanceDialogue, clickHotspot, showHint, tryCombine, visibleHotspots } from './world.js';
import { targetAt } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, state, hooks) {
  let actions = 0;
  let mouse = { x: W / 2, y: H / 2 };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function hover(event) {
    mouse = toGameCoords(event);
    state.mouse = mouse;
    if (state.screen === 'play' && !state.dialogue && !state.decision) {
      const hs = visibleHotspots(state).find(
        (h) => mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h,
      );
      state.hovered = hs ? hs.id : null;
    } else {
      state.hovered = null;
    }
  }

  function click(event) {
    const p = toGameCoords(event);
    state.mouse = p;
    if (state.screen === 'paused') {
      hooks.resume();
      return;
    }
    const target = targetAt(state, p.x, p.y);
    if (!target) {
      // Clicking bare ground: the courier strolls there.
      if (state.screen === 'play' && !state.dialogue && !state.decision) {
        state.courier.tx = Math.min(980, Math.max(40, p.x));
        state.courier.ty = 452;
        sfx.click();
      }
      return;
    }
    handleTarget(target);
  }

  function handleTarget(target) {
    switch (target.kind) {
      case 'start':
        hooks.start();
        break;
      case 'restart':
        hooks.restart();
        break;
      case 'resume':
        hooks.resume();
        break;
      case 'dialogue':
        advanceDialogue(state);
        break;
      case 'choice': {
        if (target.disabled) {
          sfx.locked();
          return;
        }
        const choice = state.decision.choices.find((c) => c.id === target.id);
        if (choice) choice.apply(state);
        break;
      }
      case 'verb':
        if (target.id === 'hint') {
          showHint(state);
        } else {
          state.verb = target.id;
          sfx.click();
        }
        break;
      case 'slot': {
        const item = state.inventory[Number(target.id)];
        if (!item) return;
        if (state.selected && state.selected !== item) {
          const first = state.selected;
          if (tryCombine(state, first, item)) return;
          state.selected = item;
          sfx.click();
          return;
        }
        state.selected = state.selected === item ? null : item;
        sfx.click();
        break;
      }
      case 'hotspot': {
        // Using a selected inventory item on a hotspot.
        if (state.selected) {
          const used = useItemOn(state, state.selected, target.id);
          if (used) return;
        }
        const hs = visibleHotspots(state).find((h) => h.id === target.id);
        if (hs) clickHotspot(state, hs);
        break;
      }
      case 'rain':
        state.rain = (state.rain + 1) % 3;
        state.rainClock = 0;
        sfx.click();
        break;
      case 'sound':
        setMuted(!isMuted());
        state.muted = isMuted();
        sfx.click();
        break;
      default:
        break;
    }
  }

  // Selected-item-on-hotspot rules (USE X ON Y).
  function useItemOn(state, item, hotspotId) {
    if (item === 'kunci' && hotspotId === 'pintuSari') {
      const hs = visibleHotspots(state).find((h) => h.id === 'pintuSari');
      if (hs) clickHotspot(state, hs);
      return true;
    }
    if (item === 'senterNyala' && (hotspotId === 'buSari' || hotspotId === 'meja')) {
      const hs = visibleHotspots(state).find((h) => h.id === hotspotId);
      if (hs) clickHotspot(state, hs);
      return true;
    }
    if (item === 'lakban' && hotspotId === 'teras') {
      const hs = visibleHotspots(state).find((h) => h.id === hotspotId);
      if (hs) clickHotspot(state, hs);
      return true;
    }
    if (item === 'ikan' && hotspotId === 'mochi') {
      const hs = visibleHotspots(state).find((h) => h.id === hotspotId);
      if (hs) clickHotspot(state, hs);
      return true;
    }
    return false;
  }

  function keydown(event) {
    if (event.repeat) return;
    const k = event.key.toLowerCase();
    if (k === 'escape' || k === 'p') {
      actions |= ACTION_PAUSE;
      return;
    }
    if (k === ' ' || k === 'enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (state.screen !== 'play') return;
    if (k === '1') state.verb = 'look';
    else if (k === '2') state.verb = 'use';
    else if (k === '3') state.verb = 'talk';
    else if (k === 'h') showHint(state);
    else if (k === 'm') {
      setMuted(!isMuted());
      state.muted = isMuted();
    }
  }

  function contextmenu(event) {
    // Right-click inspects (LIHAT) without changing the verb.
    event.preventDefault();
    const p = toGameCoords(event);
    if (state.screen !== 'play' || state.dialogue || state.decision) return;
    const hs = visibleHotspots(state).find(
      (h) => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h,
    );
    if (hs && hs.look) {
      const saved = state.verb;
      state.verb = 'look';
      clickHotspot(state, hs);
      state.verb = saved;
    }
  }

  canvas.addEventListener('mousemove', hover);
  canvas.addEventListener('click', click);
  canvas.addEventListener('contextmenu', contextmenu);
  window.addEventListener('keydown', keydown);

  return {
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    mouse() {
      return mouse;
    },
  };
}
