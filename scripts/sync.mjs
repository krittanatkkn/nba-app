import { join } from 'node:path';
import { CONFIG, seasonLabel } from './config.mjs';
import { api, apiAll, DATA_DIR, StopError, readJson, requestCount, writeJsonIfChanged } from './lib.mjs';

const TEAM = String(CONFIG.TEAM_ID);
const byDate = (a, b) => a.date.localeCompare(b.date);
const sum = (a) => (Array.isArray(a) ? a.reduce((t, n) => t + (Number(n) || 0), 0) : null);
const num = (v) => { const n = Number(v); return v !== '' && v !== null && Number.isFinite(n) ? n : null; };
const gameFile = (id) => join(DATA_DIR, 'games', String(CONFIG.SEASON), `${id}.json`);
const currentFile = (name) => join(DATA_DIR, 'current', name);

/* Highlightly's stat names -> our short keys (copied from a real box score). */
const STAT = {
  min: 'Total Minutes Played', pts: 'Total Points Scored',
  fgm: 'Successful Field Goals', fga: 'Total Field Goals',
  tpm: 'Successful 3PT Field Goals', tpa: 'Total 3PT Field Goals',
  ftm: 'Successful Free Throws', fta: 'Total Free Throws',
  reb: 'Total Rebounds', ast: 'Total Assists', tov: 'Total Turnovers',
  stl: 'Total Steals', blk: 'Total Blocks',
  oreb: 'Total Offensive Rebounds', dreb: 'Total Defensive Rebounds',
  pf: 'Total Fouls', pm: 'Plus Minus',
};
let warnedStats = false;
function slimStats(list) {
  const by = new Map((list ?? []).map((s) => [s.name, Number(s.value) || 0]));
  if (by.size > 0 && !by.has(STAT.pts) && !warnedStats) {
    warnedStats = true;
    console.warn('WARNING: stat names differ from what this script expects. Check STAT in scripts/sync.mjs.');
  }
  return Object.fromEntries(Object.entries(STAT).map(([k, name]) => [k, by.get(name) ?? 0]));
}

/* ---------- season phases (preseason / regular / playoffs) ---------- */
function makePhaseOf(windows) {
  const find = (re) => windows.find((w) => re.test(w.type));
  const pre = find(/pre/i), reg = find(/regular/i), post = find(/post/i);
  return (date) => {
    const t = Date.parse(date);
    if (post && t >= Date.parse(post.start)) return 'playoffs';
    if (reg) return t >= Date.parse(reg.start) ? 'regular' : 'preseason';
    if (pre) return t <= Date.parse(pre.end) ? 'preseason' : 'regular';
    return 'unknown';
  };
}

/* ---------- shaping API data into our own small format ---------- */
const team = (t) => ({ id: t.id, name: t.displayName, short: t.name, abbr: t.abbreviation }); // no logos on purpose

function slimMatch(m, phaseOf) {
  const text = String(m.state?.description ?? '');
  const status = /^finished$/i.test(text) ? 'final' : /^scheduled$/i.test(text) ? 'scheduled' : 'other';
  return {
    id: m.id, date: m.date, status, statusText: text, phase: phaseOf(m.date),
    period: m.state?.period ?? null, clock: m.state?.clock ?? null,
    home: team(m.homeTeam), away: team(m.awayTeam),
    homeScore: status === 'scheduled' ? null : sum(m.state?.score?.homeTeam),
    awayScore: status === 'scheduled' ? null : sum(m.state?.score?.awayTeam),
    homeQuarters: m.state?.score?.homeTeam ?? [], awayQuarters: m.state?.score?.awayTeam ?? [],
  };
}

function slimStandings(tables) {
  return tables.map((t) => ({
    conference: t.abbreviation, seasonType: t.seasonType, start: t.startDate, end: t.endDate,
    teams: (t.data ?? []).map((row) => {
      const s = Object.fromEntries((row.statistics ?? []).map((x) => [x.displayName, x.value]));
      return {
        id: row.team.id, name: row.team.displayName, abbr: row.team.abbreviation,
        position: num(s['Position']), wins: num(s['Wins']), losses: num(s['Losses']), pct: num(s['Win Percentage']),
        gamesBack: s['Games Back'] ?? null, streak: s['Streak'] ?? null,
        home: s['Home'] ?? null, road: s['Road'] ?? null, last10: s['Last Ten Games'] ?? null,
        pointsFor: num(s['Points For']), pointsAgainst: num(s['Points Against']), diff: num(s['Point Differential']),
      };
    }).sort((a, b) => (a.position ?? 99) - (b.position ?? 99)),
  }));
}

