export interface TeamRef { id: number; name: string; short: string; abbr: string }

export interface Game {
  id: number;
  date: string;                       // ISO time in UTC
  status: 'final' | 'scheduled' | 'other';
  statusText: string;
  phase: 'preseason' | 'regular' | 'playoffs' | 'unknown';
  period: number | null;
  clock: number | null;
  home: TeamRef;
  away: TeamRef;
  homeScore: number | null;
  awayScore: number | null;
  homeQuarters: number[];
  awayQuarters: number[];
}

export interface StandingRow {
  id: number; name: string; abbr: string;
  position: number | null; wins: number | null; losses: number | null; pct: number | null;
  gamesBack: number | string | null; streak: string | null;
  home: string | null; road: string | null; last10: string | null;
  pointsFor: number | null; pointsAgainst: number | null; diff: number | null;
}

export interface StandingTable {
  conference: string; seasonType: string; start: string; end: string; teams: StandingRow[];
}

export interface RosterPlayer {
  id: number; name: string; jersey: string | number | null;
  position: string | null; pos: string | null; lastSeen: string;
}

export interface PlayerAvg {
  min: number; pts: number; reb: number; ast: number; stl: number; blk: number; tov: number;
  fgPct: number | null; tpPct: number | null; ftPct: number | null;
}
export interface PlayerSeason { id: number; name: string; gp: number; totals: Record<string, number>; avg: PlayerAvg }
export type PlayerStats = Record<string, Record<string, PlayerSeason>>;

export interface Meta {
  season: number; label: string; teamId: number; updatedAt: string;
  phaseWindows: { type: string; start: string; end: string }[];
}