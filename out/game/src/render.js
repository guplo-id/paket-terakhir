// All painting for PAKET TERAKHIR — one canvas, one palette, procedural art.
// Geometry the input layer needs is exported through clickTargets(state).
import { W, H, PALETTE, RAIN_NAMES, clockString, dawnCountdown, rupiah } from './config.js';
import { ITEMS, SCENE_NAMES, visibleHotspots } from './world.js';

const P = PALETTE;

// ---- bottom-bar geometry (shared with input) ----
export const VERB_BUTTONS = [
  { id: 'look', label: 'LIHAT', x: 12, y: 508, w: 70, h: 58 },
  { id: 'use', label: 'PAKAI', x: 88, y: 508, w: 70, h: 58 },
  { id: 'talk', label: 'BICARA', x: 164, y: 508, w: 82, h: 58 },
  { id: 'hint', label: 'HINT', x: 252, y: 508, w: 58, h: 58 },
];
export const INV_X = 330;
export const INV_Y = 508;
export const INV_W = 58;
export const INV_GAP = 8;
export const INV_SLOTS = 7;
export const DIALOGUE_RECT = { x: 12, y: 388, w: 1000, h: 112 };
export const START_BUTTON = { x: 362, y: 396, w: 300, h: 64 };
export const RESTART_BUTTON = { x: 362, y: 452, w: 300, h: 56 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'normal', font = 'sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function wrapText(ctx, s, maxWidth) {
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function label(ctx, s, x, y, color = P.cream) {
  ctx.font = 'bold 13px sans-serif';
  const w = ctx.measureText(s).width + 16;
  ctx.fillStyle = 'rgba(7,13,24,0.82)';
  rr(ctx, x - w / 2, y - 12, w, 24, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,234,210,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, s, x, y + 1, 13, color, 'center', 'bold');
}

function hotspotOutline(ctx, hs, hovered) {
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = hovered ? P.amber : 'rgba(245,234,210,0.65)';
  ctx.lineWidth = hovered ? 2.5 : 1.5;
  rr(ctx, hs.x, hs.y, hs.w, hs.h, 10);
  ctx.stroke();
  ctx.setLineDash([]);
  // Pulsing dot at the hotspot's corner.
  const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 300);
  ctx.fillStyle = hovered ? P.amber : `rgba(255,179,71,${pulse})`;
  ctx.beginPath();
  ctx.arc(hs.x + hs.w - 8, hs.y + 8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Label above the hotspot — or below it when it sits near the HUD.
  const labelY = hs.y < 80 ? hs.y + hs.h + 14 : hs.y - 10;
  label(ctx, hs.label, hs.x + hs.w / 2, labelY);
}

function portraitDisc(ctx, x, y, initial, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = P.cream;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, initial, x, y + 1, 26, '#0b1220', 'center', 'bold');
  ctx.restore();
}

function drawCourier(ctx, x, y, face, walking) {
  const bob = walking ? Math.sin(Date.now() / 120) * 2 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(face, 1);
  // Legs.
  ctx.fillStyle = P.pants;
  ctx.fillRect(-11, -34, 9, 34);
  ctx.fillRect(3, -34, 9, 34);
  // Jacket.
  ctx.fillStyle = P.jacket;
  rr(ctx, -16, -72, 32, 42, 8);
  ctx.fill();
  ctx.fillStyle = P.jacketDark;
  ctx.fillRect(-16, -40, 32, 6);
  // Reflective stripe.
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-16, -56, 32, 5);
  // Bag on the back.
  ctx.fillStyle = '#78350f';
  rr(ctx, -24, -66, 10, 26, 4);
  ctx.fill();
  // Head + cap.
  ctx.fillStyle = P.skin;
  ctx.beginPath();
  ctx.arc(0, -82, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.jacketDark;
  ctx.beginPath();
  ctx.arc(0, -85, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-11, -88, 26, 5);
  // Arm reaching forward.
  ctx.fillStyle = P.jacket;
  ctx.fillRect(8, -66, 16, 7);
  ctx.restore();
}

