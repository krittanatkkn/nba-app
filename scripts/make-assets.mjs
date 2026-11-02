import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// ---- edit these, then run: node scripts/make-assets.mjs ----
const NAME = 'EvezLun';
const LINES = ['Golden State Warriors fan club', 'Schedule · Roster · Standings · Stats'];
const FOOTNOTE = 'Fan-made site. Not affiliated with the NBA.';
const GOLD = '#fdb927', BG = '#0b0b0f', INK = '#ffffff', MUTED = '#a1a1aa';
// ------------------------------------------------------------

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const BALL = `
  <circle r="150" fill="${GOLD}"/>
  <g stroke="${BG}" stroke-width="12" fill="none" stroke-linecap="round">
    <line x1="-150" y1="0" x2="150" y2="0"/>
    <line x1="0" y1="-150" x2="0" y2="150"/>
    <path d="M-106 -106C-48 -48 -48 48 -106 106"/>
    <path d="M106 -106C48 -48 48 48 106 106"/>
  </g>`;

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-160 -160 320 320">${BALL}</svg>`;

const apple = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="-200 -200 400 400">
  <rect x="-200" y="-200" width="400" height="400" fill="${BG}"/>${BALL}</svg>`;

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${BG}"/>
  <rect width="16" height="630" fill="${GOLD}"/>
  <g transform="translate(960 315)">${BALL}</g>
  <text x="80" y="290" font-family="Arial, Helvetica, sans-serif" font-size="120" font-weight="700" fill="${INK}">${esc(NAME)}</text>
  <text x="80" y="370" font-family="Arial, Helvetica, sans-serif" font-size="34" fill="${GOLD}">${esc(LINES[0] ?? '')}</text>
  <text x="80" y="420" font-family="Arial, Helvetica, sans-serif" font-size="34" fill="${MUTED}">${esc(LINES[1] ?? '')}</text>
  <text x="80" y="570" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="${MUTED}">${esc(FOOTNOTE)}</text>
</svg>`;

await writeFile(join(PUBLIC, 'favicon.svg'), favicon);
await sharp(Buffer.from(apple)).png().toFile(join(PUBLIC, 'apple-touch-icon.png'));
await sharp(Buffer.from(og)).png().toFile(join(PUBLIC, 'og-default.png'));
console.log('Created favicon.svg, apple-touch-icon.png and og-default.png in /public');