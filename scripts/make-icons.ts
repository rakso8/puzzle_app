// Draws the Puzzles app icon (SPEC §14.10, direction C "the games") and writes the PNG/SVG files
// into public/icons. The drawing itself lives in src/ui/appIcon.ts (also used by Install first).
// Run: npm run icons

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { appIconSvg } from '../src/ui/appIcon';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'icons');
mkdirSync(out, { recursive: true });

const square = appIconSvg({ radius: 0 }); // iOS rounds the corners itself
const maskable = appIconSvg({ radius: 0, scale: 0.78 }); // the tiles stay inside Android's "safe circle"
writeFileSync(join(out, 'favicon.svg'), appIconSvg({ radius: 22.5 }));

const png = (s: string, size: number, name: string) =>
  sharp(Buffer.from(s), { density: 1200 }).resize(size, size).png().toFile(join(out, name));

await png(square, 180, 'apple-touch-icon.png');
await png(square, 192, 'icon-192.png');
await png(square, 512, 'icon-512.png');
await png(maskable, 512, 'icon-maskable-512.png');
console.log('Icons written to public/icons');
