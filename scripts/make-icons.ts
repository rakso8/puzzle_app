// Draws the app icon (SPEC §12.6: ink square, 3×3 grid, orange centre cell)
// and writes the PNG/SVG files into public/icons. Run: npm run icons

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const INK = '#141311';
const CELL = '#34312C';
const ORANGE = '#FF6A00';

/** gridFrac = how much of the icon the 3×3 grid covers; radius = corner radius of the square. */
function svg(gridFrac: number, radius: number): string {
  const S = 1024;
  const grid = S * gridFrac;
  const gap = grid * 0.052;
  const cell = (grid - 2 * gap) / 3;
  const off = (S - grid) / 2;
  let cells = '';
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const x = off + c * (cell + gap);
      const y = off + r * (cell + gap);
      const fill = r === 1 && c === 1 ? ORANGE : CELL;
      cells += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" rx="${(cell * 0.17).toFixed(1)}" fill="${fill}"/>`;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" rx="${radius}" fill="${INK}"/>${cells}</svg>`;
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'icons');
mkdirSync(out, { recursive: true });

const square = svg(0.66, 0); // iOS rounds the corners itself
const maskable = svg(0.5, 0); // stays inside the "safe circle" of Android masks
writeFileSync(join(out, 'favicon.svg'), svg(0.66, 230));

const png = (s: string, size: number, name: string) =>
  sharp(Buffer.from(s)).resize(size, size).png().toFile(join(out, name));

await png(square, 180, 'apple-touch-icon.png');
await png(square, 192, 'icon-192.png');
await png(square, 512, 'icon-512.png');
await png(maskable, 512, 'icon-maskable-512.png');
console.log('Icons written to public/icons');
