/**
 * seasonArchive.js
 * The one place that knows which past seasons exist and how to load them.
 *
 * The list of seasons comes from /data/archives/index.json, which the data
 * pipeline rewrites on every run, so a newly archived season shows up in the
 * app without any code change.
 */

// Used only if index.json can't be loaded
const FALLBACK_SEASONS = [
  'spring_2025',
  'summer_2025',
  'fall_2025',
  'spring_2026',
  'summer_2026'
];

const SEASON_ORDER = { spring: 1, summer: 2, fall: 3 };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
  'august', 'september', 'october', 'november', 'december'];

const parseKey = (key) => {
  const [name, year] = String(key).split('_');
  return { key, name, year: parseInt(year, 10) };
};

const newestFirst = (a, b) =>
  b.year - a.year || (SEASON_ORDER[b.name] || 0) - (SEASON_ORDER[a.name] || 0);

// Resolves to null (never throws) if the file is missing or isn't JSON
async function fetchJson(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    return null;
  }
}

/**
 * Turn a year-less match date like "January 29th" into a timestamp.
 * With a season, the year follows from it (a Fall season runs into January).
 * Without one (the current season), assume the most recent past occurrence.
 */
export function dateToTime(dateString, seasonName, seasonYear) {
  const found = /([A-Za-z]+)\s+(\d{1,2})/.exec(dateString || '');
  const month = found ? MONTHS.indexOf(found[1].toLowerCase()) : -1;
  if (month === -1) return null;
  const day = parseInt(found[2], 10);

  if (seasonName && seasonYear) {
    const year = seasonName.toLowerCase() === 'fall' && month <= 5 ? seasonYear + 1 : seasonYear;
    return new Date(year, month, day).getTime();
  }

  const now = new Date();
  let candidate = new Date(now.getFullYear(), month, day);
  if (candidate > now) candidate = new Date(now.getFullYear() - 1, month, day);
  return candidate.getTime();
}

/**
 * Rebuild player stats from match results, for archived seasons that have
 * matches but no player_stats_FINAL.json. Wins and losses are racks.
 * Each match appears once per team in the data, so duplicates are skipped
 * (by date and players; older archives give the two copies different season ids).
 */
export function deriveStatsFromMatches(matches) {
  const seen = new Set();
  const players = {};

  const add = (name, team, handicap, won, lost) => {
    if (!players[name]) players[name] = { team, name, handicap, wins: 0, losses: 0 };
    const player = players[name];
    player.team = team;
    if (handicap !== null && handicap !== undefined) player.handicap = handicap;
    player.wins += won;
    player.losses += lost;
  };

  matches.forEach((match) => {
    if (!match.homePlayer || !match.awayPlayer) return;
    const key = `${match.date}|${[match.homePlayer, match.awayPlayer].sort().join('|')}`;
    if (seen.has(key)) return;
    seen.add(key);

    const homeScore = match.homeScore || 0;
    const awayScore = match.awayScore || 0;
    add(match.homePlayer, match.homeTeam, match.homeHCP, homeScore, awayScore);
    add(match.awayPlayer, match.awayTeam, match.awayHCP, awayScore, homeScore);
  });

  return Object.values(players).map((player) => {
    const total = player.wins + player.losses;
    const percentage = total > 0 ? Math.round((player.wins / total) * 1000) / 10 : 0;
    return { ...player, total, winPercentage: `${percentage}%`, division: null, derived: true };
  });
}

async function loadSeason(basePath, { key, name, year }) {
  const dir = `${basePath}/data/archives/${key}`;
  const [rawMatches, rawPlayers] = await Promise.all([
    fetchJson(`${dir}/all_matches_FINAL.json`),
    fetchJson(`${dir}/player_stats_FINAL.json`)
  ]);

  const hasMatches = Array.isArray(rawMatches);
  const hasPlayers = Array.isArray(rawPlayers);
  if (!hasMatches && !hasPlayers) return null;

  const matches = (hasMatches ? rawMatches : []).map((match) => ({
    ...match,
    sortTime: dateToTime(match.date, name, year)
  }));
  const players = (hasPlayers ? rawPlayers : deriveStatsFromMatches(matches)).map((player) => ({
    ...player,
    season_name: player.season_name || name,
    season_year: player.season_year || year
  }));
  if (matches.length === 0 && players.length === 0) return null;

  return { players, matches, season: name, year, seasonKey: key, statsDerived: !hasPlayers };
}

let cached = null;

/**
 * Every archived season, newest first. Loaded once and shared by all pages,
 * so treat the result as read-only.
 * Each season: { players, matches, season, year, seasonKey, statsDerived }
 */
export function loadArchivedSeasons(basePath = process.env.PUBLIC_URL || '') {
  if (!cached) {
    cached = (async () => {
      const index = await fetchJson(`${basePath}/data/archives/index.json`);
      const keys = Array.isArray(index) ? index.map((entry) => entry.key) : FALLBACK_SEASONS;
      const seasons = keys.map(parseKey)
        .filter((season) => season.name && !Number.isNaN(season.year))
        .sort(newestFirst);
      const loaded = await Promise.all(seasons.map((season) => loadSeason(basePath, season)));
      return loaded.filter(Boolean);
    })();
  }
  return cached;
}
