import { join } from 'node:path';
import { DATA_DIR, readJson } from './lib.mjs';

const cur = (name) => readJson(join(DATA_DIR, 'current', name));
const [meta, schedule, roster, stats, standings] = await Promise.all(
  ['meta.json', 'schedule.json', 'roster.json', 'playerStats.json', 'standings.json'].map(cur),
);

if (!meta || !schedule) { console.error('No data found. Run "npm run sync" first.'); process.exit(1); }

console.log(`Season ${meta.label} (updated ${meta.updatedAt})\n`);

console.log('Season phases found in standings:');
for (const w of meta.phaseWindows ?? []) console.log(`  ${w.type}: ${w.start.slice(0, 10)} to ${w.end.slice(0, 10)}`);

console.log('\nGames by phase / status:');
const counts = {};
for (const g of schedule) counts[`${g.phase} / ${g.status}`] = (counts[`${g.phase} / ${g.status}`] ?? 0) + 1;
for (const [k, v] of Object.entries(counts)) console.log(`  ${k}: ${v}`);

const finals = schedule.filter((g) => g.status === 'final');
const last = finals[finals.length - 1];
if (last) console.log(`\nLatest final: ${last.date.slice(0, 10)}  ${last.away.abbr} ${last.awayScore} @ ${last.home.abbr} ${last.homeScore}  (${last.phase})`);

console.log(`\nRoster (${roster?.length ?? 0} players):`);
for (const p of roster ?? []) console.log(`  #${String(p.jersey ?? '-').padEnd(3)} ${p.name} (${p.pos ?? '?'})`);

console.log('\nDraymond Green (id 99902), our totals by phase:');
let gp = 0, min = 0, reb = 0;
for (const [phase, bucket] of Object.entries(stats ?? {})) {
  const a = bucket['99902'];
  if (!a) continue;
  gp += a.gp; min += a.totals.min; reb += a.totals.reb;
  console.log(`  ${phase}: ${a.gp} games, ${a.totals.min} min, ${a.totals.reb} reb, avg ${a.avg.pts} pts`);
}
console.log(`  all phases combined: ${gp} games, ${min} min, ${reb} reb`);
console.log('  (Highlightly reported: 4 games, 111 min, 22 reb)');

console.log('\nWarriors in standings:');
for (const t of standings ?? []) {
  const w = t.teams.find((x) => x.id === meta.teamId);
  if (w) console.log(`  ${t.seasonType} / ${t.conference}: ${w.wins}-${w.losses}, position ${w.position}`);
}