// The Puzzles app icon, direction C "the games" (SPEC §14.10): an ink square with four rounded
// tiles — a paper 7 (Sudoku), a paper ★ (Stars), a paper ● and ▲ side by side (Duo, SPEC §14.12)
// and an orange tile with a paper flag (Mines, SPEC §14.15). One drawing for the favicon, the home-screen
// icons (scripts/make-icons.ts) and the Install first screen, so they always match.
// The 7 is drawn as a path, not text, so it looks the same everywhere (no font needed).

const INK = '#141311';
const TILE = '#2D2B27';
const PAPER = '#FFFDF8';
const ORANGE = '#FF6A00';
const STAR = 'M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.86l-5.5 2.9 1.05-6.12L3.1 9.3l6.15-.9Z';

/**
 * The icon as an SVG string on a 100×100 canvas.
 * - `radius`: corner radius of the ink square (0 for iOS, which rounds the corners itself).
 * - `scale`: size of the four tiles relative to the standard drawing (smaller for Android's maskable icon).
 */
export function appIconSvg({ radius = 22.5, scale = 1, size }: { radius?: number; scale?: number; size?: number } = {}): string {
  const wh = size ? ` width="${size}" height="${size}"` : '';
  const tiles =
    `<rect x="18" y="18" width="30" height="30" rx="7" fill="${TILE}"/>` +
    `<path d="M27.2 27.3H38.8L31.4 41.6" fill="none" stroke="${PAPER}" stroke-width="3.4" stroke-linejoin="miter"/>` +
    `<rect x="52" y="18" width="30" height="30" rx="7" fill="${TILE}"/>` +
    `<path d="${STAR}" transform="translate(56 21.5) scale(.92)" fill="${PAPER}"/>` +
    `<rect x="18" y="52" width="30" height="30" rx="7" fill="${TILE}"/>` +
    `<circle cx="26.6" cy="67" r="4.62" fill="${PAPER}"/>` +
    `<path d="M39.4 62.49L44.13 70.91L34.67 70.91Z" fill="${PAPER}" stroke="${PAPER}" stroke-width="1.43" stroke-linejoin="round"/>` +
    `<rect x="52" y="52" width="30" height="30" rx="7" fill="${ORANGE}"/>` +
    `<path d="M63 59V75.5M59.2 75.5H70" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M63 58.8L74.5 63.4L63 68Z" fill="${PAPER}" stroke="${PAPER}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const body = scale === 1 ? tiles : `<g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${tiles}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${wh}><rect width="100" height="100" rx="${radius}" fill="${INK}"/>${body}</svg>`;
}
