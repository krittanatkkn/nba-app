import scheduleJson from '../../data/current/schedule.json';
import standingsJson from '../../data/current/standings.json';
import rosterJson from '../../data/current/roster.json';
import statsJson from '../../data/current/playerStats.json';
import metaJson from '../../data/current/meta.json';
import { TEAM } from '../config';
import type { Game, StandingTable, RosterPlayer, PlayerStats, PlayerSeason, Meta } from './types';

export const schedule = (scheduleJson as unknown as Game[]).slice().sort((a, b) => a.date.localeCompare(b.date));
export const standings = standingsJson as unknown as StandingTable[];
const jerseyNum = (j: string | number | null) => {
  const n = parseInt(String(j ?? ''), 10);
  return Number.isFinite(n) ? n : 999; // players with no number go last
};

export const roster = (rosterJson as unknown as RosterPlayer[])
  .slice()
  .sort((a, b) => jerseyNum(a.jersey) - jerseyNum(b.jersey));

/** Shows #0 and #00 correctly; only a truly missing number becomes a dash. */
export const fmtJersey = (j: string | number | null) =>
  j === null || j === undefined || j === '' ? '–' : String(j);
export const playerStats = statsJson as unknown as PlayerStats;
export const meta = metaJson as unknown as Meta;

export const finals = schedule.filter((g) => g.status === 'final');
export const upcomingGames = schedule.filter((g) => g.status !== 'final');
export const nextGame: Game | null = upcomingGames[0] ?? null;
export const lastGame: Game | null = finals.length ? finals[finals.length - 1] : null;

/** Our team's point of view of a game. */
export function sideOf(g: Game) {
  const home = g.home.id === TEAM.id;
  return {
    home,
    us: home ? g.home : g.away,
    them: home ? g.away : g.home,
    ourScore: home ? g.homeScore : g.awayScore,
    theirScore: home ? g.awayScore : g.homeScore,
  };
}

export function resultOf(g: Game): 'W' | 'L' | null {
  if (g.status !== 'final') return null;
  const s = sideOf(g);
  if (s.ourScore === null || s.theirScore === null) return null;
  return s.ourScore > s.theirScore ? 'W' : 'L';
}

export function recordFor(phase: Game['phase']) {
  let w = 0, l = 0;
  for (const g of finals) {
    if (g.phase !== phase) continue;
    const r = resultOf(g);
    if (r === 'W') w++; else if (r === 'L') l++;
  }
  return { w, l };
}

/** Regular-season tables when they exist, otherwise whatever we have. */
export function standingsToShow(): StandingTable[] {
  const reg = standings.filter((t) => /regular/i.test(t.seasonType));
  return reg.length ? reg : standings;
}

export const conferenceName = (c: string) =>
  c === 'WEST' ? 'Western Conference' : c === 'EAST' ? 'Eastern Conference' : c;

export function statsFor(id: number): Record<'regular' | 'preseason' | 'playoffs', PlayerSeason | undefined> {
  const key = String(id);
  return {
    regular: playerStats.regular?.[key],
    preseason: playerStats.preseason?.[key],
    playoffs: playerStats.playoffs?.[key],
  };
}