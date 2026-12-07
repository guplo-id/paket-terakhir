// Shared constants for PAKET TERAKHIR — the night courier.
// The stage is a fixed 1024x576 canvas, scaled to the window; all scene
// coordinates live in that space so staged screenshots are deterministic.
export const W = 1024;
export const H = 576;
export const STEP = 1 / 60;
export const BEST_KEY = 'paket-terakhir-best';

/** Real seconds of night left when a shift starts (dawn at 05:00). */
export const DAWN_SECONDS = 300;
/** Game clock starts at 03:30; dawn is 05:00, so 90 game-minutes. */
export const CLOCK_START_MIN = 3 * 60 + 30;
export const CLOCK_DAWN_MIN = 5 * 60;

/** COD paid per parcel, in rupiah. */
export const PARCEL_PAY = { A: 15400, B: 18200, C: 12600 };
export const PARCEL_TOTAL = PARCEL_PAY.A + PARCEL_PAY.B + PARCEL_PAY.C; // 46200

/** Rain levels: 0 RINTIK, 1 DERAS, 2 BADAI. */
export const RAIN_NAMES = ['RINTIK', 'DERAS', 'BADAI'];

export const PALETTE = {
  skyTop: '#0a1526',
  skyMid: '#12233d',
  skyLow: '#1d324f',
  night: '#070d18',
  wall: '#232c3d',
  wallWarm: '#2e2a33',
  wood: '#5a3d28',
  woodDark: '#3f2a1b',
  roof: '#1a2233',
  amber: '#ffb347',
  amberDim: '#c98a2e',
  lampGlow: '#ffd98a',
  rain: '#9db8d6',
  jacket: '#f59e0b',
  jacketDark: '#b45309',
  pants: '#1e3a5f',
  skin: '#e8b98a',
  skinDark: '#c98f5f',
  teal: '#2dd4bf',
  tealDark: '#0f766e',
  red: '#ef4444',
  green: '#22c55e',
  cream: '#f5ead2',
  ink: '#0b1220',
  hud: '#0d1626',
  hudLine: '#2a3a55',
  panel: '#101c30',
  panelEdge: '#33507a',
  muted: '#8fa3c0',
};

export function rupiah(n) {
  return 'Rp' + n.toLocaleString('id-ID');
}

/** Game-clock string for `elapsedSeconds` of the shift. */
export function clockString(elapsedSeconds) {
  const mins = CLOCK_START_MIN + (elapsedSeconds / DAWN_SECONDS) * (CLOCK_DAWN_MIN - CLOCK_START_MIN);
  const hh = Math.floor(mins / 60);
  const mm = Math.floor(mins % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Seconds of night left, as a mm:ss countdown to dawn. */
export function dawnCountdown(dawnIn) {
  const s = Math.max(0, Math.ceil(dawnIn));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
