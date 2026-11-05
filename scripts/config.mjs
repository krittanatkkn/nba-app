export const CONFIG = {
  API_BASE: 'https://nba.highlightly.net',
  LEAGUE: 'NBA',
  SEASON: 2027,            // Highlightly numbers a season by the year it ENDS (2026-27 = 2027)
  TEAM_ID: 43,             // Golden State Warriors
  ROSTER_GAMES: 3,         // roster = players listed in the last N finished games
  KEY_RESERVE: 5,          // stop calling the API when this few daily requests remain
  MAX_DETAIL_REQUESTS: 30, // cap on box-score/lineup requests in one run
  JERSEY_OVERRIDES: {},   // fill gaps in the provider's data, e.g. { 12345: '0' }  (player id: number as text)
};

export const seasonLabel = (s = CONFIG.SEASON) => `${s - 1}-${String(s).slice(-2)}`;