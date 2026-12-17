#!/usr/bin/env node
/**
 * Re-check the win probability model against real results.
 *
 *   node scripts/backtest-probability.mjs
 *
 * Replays every archived match in date order. Each prediction uses only the
 * information available before that match (career and season-to-date racks,
 * current handicaps), exactly as the app would have on game night.
 *
 * Note: the constants in src/utils/probability.js were fitted on this same data,
 * so these numbers are somewhat optimistic for matches already seen. The real
 * test is how the next season scores. If accuracy or calibration drifts, refit.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = path.join(root, 'public', 'data');

// The app's source files are ES modules with a .js extension; copy them so Node can import them
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'backtest-'));
const load = async (name) => {
  fs.copyFileSync(path.join(root, 'src', 'utils', `${name}.js`), path.join(tmp, `${name}.mjs`));
  return import(pathToFileURL(path.join(tmp, `${name}.mjs`)).href);
};
const { calculateWinProbability } = await load('probability');
const { dateToTime } = await load('seasonArchive');

// Seasons in order, from the archive index plus the current season
const index = JSON.parse(fs.readFileSync(path.join(data, 'archives', 'index.json')));
const order = { spring: 1, summer: 2, fall: 3 };
const seasons = index
  .sort((a, b) => a.year - b.year || order[a.name] - order[b.name])
  .filter((s) => s.hasMatches)
  .map((s) => ({ key: s.key, name: s.name, year: s.year, file: path.join(data, 'archives', s.key, 'all_matches_FINAL.json') }));
const latest = JSON.parse(fs.readFileSync(path.join(data, 'all_matches_latest.json')));
const archivedKeys = new Set(seasons.map((s) => s.key));
if (latest.length && !archivedKeys.has(latest[0].seasonId)) {
  seasons.push({ key: 'current', rows: latest });
}

const career = {};
const results = [];
for (const season of seasons) {
  const rows = (season.rows || JSON.parse(fs.readFileSync(season.file)))
    .map((m) => ({ ...m, t: dateToTime(m.date, season.rows ? undefined : season.name, season.rows ? undefined : season.year) }))
    .filter((m) => m.t !== null);
  const current = {};
  const dates = [...new Set(rows.map((m) => m.t))].sort((a, b) => a - b);

  for (const t of dates) {
    const today = rows.filter((m) => m.t === t);
    const seen = new Set();
    const unique = today.filter((m) => {
      if (!m.homePlayer || !m.awayPlayer) return false;
      const key = [m.homePlayer, m.awayPlayer].sort().join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const stat = (name, handicap) => {
      const c = career[name];
      const q = current[name] || { w: 0, l: 0 };
      const racks = c ? c.w + c.l : 0;
      return {
        name, handicap,
        historicalWinRate: racks > 0 ? c.w / racks : null,
        totalValidMatches: racks,
        winPercentage: `${q.w + q.l > 0 ? ((q.w / (q.w + q.l)) * 100).toFixed(1) : 0}%`,
        total: q.w + q.l
      };
    };

    for (const m of unique) {
      if (!m.winner || m.winner === 'Tie') continue;
      const home = stat(m.homePlayer, m.homeHCP);
      const away = stat(m.awayPlayer, m.awayHCP);
      results.push({
        season: season.key,
        p: calculateWinProbability(home.name, away.name, [home, away], []),
        y: m.winner === m.homePlayer ? 1 : 0
      });
    }

    for (const m of unique) {
      for (const [name, won, lost] of [[m.homePlayer, m.homeScore || 0, m.awayScore || 0], [m.awayPlayer, m.awayScore || 0, m.homeScore || 0]]) {
        career[name] ??= { w: 0, l: 0 };
        career[name].w += won; career[name].l += lost;
        current[name] ??= { w: 0, l: 0 };
        current[name].w += won; current[name].l += lost;
      }
    }
  }
}

const logLoss = (rows) => -rows.reduce((s, r) => s + (r.y ? Math.log(r.p) : Math.log(1 - r.p)), 0) / rows.length;
const accuracy = (rows) => rows.filter((r) => (r.p > 0.5) === (r.y === 1)).length / rows.length;
const pct = (x) => `${(x * 100).toFixed(1)}%`;

console.log(`Matches scored: ${results.length}`);
console.log(`Coin flip: log loss ${Math.log(2).toFixed(4)}`);
console.log(`Model:     log loss ${logLoss(results).toFixed(4)}, picks the winner ${pct(accuracy(results))}\n`);

console.log('By season:');
for (const key of [...new Set(results.map((r) => r.season))]) {
  const rows = results.filter((r) => r.season === key);
  console.log(`  ${key.padEnd(14)} n=${String(rows.length).padStart(4)}  log loss ${logLoss(rows).toFixed(4)}  accuracy ${pct(accuracy(rows))}`);
}

console.log('\nCalibration (when the model says X, how often does the home-listed player win?):');
const bins = [0, 0.35, 0.45, 0.5, 0.55, 0.65, 1.01];
for (let i = 0; i < bins.length - 1; i++) {
  const rows = results.filter((r) => r.p >= bins[i] && r.p < bins[i + 1]);
  if (!rows.length) continue;
  const predicted = rows.reduce((s, r) => s + r.p, 0) / rows.length;
  const actual = rows.reduce((s, r) => s + r.y, 0) / rows.length;
  console.log(`  ${pct(bins[i])}-${pct(Math.min(bins[i + 1], 1))}  n=${String(rows.length).padStart(4)}  predicted ${pct(predicted)}  actual ${pct(actual)}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