function slimBox(body) {
  const arr = Array.isArray(body) ? body : body?.data ?? [];
  const out = {};
  for (const t of arr) {
    out[t.team.id] = (t.boxScores ?? []).map((p) => ({
      id: p.player.id, name: p.player.name, jersey: p.player.jersey ?? null, s: slimStats(p.statistics),
    }));
  }
  return out;
}

function slimLineup(body) {
  const out = {};
  for (const side of ['home', 'away']) {
    const x = body?.[side];
    if (!x?.team) continue;
    out[x.team.id] = (x.lineup ?? []).map((p) => ({
      id: p.id, name: p.player, jersey: p.jersey ?? null,
      position: p.position ?? null, pos: p.positionAbbreviation ?? null, starter: !!p.isStarter,
    }));
  }
  return out;
}

/* ---------- fetching ---------- */
async function fetchStandings() {
  const tables = [];
  for (const abbreviation of ['WEST', 'EAST']) {
    tables.push(...(await apiAll('/standings', { leagueType: 'NBA', abbreviation, year: CONFIG.SEASON }, 10, 3)));
  }
  return tables;
}

async function fetchSchedule(phaseOf) {
  const common = { league: CONFIG.LEAGUE, season: CONFIG.SEASON };
  const home = await apiAll('/matches', { ...common, homeTeamId: CONFIG.TEAM_ID });
  const away = await apiAll('/matches', { ...common, awayTeamId: CONFIG.TEAM_ID });
  const byId = new Map();
  for (const m of [...home, ...away]) byId.set(m.id, m);
  const games = [...byId.values()].map((m) => slimMatch(m, phaseOf)).sort(byDate);
  if (games.length === 0) throw new Error('Schedule came back empty. Check SEASON and TEAM_ID in scripts/config.mjs.');
  return games;
}

async function loadCached(games, details) {            // reads disk only, no API calls
  for (const g of games.filter((x) => x.status === 'final')) {
    const d = await readJson(gameFile(g.id));
    if (d) details.set(g.id, d);
  }
}

async function fetchMissing(games, details) {
  const finished = games.filter((g) => g.status === 'final').sort(byDate);
  const wantLineup = new Set(finished.slice(-CONFIG.ROSTER_GAMES).map((g) => g.id));
  let budget = CONFIG.MAX_DETAIL_REQUESTS;
  let skipped = 0;
  for (const g of finished) {
    const d = details.get(g.id) ?? { id: g.id, date: g.date };
    let dirty = false;
    try {
      if (!d.box || Object.keys(d.box).length === 0) {
        if (budget-- <= 0) { skipped++; continue; }
        const box = slimBox(await api(`/box-score/${g.id}`));
        if (Object.keys(box).length) { d.box = box; dirty = true; }
        else console.warn(`  game ${g.id}: box score is empty, will retry next run`);
      }
      if (wantLineup.has(g.id) && !d.lineup && budget-- > 0) {
        d.lineup = slimLineup(await api(`/lineups/${g.id}`));
        dirty = true;
      }
    } catch (e) {
      if (dirty) { await writeJsonIfChanged(gameFile(g.id), d); details.set(g.id, d); dirty = false; }
      if (e instanceof StopError) throw e;
      console.warn(`  could not fetch details for game ${g.id}: ${e.message}`);
    }
    if (dirty) { await writeJsonIfChanged(gameFile(g.id), d); details.set(g.id, d); }
  }
  if (skipped) console.log(`  ${skipped} games still need details; they will be fetched on the next run.`);
}

