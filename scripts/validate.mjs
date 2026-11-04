import { join } from 'node:path';
import { access } from 'node:fs/promises';
import { CONFIG } from './config.mjs';
import { DATA_DIR, readJson } from './lib.mjs';

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

const names = ['meta', 'schedule', 'standings', 'roster', 'playerStats'];
const [meta, schedule, standings, roster, stats] = await Promise.all(
  names.map((n) => readJson(join(DATA_DIR, 'current', `${n}.json`))),
);
[meta, schedule, standings, roster, stats].forEach((v, i) => { if (v === null) err(`${names[i]}.json is missing or not valid JSON`); });

/* ---- meta ---- */
if (meta) {
  if (meta.season !== CONFIG.SEASON) err(`meta.season is ${meta.season} but config says ${CONFIG.SEASON}`);
  const age = (Date.now() - Date.parse(meta.updatedAt)) / 3600000;
  if (!Number.isFinite(age)) err('meta.updatedAt is not a valid date');
  else if (age > 48) warn(`data was last updated ${Math.round(age)} hours ago`);
}

/* ---- schedule ---- */
if (Array.isArray(schedule)) {
  if (schedule.length === 0) err('schedule is empty');
  const ids = new Set();
  for (const g of schedule) {
    const tag = `game ${g?.id}`;
    if (!g || !isNum(g.id)) { err('a game has no numeric id'); continue; }
    if (ids.has(g.id)) err(`${tag}: duplicate id`);
    ids.add(g.id);
    if (!Number.isFinite(Date.parse(g.date))) err(`${tag}: bad date`);
    if (![g.home?.id, g.away?.id].includes(CONFIG.TEAM_ID)) err(`${tag}: our team is not playing in it`);
    if (!['final', 'scheduled', 'other'].includes(g.status)) err(`${tag}: unknown status "${g.status}"`);
    if (g.status === 'final' && !(isNum(g.homeScore) && isNum(g.awayScore))) err(`${tag}: final game without scores`);
    if (g.status === 'final' && g.homeScore === g.awayScore) warn(`${tag}: final game ended in a tie, which is unusual`);
    if (g.status === 'scheduled' && (g.homeScore !== null || g.awayScore !== null)) warn(`${tag}: scheduled game has a score`);
    if (g.phase === 'unknown') warn(`${tag}: season phase is unknown`);
  }
}

/* ---- standings ---- */
if (Array.isArray(standings)) {
  if (standings.length === 0) err('standings are empty');
  for (const t of standings) {
    if (t.teams.length !== 15) warn(`${t.conference} ${t.seasonType}: ${t.teams.length} teams instead of 15`);
    for (const r of t.teams) {
      if (!isNum(r.wins) || !isNum(r.losses)) err(`${t.conference}/${r.abbr}: wins or losses is not a number`);
    }
  }
}

/* ---- roster ---- */
if (Array.isArray(roster)) {
  if (roster.length < 8 || roster.length > 20) warn(`roster has ${roster.length} players (expected about 12-17)`);
  const seen = new Set();
  for (const p of roster) {
    if (!p.name) err(`roster player ${p.id} has no name`);
    if (seen.has(p.id)) err(`roster: duplicate player ${p.id}`);
    seen.add(p.id);
  }
}

/* ---- player stats ---- */
if (stats && typeof stats === 'object') {
  for (const [phase, bucket] of Object.entries(stats)) {
    for (const a of Object.values(bucket)) {
      if (!(a.gp > 0)) err(`stats ${phase}/${a.name}: no games played`);
      for (const [k, v] of Object.entries(a.avg)) if (v !== null && !isNum(v)) err(`stats ${phase}/${a.name}: ${k} is not a number`);
    }
  }
}

/* ---- cross-checks ---- */
if (Array.isArray(schedule) && Array.isArray(standings)) {
  const table = standings.find((t) => /regular/i.test(t.seasonType) && t.teams.some((x) => x.id === CONFIG.TEAM_ID));
  const row = table?.teams.find((x) => x.id === CONFIG.TEAM_ID);
  if (row) {
    let w = 0, l = 0;
    for (const g of schedule.filter((x) => x.status === 'final' && x.phase === 'regular')) {
      const ours = g.home.id === CONFIG.TEAM_ID ? g.homeScore : g.awayScore;
      const theirs = g.home.id === CONFIG.TEAM_ID ? g.awayScore : g.homeScore;
      if (ours > theirs) w++; else l++;
    }
    if (w !== row.wins || l !== row.losses) {
      warn(`regular-season record: schedule says ${w}-${l}, standings say ${row.wins}-${row.losses} (standings can lag up to an hour)`);
    }
  }
}
if (Array.isArray(schedule)) {
  let missing = 0;
  for (const g of schedule.filter((x) => x.status === 'final')) {
    if (!(await exists(join(DATA_DIR, 'games', String(CONFIG.SEASON), `${g.id}.json`)))) missing++;
  }
  if (missing) warn(`${missing} finished games have no saved box score yet (they are fetched on the next sync)`);
}

/* ---- report ---- */
console.log(errors.length ? `\n${errors.length} ERROR(S):` : '\nNo errors.');
errors.forEach((m) => console.log(`  ✗ ${m}`));
if (warnings.length) console.log(`\n${warnings.length} warning(s):`);
warnings.forEach((m) => console.log(`  ! ${m}`));
process.exit(errors.length ? 1 : 0);