function drawCat(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#d97706';
  // Tail.
  ctx.beginPath();
  ctx.moveTo(18, -6);
  ctx.quadraticCurveTo(34, -22, 30, -34);
  ctx.quadraticCurveTo(28, -18, 14, -10);
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, -12, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + ears.
  ctx.beginPath();
  ctx.arc(20, -26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -34);
  ctx.lineTo(15, -44);
  ctx.lineTo(20, -35);
  ctx.moveTo(24, -36);
  ctx.lineTo(29, -44);
  ctx.lineTo(30, -34);
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.arc(23, -27, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFigure(ctx, x, y, opts) {
  // Generic standing NPC: { shirt, pants, skin, hat, scale }
  const s = opts.scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = opts.pants || '#334155';
  ctx.fillRect(-11, -36, 9, 36);
  ctx.fillRect(3, -36, 9, 36);
  ctx.fillStyle = opts.shirt || '#475569';
  rr(ctx, -16, -74, 32, 42, 8);
  ctx.fill();
  ctx.fillStyle = opts.skin || P.skin;
  ctx.beginPath();
  ctx.arc(0, -84, 11, 0, Math.PI * 2);
  ctx.fill();
  if (opts.hat === 'cap') {
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(0, -87, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-11, -90, 26, 5);
  } else if (opts.hat === 'shawl') {
    ctx.fillStyle = opts.shawlColor || '#f9a8d4';
    ctx.beginPath();
    ctx.arc(0, -84, 13, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  } else if (opts.hat === 'apron') {
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-16, -70, 32, 34);
  }
  ctx.restore();
}

function drawHouse(ctx, x, y, w, h, opts) {
  // x,y = top-left of the wall; roof above.
  ctx.save();
  // Roof.
  ctx.fillStyle = opts.roof || P.roof;
  ctx.beginPath();
  ctx.moveTo(x - 14, y);
  ctx.lineTo(x + w / 2, y - 52);
  ctx.lineTo(x + w + 14, y);
  ctx.closePath();
  ctx.fill();
  // Wall.
  ctx.fillStyle = opts.wall || P.wall;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Door.
  ctx.fillStyle = opts.door || P.wood;
  ctx.fillRect(x + w / 2 - 26, y + h - 110, 52, 110);
  ctx.fillStyle = P.amberDim;
  ctx.beginPath();
  ctx.arc(x + w / 2 + 16, y + h - 55, 4, 0, Math.PI * 2);
  ctx.fill();
  // Windows, warm when lit.
  for (const wx of opts.windows || [x + 18, x + w - 58]) {
    ctx.fillStyle = opts.lit === false ? '#16233a' : P.amber;
    ctx.fillRect(wx, y + 34, 40, 46);
    ctx.strokeStyle = P.woodDark;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, y + 34, 40, 46);
    ctx.beginPath();
    ctx.moveTo(wx + 20, y + 34);
    ctx.lineTo(wx + 20, y + 80);
    ctx.moveTo(wx, y + 57);
    ctx.lineTo(wx + 40, y + 57);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLampPost(ctx, x, y, on = true) {
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 150);
  ctx.stroke();
  if (on) {
    const glow = ctx.createRadialGradient(x, y - 158, 4, x, y - 158, 70);
    glow.addColorStop(0, 'rgba(255,217,138,0.85)');
    glow.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 158, 70, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = on ? P.lampGlow : '#334155';
  ctx.beginPath();
  ctx.arc(x, y - 158, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRain(ctx, state) {
  const count = state.rain === 0 ? 30 : state.rain === 1 ? 70 : 130;
  ctx.save();
  ctx.strokeStyle = 'rgba(157,184,214,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < Math.min(count, state.rainDrops.length); i += 1) {
    const d = state.rainDrops[i];
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.l * 0.18, d.y + d.l);
  }
  ctx.stroke();
  ctx.restore();
}

function drawNightSky(ctx, state, withMoon = true) {
  const g = ctx.createLinearGradient(0, 0, 0, 500);
  g.addColorStop(0, P.skyTop);
  g.addColorStop(0.55, P.skyMid);
  g.addColorStop(1, P.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 46, W, 454);
  if (withMoon) {
    const halo = ctx.createRadialGradient(880, 110, 10, 880, 110, 64);
    halo.addColorStop(0, 'rgba(254,243,199,0.45)');
    halo.addColorStop(1, 'rgba(254,243,199,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(880, 110, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(880, 110, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant rooftops.
  ctx.fillStyle = '#0a1322';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  ctx.lineTo(120, 240);
  ctx.lineTo(260, 300);
  ctx.lineTo(420, 230);
  ctx.lineTo(560, 300);
  ctx.lineTo(720, 250);
  ctx.lineTo(900, 300);
  ctx.lineTo(1024, 260);
  ctx.lineTo(1024, 500);
  ctx.lineTo(0, 500);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, y = 420) {
  const g = ctx.createLinearGradient(0, y, 0, 500);
  g.addColorStop(0, '#1c2739');
  g.addColorStop(1, '#0d1524');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, 500 - y);
  // Puddles catching the lamplight.
  ctx.fillStyle = 'rgba(255,217,138,0.14)';
  ctx.beginPath();
  ctx.ellipse(220, 462, 90, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(700, 478, 120, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(920, 452, 60, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlashlight(ctx, state) {
  if (!state.inventory.includes('senterNyala')) return;
  const mx = state.mouse ? state.mouse.x : state.courier.x + 160 * state.courier.face;
  const my = state.mouse ? state.mouse.y : 380;
  const ox = state.courier.x;
  const oy = 400;
  const ang = Math.atan2(my - oy, mx - ox);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createRadialGradient(ox, oy, 10, ox, oy, 320);
  grad.addColorStop(0, 'rgba(255,240,190,0.30)');
  grad.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = grad;
  // A wide soft wash first, then the narrower beam — no hard wedge edges.
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.arc(ox, oy, 320, ang - 0.55, ang + 0.55);
  ctx.closePath();
  ctx.globalAlpha = 0.5;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.arc(ox, oy, 300, ang - 0.32, ang + 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------- scenes ----------

function drawTitleScene(ctx, state) {
  drawNightSky(ctx, state);
  drawGround(ctx, 430);
  drawHouse(ctx, 90, 250, 200, 180, { wall: '#26324a', lit: true });
  drawHouse(ctx, 420, 240, 210, 190, { wall: '#2e2a33', lit: true });
  drawHouse(ctx, 730, 255, 190, 175, { wall: '#232c3d', lit: false });
  drawLampPost(ctx, 360, 470);
  drawLampPost(ctx, 690, 470);
  drawCourier(ctx, 512, 470, 1, false);
  drawCat(ctx, 610, 470, 0.9);
  drawRain(ctx, state);
}

function drawHub(ctx, state) {
  ctx.fillStyle = '#141b28';
  ctx.fillRect(0, 46, W, 454);
  // Back wall panels + warm lamp.
  ctx.fillStyle = '#1d2637';
  ctx.fillRect(0, 46, W, 260);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 46);
    ctx.lineTo(x, 306);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(512, 120, 10, 512, 120, 260);
  glow.addColorStop(0, 'rgba(255,217,138,0.28)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 46, W, 454);
  // Floor.
  ctx.fillStyle = '#232d40';
  ctx.fillRect(0, 380, W, 120);
  ctx.fillStyle = 'rgba(255,217,138,0.08)';
  ctx.fillRect(0, 380, W, 6);
  // Shelf with parcels.
  ctx.fillStyle = P.wood;
  ctx.fillRect(80, 300, 220, 14);
  ctx.fillRect(80, 220, 220, 14);
  ctx.fillRect(80, 150, 220, 14);
  const parcelColors = ['#b45309', '#0f766e', '#7c3aed', '#92400e', '#155e75'];
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = parcelColors[i];
    ctx.fillRect(95 + i * 42, 268, 36, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(95 + i * 42, 280, 36, 4);
  }
  ctx.fillStyle = '#b45309';
  ctx.fillRect(100, 188, 40, 32);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(150, 188, 40, 32);
  // Senter + baterai + lakban on the counter.
  ctx.fillStyle = '#475569';
  rr(ctx, 330, 205, 100, 80, 8);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  rr(ctx, 350, 232, 60, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.fillRect(450, 230, 90, 70);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(470, 248, 50, 34);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(560, 200, 95, 70);
  ctx.fillStyle = '#d6a05a';
  ctx.beginPath();
  ctx.arc(607, 235, 24, 0, Math.PI * 2);
  ctx.fill();
  // Crate with Mochi.
  ctx.fillStyle = P.woodDark;
  ctx.fillRect(700, 380, 120, 60);
  ctx.strokeStyle = P.wood;
  ctx.lineWidth = 3;
  ctx.strokeRect(700, 380, 120, 60);
  drawCat(ctx, 760, 382, 1.1);
  // Budi the guard.
  drawFigure(ctx, 912, 440, { shirt: '#1e3a5f', pants: '#0f172a', hat: 'cap' });
  // Gate door, left.
  ctx.fillStyle = '#31435f';
  ctx.fillRect(30, 350, 120, 130);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(45 + i * 28, 350);
    ctx.lineTo(45 + i * 28, 480);
    ctx.stroke();
  }
  text(ctx, state.flags.gateOpen ? 'GERBANG TERBUKA' : 'GERBANG TERKUNCI', 90, 336, 12, state.flags.gateOpen ? P.green : P.muted, 'center', 'bold');
  // Courier.
  drawCourier(ctx, state.courier.x, 452, state.courier.face, Math.abs(state.courier.tx - state.courier.x) > 2);
}

function drawStreet(ctx, state) {
  drawNightSky(ctx, state);
  drawGround(ctx, 420);
  drawHouse(ctx, 60, 250, 200, 180, { wall: '#26324a', lit: true });
  drawHouse(ctx, 300, 250, 200, 180, { wall: '#2e2a33', lit: false });
  // Warung: warm stall on the right.
  ctx.fillStyle = '#3f2a1b';
  ctx.fillRect(780, 300, 200, 130);
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.moveTo(770, 300);
  ctx.lineTo(880, 240);
  ctx.lineTo(990, 300);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.amber;
  ctx.fillRect(800, 330, 160, 60);
  ctx.fillStyle = '#0b1220';
  text(ctx, 'WARUNG BU TINI', 880, 360, 15, '#0b1220', 'center', 'bold');
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(880, 395, 60, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  drawLampPost(ctx, 530, 470);
  drawLampPost(ctx, 100, 470, false);
  // Pak RT under the lamp, umbrella.
  drawFigure(ctx, 590, 440, { shirt: '#166534', pants: '#1f2937', skin: P.skinDark });
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.arc(590, 348, 34, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(588, 348, 4, 26);
  // Gerobak.
  ctx.fillStyle = '#475569';
  ctx.fillRect(660, 380, 100, 50);
  ctx.beginPath();
  ctx.arc(680, 432, 12, 0, Math.PI * 2);
  ctx.arc(740, 432, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(660, 380);
  ctx.lineTo(710, 350);
  ctx.lineTo(760, 380);
  ctx.closePath();
  ctx.fill();
  // Shortcut sign (Mochi's lane).
  if (state.flags.shortcut) {
    ctx.fillStyle = '#78350f';
    rr(ctx, 880, 60, 120, 46, 8);
    ctx.fill();
    text(ctx, 'JALAN PINTAS →', 940, 84, 13, P.cream, 'center', 'bold');
  }
  drawFlashlight(ctx, state);
  drawCourier(ctx, state.courier.x, 452, state.courier.face, Math.abs(state.courier.tx - state.courier.x) > 2);
  drawRain(ctx, state);
}

function drawSariDoor(ctx, state) {
  drawNightSky(ctx, state, false);
  drawGround(ctx, 430);
  drawHouse(ctx, 380, 150, 260, 300, { wall: '#2e2a33', lit: false, windows: [410, 570] });
  // Pot with flowers.
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.moveTo(300, 420);
  ctx.lineTo(390, 420);
  ctx.lineTo(380, 460);
  ctx.lineTo(310, 460);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#22c55e';
  for (const [fx, fy] of [[315, 405], [335, 395], [355, 408], [375, 398]]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.arc(335, 395, 5, 0, Math.PI * 2);
  ctx.arc(375, 398, 5, 0, Math.PI * 2);
  ctx.fill();
  drawLampPost(ctx, 700, 470);
  drawFlashlight(ctx, state);
  drawCourier(ctx, state.courier.x, 452, state.courier.face, false);
  drawRain(ctx, state);
}

function drawSariRoom(ctx, state) {
  const lit = state.flags.roomLit;
  ctx.fillStyle = lit ? '#2b2620' : '#0a0e18';
  ctx.fillRect(0, 46, W, 454);
  // Floor + rug.
  ctx.fillStyle = lit ? '#4a3524' : '#141821';
  ctx.fillRect(0, 380, W, 120);
  ctx.fillStyle = lit ? '#7c2d12' : '#1a1420';
  ctx.beginPath();
  ctx.ellipse(512, 450, 260, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Window with rain.
  ctx.fillStyle = lit ? '#1d324f' : '#0d1626';
  ctx.fillRect(120, 120, 140, 160);
  ctx.strokeStyle = P.woodDark;
  ctx.lineWidth = 4;
  ctx.strokeRect(120, 120, 140, 160);
  // Table.
  ctx.fillStyle = P.wood;
  ctx.fillRect(200, 360, 160, 14);
  ctx.fillRect(210, 374, 10, 66);
  ctx.fillRect(340, 374, 10, 66);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(250, 330, 26, 28);
  ctx.fillStyle = '#f5ead2';
  ctx.fillRect(300, 344, 40, 14);
  // Wall lamp.
  ctx.fillStyle = state.flags.lampOn ? P.lampGlow : '#334155';
  ctx.beginPath();
  ctx.arc(760, 170, 14, 0, Math.PI * 2);
  ctx.fill();
  if (state.flags.lampOn) {
    const glow = ctx.createRadialGradient(760, 170, 6, 760, 170, 150);
    glow.addColorStop(0, 'rgba(255,217,138,0.5)');
    glow.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(760, 170, 150, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bu Sari in the rocking chair.
  ctx.fillStyle = P.woodDark;
  ctx.beginPath();
  ctx.arc(540, 400, 46, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(494, 380, 12, 60);
  ctx.fillRect(574, 380, 12, 60);
  if (lit) {
    drawFigure(ctx, 540, 420, { shirt: '#9d174d', pants: '#831843', skin: P.skin, hat: 'shawl', shawlColor: '#f9a8d4', scale: 1.05 });
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath();
    ctx.ellipse(540, 400, 40, 55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawFlashlight(ctx, state);
  drawCourier(ctx, state.courier.x, 452, state.courier.face, false);
  // Journal checklist (top-left) — the puzzle shot shows this.
  if (state.journal.length > 0) {
    ctx.fillStyle = 'rgba(7,13,24,0.85)';
    rr(ctx, 12, 56, 330, 30 + state.journal.length * 20, 10);
    ctx.fill();
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, '📋 CATATAN KURIR', 24, 72, 13, P.amber, 'left', 'bold');
    ctx.font = '12px sans-serif';
    state.journal.slice(-5).forEach((j, i) => {
      text(ctx, `✓ ${j}`, 24, 92 + i * 20, 12, P.cream, 'left');
    });
  }
}

function drawDarsoDoor(ctx, state) {
  drawNightSky(ctx, state, false);
  drawGround(ctx, 430);
  drawHouse(ctx, 380, 150, 260, 300, { wall: '#1f2937', lit: false, door: '#374151', windows: [410, 570] });
  // Bell.
  ctx.fillStyle = P.amber;
  ctx.beginPath();
  ctx.arc(670, 260, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.arc(670, 260, 5, 0, Math.PI * 2);
  ctx.fill();
  // Porch with roof.
  ctx.fillStyle = '#3f2a1b';
  ctx.beginPath();
  ctx.moveTo(650, 380);
  ctx.lineTo(880, 380);
  ctx.lineTo(880, 398);
  ctx.lineTo(650, 398);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#92400e';
  ctx.fillRect(660, 398, 200, 72);
  text(ctx, state.delivered.B ? 'PAKET SUDAH DI DALAM ✓' : 'TERAS — TEMPAT TITIP PAKET', 760, 434, 12, P.cream, 'center', 'bold');
  drawLampPost(ctx, 330, 470);
  drawFlashlight(ctx, state);
  drawCourier(ctx, state.courier.x, 452, state.courier.face, false);
  drawRain(ctx, state);
}

function drawWarung(ctx, state) {
  drawNightSky(ctx, state, false);
  drawGround(ctx, 430);
  // Stall: big warm counter.
  ctx.fillStyle = '#3f2a1b';
  ctx.fillRect(160, 280, 700, 160);
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.moveTo(140, 280);
  ctx.lineTo(510, 200);
  ctx.lineTo(880, 280);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(510, 300, 10, 510, 300, 300);
  glow.addColorStop(0, 'rgba(255,179,71,0.30)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(160, 200, 700, 240);
  // Etalase glass with snacks.
  ctx.fillStyle = 'rgba(254,243,199,0.85)';
  ctx.fillRect(180, 300, 200, 120);
  ctx.fillStyle = '#b45309';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(195 + i * 45, 360, 32, 40);
  ctx.fillStyle = '#0f766e';
  for (let i = 0; i < 3; i += 1) ctx.fillRect(200 + i * 55, 315, 40, 26);
  // Steaming pot.
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(680, 360, 80, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,234,210,0.5)';
  ctx.lineWidth = 3;
  for (const [sx, sy, sh] of [[650, 330, 40], [680, 320, 52], [710, 332, 38]]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 8, sy - sh / 2, sx, sy - sh);
    ctx.stroke();
  }
  text(ctx, 'WARUNG BU TINI — BUKA SAMPAI SUBUH', 510, 240, 15, P.cream, 'center', 'bold');
  drawFigure(ctx, 490, 440, { shirt: '#92400e', pants: '#1f2937', hat: 'apron' });
  drawFlashlight(ctx, state);
  drawCourier(ctx, state.courier.x, 452, state.courier.face, false);
  drawRain(ctx, state);
}

// ---------- chrome: HUD, bottom bar, dialogue, modals ----------

function drawHUD(ctx, state, best) {
  ctx.fillStyle = P.hud;
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = P.hudLine;
  ctx.fillRect(0, 46, W, 2);
  const delivered = 3 - ['A', 'B', 'C'].filter((p) => !state.delivered[p]).length;
  text(ctx, `📦 ${SCENE_NAMES[state.scene]}`, 12, 24, 15, P.cream, 'left', 'bold');
  text(ctx, `SUBUH ${clockString(state.elapsed)} · ${dawnCountdown(state.dawnIn)}`, 420, 24, 16, state.dawnIn < 60 ? P.red : P.amber, 'center', 'bold');
  text(ctx, `COD ${rupiah(state.cod)}`, 640, 24, 15, P.teal, 'left', 'bold');
  text(ctx, `✓ ${delivered}/3`, 780, 24, 15, P.green, 'left', 'bold');
  // Rain dial.
  ctx.fillStyle = P.panel;
  rr(ctx, 850, 8, 92, 30, 8);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.stroke();
  text(ctx, `🌧 ${RAIN_NAMES[state.rain]}`, 896, 24, 13, P.cream, 'center', 'bold');
  // Sound toggle.
  ctx.fillStyle = P.panel;
  rr(ctx, 950, 8, 62, 30, 8);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.stroke();
  text(ctx, state.muted ? '🔇 OFF' : '🔊 ON', 981, 24, 13, P.cream, 'center', 'bold');
  // Objective line under the bar.
  text(ctx, `🎯 ${state.delivered.A && state.delivered.B && state.delivered.C ? 'Semua paket terkirim — subuh hampir tiba!' : 'Antar paket A (Bu Sari) · B (Pak Darso) · C (Bu Tini) sebelum 05:00'}`, 512, 62, 13, P.muted, 'center');
  // Patience hearts.
  text(ctx, `KESABARAN WARGA ${'♥'.repeat(state.patience)}${'♡'.repeat(3 - state.patience)}`, 1012, 62, 12, P.muted, 'right');
}

function drawItemIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  switch (id) {
    case 'tas':
      ctx.fillStyle = '#78350f';
      rr(ctx, -16, -14, 32, 28, 5);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-16, -2, 32, 5);
      break;
    case 'senter':
      ctx.fillStyle = '#475569';
      rr(ctx, -16, -6, 32, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(12, -8, 8, 16);
      break;
    case 'baterai':
      ctx.fillStyle = '#0f766e';
      rr(ctx, -8, -16, 16, 32, 4);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3, -20, 6, 5);
      break;
    case 'lakban':
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6a05a';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'kunci':
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(-6, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0, -2, 16, 4);
      ctx.fillRect(12, -2, 3, 9);
      ctx.fillRect(17, -2, 3, 9);
      break;
    case 'ikan':
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(24, -8);
      ctx.lineTo(24, 8);
      ctx.closePath();
      ctx.fill();
      break;
    case 'senterNyala':
      ctx.fillStyle = '#475569';
      rr(ctx, -16, -6, 32, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(16, -6);
      ctx.lineTo(30, -14);
      ctx.lineTo(30, 14);
      ctx.lineTo(16, 6);
      ctx.closePath();
      ctx.fill();
      break;
    case 'koin':
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, '★', 0, 1, 14, '#92400e', 'center', 'bold');
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = P.hud;
  ctx.fillRect(0, 500, W, 76);
  ctx.fillStyle = P.hudLine;
  ctx.fillRect(0, 500, W, 2);
  // Verb buttons.
  for (const b of VERB_BUTTONS) {
    const active = (b.id === 'hint' ? false : state.verb === b.id);
    ctx.fillStyle = active ? P.tealDark : P.panel;
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? P.teal : P.panelEdge;
    ctx.lineWidth = active ? 2 : 1;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, 14, active ? '#ffffff' : P.cream, 'center', 'bold');
  }
  text(ctx, 'klik: jalan + aksi · 1/2/3 kata kerja · H: hint', 12, 494, 11, P.muted, 'left');
  // Inventory slots.
  for (let i = 0; i < INV_SLOTS; i += 1) {
    const x = INV_X + i * (INV_W + INV_GAP);
    const item = state.inventory[i];
    const selected = item && state.selected === item;
    ctx.fillStyle = selected ? '#134e4a' : P.panel;
    rr(ctx, x, INV_Y, INV_W, INV_W, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? P.teal : P.panelEdge;
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    if (item) {
      drawItemIcon(ctx, item, x + INV_W / 2, INV_Y + 24);
      ctx.font = '9px sans-serif';
      ctx.fillStyle = P.cream;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const name = ITEMS[item].name;
      ctx.fillText(name.length > 12 ? name.slice(0, 11) + '…' : name, x + INV_W / 2, INV_Y + 48);
    }
  }
  // Tas counter + parcel checklist.
  const delivered = ['A', 'B', 'C'].filter((p) => state.delivered[p]);
  text(ctx, `TAS: ${state.tasCount} PAKET  ·  TERKIRIM: ${delivered.length ? delivered.join(' ✓, ') + ' ✓' : '—'}`, 330, 494, 11, P.muted, 'left');
  if (state.hintText) text(ctx, state.hintText, 1012, 494, 11, P.amber, 'right');
}

function drawDialogue(ctx, state) {
  const d = state.dialogue;
  if (!d) return;
  ctx.font = '15px sans-serif';
  const lines = wrapText(ctx, d.lines[d.idx], DIALOGUE_RECT.w - (d.speaker ? 130 : 40));
  // The panel hugs its text and sits on the bottom bar, so the scene's
  // characters stay visible above it on one-liners.
  const h = 44 + lines.length * 22 + 18;
  const r = { x: DIALOGUE_RECT.x, y: 500 - h, w: DIALOGUE_RECT.w, h };
  state._dlgRect = r;
  ctx.fillStyle = 'rgba(13,22,38,0.96)';
  rr(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (d.speaker) {
    const initial = d.speaker.replace(/[^A-Za-z]/g, '').charAt(0) || '?';
    portraitDisc(ctx, r.x + 52, r.y + 52, initial, d.color || '#64748b');
    text(ctx, d.speaker, r.x + 96, r.y + 22, 15, d.color || P.cream, 'left', 'bold');
  }
  lines.forEach((line, i) => text(ctx, line, r.x + (d.speaker ? 96 : 24), r.y + 48 + i * 22, 15, P.cream, 'left'));
  text(ctx, 'klik ▸', r.x + r.w - 24, r.y + r.h - 18, 12, P.muted, 'right');
}

function drawDecision(ctx, state) {
  const dec = state.decision;
  if (!dec) return;
  ctx.fillStyle = 'rgba(4,8,16,0.72)';
  ctx.fillRect(0, 46, W, 454);
  const x = 232;
  const y = 130;
  const w = 560;
  const h = 300;
  ctx.fillStyle = P.panel;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = P.amber;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, dec.title, 512, y + 30, 18, P.amber, 'center', 'bold');
  ctx.font = '14px sans-serif';
  wrapText(ctx, dec.body, w - 48).forEach((line, i) => text(ctx, line, 512, y + 62 + i * 20, 14, P.cream, 'center'));
  dec.choices.forEach((choice, i) => {
    const cy = y + 122 + i * 82;
    const disabled = !!choice.disabled;
    ctx.fillStyle = disabled ? '#1e293b' : i === 0 ? '#451a03' : '#042f2e';
    rr(ctx, x + 24, cy, w - 48, 70, 10);
    ctx.fill();
    ctx.strokeStyle = disabled ? '#334155' : i === 0 ? P.amber : P.teal;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, choice.label, x + 44, cy + 20, 16, disabled ? '#64748b' : P.cream, 'left', 'bold');
    ctx.font = '12px sans-serif';
    wrapText(ctx, choice.sub, w - 88).forEach((line, j) => text(ctx, line, x + 44, cy + 42 + j * 16, 12, disabled ? '#64748b' : P.muted, 'left'));
  });
}

function drawPopups(ctx, state) {
  ctx.save();
  for (const p of state.popups) {
    const alpha = p.t < 1.6 ? 1 : Math.max(0, 1 - (p.t - 1.6) / 0.6);
    const rise = p.t * 26;
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 18px sans-serif';
    const w = ctx.measureText(p.text).width + 20;
    ctx.fillStyle = 'rgba(7,13,24,0.9)';
    rr(ctx, p.x - w / 2, p.y - rise - 16, w, 30, 15);
    ctx.fill();
    ctx.strokeStyle = P.green;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, p.text, p.x, p.y - rise, 18, P.green, 'center', 'bold');
  }
  ctx.restore();
}

function drawContentStrip(ctx, y = 470) {
  ctx.fillStyle = 'rgba(7,13,24,0.88)';
  ctx.fillRect(0, y, W, 30);
  ctx.fillStyle = P.amber;
  ctx.fillRect(0, y, W, 2);
  text(ctx, '3 PARCELS  ·  5 SCENES  ·  6 PUZZLES  ·  8 ITEMS  ·  1 DAWN  ·  COD LEDGER  ·  RAIN  ·  REMEMBERING CAT', 512, y + 16, 13, P.cream, 'center', 'bold');
}

function drawLightning(ctx, state) {
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(255,255,240,${state.lightning * 1.2})`;
    ctx.fillRect(0, 46, W, 454);
  }
}

// ---------- screens ----------

function drawTitle(ctx, state, best) {
  drawTitleScene(ctx, state);
  ctx.fillStyle = 'rgba(4,8,16,0.55)';
  ctx.fillRect(0, 46, W, 454);
  text(ctx, 'PAKET TERAKHIR', 512, 150, 64, P.cream, 'center', 'bold', 'Georgia, serif');
  text(ctx, '— the night courier —', 512, 196, 22, P.amber, 'center', 'italic', 'Georgia, serif');
  text(ctx, 'Tiga paket terakhir. Satu gang yang hujan. Subuh pukul 05:00.', 512, 236, 16, P.cream, 'center');
  text(ctx, 'Antar semuanya sebelum subuh — dan jangan bangunkan Pak Darso.', 512, 262, 15, P.muted, 'center');
  // Start button.
  ctx.fillStyle = P.jacket;
  rr(ctx, START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'MULAI SHIFT ▸', 512, START_BUTTON.y + 33, 24, '#0b1220', 'center', 'bold');
  text(ctx, 'Klik hot spot untuk jalan & beraksi · 1/2/3 ganti kata kerja · H hint · M suara', 512, START_BUTTON.y + 92, 13, P.muted, 'center');
  if (best > 0) text(ctx, `Skor terbaik: ${best}`, 512, START_BUTTON.y + 116, 13, P.teal, 'center', 'bold');
  drawContentStrip(ctx, 470);
}

function drawWin(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, 576);
  g.addColorStop(0, '#7c2d12');
  g.addColorStop(0.5, '#b45309');
  g.addColorStop(1, '#f59e0b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Dawn breaking in the corner, clear of the centred text.
  const halo = ctx.createRadialGradient(930, 64, 6, 930, 64, 90);
  halo.addColorStop(0, 'rgba(254,243,199,0.75)');
  halo.addColorStop(1, 'rgba(254,243,199,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(930, 64, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(930, 64, 34, 0, Math.PI * 2);
  ctx.fill();
  // Horizon glow along the bottom.
  const horizon = ctx.createLinearGradient(0, 480, 0, 576);
  horizon.addColorStop(0, 'rgba(254,243,199,0)');
  horizon.addColorStop(1, 'rgba(254,243,199,0.35)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 480, W, 96);
  text(ctx, 'SUBUH TIBA — SEMUA PAKET TERKIRIM', 512, 110, 34, '#fff7ed', 'center', 'bold', 'Georgia, serif');
  // Stamp.
  ctx.save();
  ctx.translate(512, 190);
  ctx.rotate(-0.06);
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 5;
  rr(ctx, -190, -34, 380, 68, 10);
  ctx.stroke();
  text(ctx, 'TERKIRIM 3/3 ✓', 0, 2, 34, '#166534', 'center', 'bold');
  ctx.restore();
  text(ctx, `COD terkumpul: ${rupiah(state.cod)}`, 512, 268, 22, '#fff7ed', 'center', 'bold');
  text(ctx, '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), 512, 306, 30, '#7c2d12', 'center');
  text(ctx, `Skor: ${state.score}   ·   Terbaik: ${state.best}`, 512, 420, 16, '#fff7ed', 'center');
  text(ctx, 'Besok: rute pagi — 12 paket, gang yang sama, hujan yang (semoga) reda.', 512, 446, 14, '#fff7ed', 'center');
  ctx.fillStyle = '#0b1220';
  rr(ctx, RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 12);
  ctx.fill();
  text(ctx, 'MAIN LAGI ↻', 512, RESTART_BUTTON.y + 29, 20, P.cream, 'center', 'bold');
}

function drawLose(ctx, state) {
  ctx.fillStyle = P.night;
  ctx.fillRect(0, 0, W, H);
  drawRain(ctx, state);
  text(ctx, 'SUBUH TIBA…', 512, 170, 48, P.cream, 'center', 'bold', 'Georgia, serif');
  const done = 3 - ['A', 'B', 'C'].filter((p) => !state.delivered[p]).length;
  text(ctx, `Hanya ${done}/3 paket yang terkirim. Sisanya kembali ke gudang — dan pelanggan menunggu.`, 512, 230, 16, P.muted, 'center');
  text(ctx, `COD terkumpul: ${rupiah(state.cod)}`, 512, 268, 18, P.teal, 'center', 'bold');
  text(ctx, 'Tips: ambil senter + baterai, tanya Pak RT, dan jangan buang waktu mengobrol di tengah badai.', 512, 310, 14, P.muted, 'center');
  ctx.fillStyle = P.jacket;
  rr(ctx, RESTART_BUTTON.x, RESTART_BUTTON.y, RESTART_BUTTON.w, RESTART_BUTTON.h, 12);
  ctx.fill();
  text(ctx, 'COBA LAGI ↻', 512, RESTART_BUTTON.y + 29, 20, '#0b1220', 'center', 'bold');
}

// ---------- main draw ----------

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  function draw(state, best) {
    ctx.clearRect(0, 0, W, H);
    if (state.screen === 'title') {
      drawTitle(ctx, state, best);
      drawRain(ctx, state);
      return;
    }
    if (state.screen === 'win') {
      drawWin(ctx, state);
      return;
    }
    if (state.screen === 'lose') {
      drawLose(ctx, state);
      return;
    }
    // Play / paused.
    if (state.scene === 'hub') drawHub(ctx, state);
    else if (state.scene === 'street') drawStreet(ctx, state);
    else if (state.scene === 'sariDoor') drawSariDoor(ctx, state);
    else if (state.scene === 'sariRoom') drawSariRoom(ctx, state);
    else if (state.scene === 'darsoDoor') drawDarsoDoor(ctx, state);
    else if (state.scene === 'warung') drawWarung(ctx, state);
    drawLightning(ctx, state);
    // Hotspot outlines + labels.
    for (const hs of visibleHotspots(state)) {
      hotspotOutline(ctx, hs, state.hovered === hs.id);
    }
    drawPopups(ctx, state);
    drawHUD(ctx, state, best);
    drawBottomBar(ctx, state);
    drawDialogue(ctx, state);
    drawDecision(ctx, state);
    // The strip sits just above an open dialogue panel instead of across it.
    if (state.showStrip) drawContentStrip(ctx, state._dlgRect ? state._dlgRect.y - 30 : 470);
    if (state.screen === 'paused') {
      ctx.fillStyle = 'rgba(4,8,16,0.7)';
      ctx.fillRect(0, 0, W, H);
      text(ctx, 'JEDA — tekan Esc / klik untuk lanjut', 512, 280, 26, P.cream, 'center', 'bold');
    }
  }

  return { draw };
}

// ---------- click targets (single source of geometry for input) ----------

export function clickTargets(state) {
  const targets = [];
  if (state.screen === 'title') {
    targets.push({ kind: 'start', id: 'start', ...START_BUTTON });
    return targets;
  }
  if (state.screen === 'win' || state.screen === 'lose') {
    targets.push({ kind: 'restart', id: 'restart', ...RESTART_BUTTON });
    return targets;
  }
  if (state.screen === 'paused') {
    targets.push({ kind: 'resume', id: 'resume', x: 0, y: 0, w: W, h: H });
    return targets;
  }
  if (state.decision) {
    const x = 232;
    const y = 130;
    const w = 560;
    state.decision.choices.forEach((choice, i) => {
      targets.push({
        kind: 'choice',
        id: choice.id,
        x: x + 24,
        y: y + 122 + i * 82,
        w: w - 48,
        h: 70,
        disabled: !!choice.disabled,
      });
    });
    return targets;
  }
  if (state.dialogue) {
    // The dialogue panel's height follows its text; use the last drawn rect.
    targets.push({ kind: 'dialogue', id: 'dialogue', ...(state._dlgRect || DIALOGUE_RECT) });
    return targets;
  }
  // Hotspots.
  for (const hs of visibleHotspots(state)) {
    targets.push({ kind: 'hotspot', id: hs.id, x: hs.x, y: hs.y, w: hs.w, h: hs.h });
  }
  // Verb buttons + hint.
  for (const b of VERB_BUTTONS) targets.push({ kind: 'verb', id: b.id, ...b });
  // Inventory slots.
  for (let i = 0; i < INV_SLOTS; i += 1) {
    targets.push({ kind: 'slot', id: String(i), x: INV_X + i * (INV_W + INV_GAP), y: INV_Y, w: INV_W, h: INV_W });
  }
  // HUD: rain dial + sound.
  targets.push({ kind: 'rain', id: 'rain', x: 850, y: 8, w: 92, h: 30 });
  targets.push({ kind: 'sound', id: 'sound', x: 950, y: 8, w: 62, h: 30 });
  return targets;
}

export function targetAt(state, x, y) {
  const list = clickTargets(state);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const t = list[i];
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) return t;
  }
  return null;
}