/* ---------- building the files the website reads ---------- */
function buildRoster(games, details) {
  const recent = games.filter((g) => g.status === 'final').sort(byDate).slice(-CONFIG.ROSTER_GAMES);
  const map = new Map();
  for (const g of recent) {                              // oldest to newest, so the newest info wins
    for (const p of details.get(g.id)?.lineup?.[TEAM] ?? []) {
      map.set(p.id, { id: p.id, name: p.name, jersey: p.jersey, position: p.position, pos: p.pos, lastSeen: g.date });
    }
  }
    // Fill missing jersey numbers: first from box scores, then from manual overrides
  const missing = (p) => p.jersey === null || p.jersey === undefined || p.jersey === '';
  for (const g of recent) {
    for (const b of details.get(g.id)?.box?.[TEAM] ?? []) {
      const p = map.get(b.id);
      if (p && missing(p) && b.jersey !== null && b.jersey !== undefined && b.jersey !== '') p.jersey = b.jersey;
    }
  }
  for (const [id, jersey] of Object.entries(CONFIG.JERSEY_OVERRIDES ?? {})) {
    const p = map.get(Number(id));
    if (p && missing(p)) p.jersey = String(jersey);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function buildPlayerStats(games, details) {
  const zero = () => Object.fromEntries(Object.keys(STAT).map((k) => [k, 0]));
  const out = {};
  for (const g of games.filter((x) => x.status === 'final')) {
    for (const p of details.get(g.id)?.box?.[TEAM] ?? []) {
      if (!(p.s.min > 0)) continue;                      // did not play
      const bucket = (out[g.phase] ??= {});
      const a = (bucket[p.id] ??= { id: p.id, name: p.name, gp: 0, totals: zero() });
      a.gp++;
      for (const k of Object.keys(STAT)) a.totals[k] += p.s[k];
    }
  }
  const r1 = (n) => Math.round(n * 10) / 10;
  const pct = (made, att) => (att > 0 ? r1((made / att) * 100) : null);
  for (const bucket of Object.values(out)) {
    for (const a of Object.values(bucket)) {
      const t = a.totals;
      a.avg = {
        min: r1(t.min / a.gp), pts: r1(t.pts / a.gp), reb: r1(t.reb / a.gp), ast: r1(t.ast / a.gp),
        stl: r1(t.stl / a.gp), blk: r1(t.blk / a.gp), tov: r1(t.tov / a.gp),
        fgPct: pct(t.fgm, t.fga), tpPct: pct(t.tpm, t.tpa), ftPct: pct(t.ftm, t.fta),
      };
    }
  }
  return out;
}

/* ---------- main ---------- */
async function main() {
  console.log(`Syncing ${seasonLabel()} (season=${CONFIG.SEASON}), team ${TEAM}`);
  const problems = [];
  let changed = false;
  let stopped = false;

  const save = async (name, data) => {
    if (await writeJsonIfChanged(currentFile(name), data)) { changed = true; console.log(`  updated   ${name}`); }
    else console.log(`  unchanged ${name}`);
  };
  const attempt = async (label, fn) => {
    if (stopped) { problems.push(`${label}: skipped because an earlier step stopped`); return; }
    try { await fn(); }
    catch (e) {
      problems.push(`${label}: ${e.message}`);
      console.error(`  FAILED ${label}: ${e.message}`);
      if (e instanceof StopError) stopped = true;
    }
  };

  const prevMeta = await readJson(currentFile('meta.json'));
  let windows = prevMeta?.phaseWindows ?? [];
  let games = (await readJson(currentFile('schedule.json'))) ?? [];
  const details = new Map();

  await attempt('standings', async () => {
    const tables = await fetchStandings();
    if (tables.length === 0) throw new Error('Standings came back empty.');
    windows = tables.map((t) => ({ type: t.seasonType, start: t.startDate, end: t.endDate }));
    await save('standings.json', slimStandings(tables));
  });

  await attempt('schedule', async () => {
    games = await fetchSchedule(makePhaseOf(windows));
    await save('schedule.json', games);
  });

  await loadCached(games, details);
  await attempt('game details', () => fetchMissing(games, details));

  const roster = buildRoster(games, details);
  if (roster.length) await save('roster.json', roster);
  else console.warn('  roster: no lineup data yet, keeping the old file');
  await save('playerStats.json', buildPlayerStats(games, details));

  if (changed) {
    await save('meta.json', {
      season: CONFIG.SEASON, label: seasonLabel(), teamId: CONFIG.TEAM_ID,
      updatedAt: new Date().toISOString(), phaseWindows: windows,
    });
  }

  console.log(`\nDone. API requests this run: ${requestCount()}.`);
  if (problems.length) {
    console.log('Problems:\n- ' + problems.join('\n- '));
    process.exitCode = 1;
  }
}

main();