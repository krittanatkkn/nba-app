import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG } from './config.mjs';

export const DATA_DIR = fileURLToPath(new URL('../data/', import.meta.url));

/** Thrown when we must stop calling the API (quota nearly used, key rejected). */
export class StopError extends Error {}

const KEY = process.env.HIGHLIGHTLY_API_KEY;
let requests = 0;
let remaining = null;
let planWarned = false;

export const requestCount = () => requests;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(path, params = {}) {
  if (!KEY) throw new StopError('HIGHLIGHTLY_API_KEY is missing. Put it in .env (local) or a GitHub secret (CI).');
  if (remaining !== null && remaining <= CONFIG.KEY_RESERVE) {
    throw new StopError(`Only ${remaining} API requests left today. Stopping to keep a reserve.`);
  }
  const url = new URL(path, CONFIG.API_BASE);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  for (let attempt = 1; attempt <= 3; attempt++) {
    requests++;
    let res;
    try {
      res = await fetch(url, { headers: { 'x-rapidapi-key': KEY }, signal: AbortSignal.timeout(15000) });
    } catch (e) {
      if (attempt === 3) throw new Error(`Network problem calling ${path}: ${e.message}`);
      await sleep(2000 * attempt);
      continue;
    }
    const header = res.headers.get('x-ratelimit-requests-remaining');
    if (header !== null && Number.isFinite(Number(header))) remaining = Number(header);

    if (res.status === 401 || res.status === 403) throw new StopError(`API key rejected (HTTP ${res.status}).`);
    if (res.status === 429 || res.status >= 500) {
      if (attempt === 3) throw new Error(`API busy or down (HTTP ${res.status}) for ${path}.`);
      await sleep(3000 * attempt);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}: ${(await res.text()).slice(0, 200)}`);

    const body = await res.json();
    const msg = body?.plan?.message;
    if (msg && !planWarned && !/all data available/i.test(msg)) {
      planWarned = true;
      console.warn(`WARNING, plan message: ${msg}`);
    }
    return body;
  }
}

/** Fetches every page of a list endpoint. */
export async function apiAll(path, params, limit = 100, maxPages = 5) {
  const out = [];
  for (let page = 0; page < maxPages; page++) {
    const body = await api(path, { ...params, limit, offset: page * limit });
    const data = Array.isArray(body) ? body : body?.data ?? [];
    out.push(...data);
    const total = body?.pagination?.totalCount;
    if (!total || out.length >= total || data.length === 0) break;
  }
  return out;
}

export async function readJson(file, fallback = null) {
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return fallback; }
}

/** Writes only if the content changed. Returns true when the file changed. */
export async function writeJsonIfChanged(file, data) {
  const text = JSON.stringify(data, null, 2) + '\n';
  try { if ((await readFile(file, 'utf8')) === text) return false; } catch { /* new file */ }
  await mkdir(dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  await writeFile(tmp, text, 'utf8');
  await rename(tmp, file); // never leaves a half-written file behind
  return true;
}