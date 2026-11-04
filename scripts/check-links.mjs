import { readdir, readFile, access } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };

const outDir = (await exists(join(root, 'dist', 'client'))) ? join(root, 'dist', 'client') : join(root, 'dist');
if (!(await exists(outDir))) { console.error('No build found. Run "npm run build" first.'); process.exit(1); }

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p))); else out.push(p);
  }
  return out;
}

async function targetExists(href) {
  const clean = decodeURI(href.split('#')[0].split('?')[0]);
  const base = join(outDir, clean);
  if (clean.endsWith('/')) return exists(join(base, 'index.html'));
  if (/\.[a-z0-9]+$/i.test(clean)) return exists(base);
  return (await exists(join(base, 'index.html'))) || (await exists(`${base}.html`));
}

const pages = (await walk(outDir)).filter((f) => f.endsWith('.html'));
const errors = [];
const warnings = [];
const titles = new Map();
const checked = new Map();

for (const page of pages) {
  const html = await readFile(page, 'utf8');
  const rel = relative(outDir, page);
  if (/write your title here/i.test(html)) errors.push(`${rel}: still contains the placeholder title`);

  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  if (!title) errors.push(`${rel}: missing <title>`);
  else titles.set(title, [...(titles.get(title) ?? []), rel]);
  if (!/<meta[^>]+name=["']?description/.test(html)) warnings.push(`${rel}: no meta description`);

  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) warnings.push(`${rel}: has ${h1} <h1> headings (expected 1)`);

  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt=/.test(m[0])) errors.push(`${rel}: image without alt text: ${m[0].slice(0, 70)}`);
  }

  for (const m of html.matchAll(/\b(?:href|src)=["']?(\/[^"'\s>]*)/g)) {
    const href = m[1];
    if (href.startsWith('//')) continue;
    if (!checked.has(href)) checked.set(href, await targetExists(href));
    if (!checked.get(href)) errors.push(`${rel}: broken link ${href}`);
  }
}

for (const [t, list] of titles) if (list.length > 1) warnings.push(`same title on ${list.join(', ')}: "${t}"`);

console.log(`Checked ${pages.length} pages and ${checked.size} unique internal links in ${relative(root, outDir) || 'dist'}.`);
console.log(errors.length ? `\n${errors.length} ERROR(S):` : '\nNo errors.');
errors.forEach((m) => console.log(`  ✗ ${m}`));
if (warnings.length) console.log(`\n${warnings.length} warning(s):`);
warnings.forEach((m) => console.log(`  ! ${m}`));
process.exit(errors.length ? 1 : 0);