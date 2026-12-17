/**
 * Win probability between two players.
 *
 * The model has two parts, added together in log-odds:
 *
 *   logit(P(home player wins)) =
 *       RATING_WEIGHT * (rating(home) - rating(away))
 *     + handicap-gap effect (home HCP - away HCP)
 *
 * 1. Rating: a player's rack win rate (career if known, otherwise this season),
 *    pulled toward 50% when they have few racks played, then turned into log-odds.
 * 2. Handicap gap: in this league the handicap spots do not fully even things out.
 *    At equal strength the player with the LOWER handicap wins more often when the
 *    gap is 1 or 2, and the HIGHER handicap is favored once the gap reaches 3+.
 *
 * Constants were fitted on 5,400+ matches (summer 2025 - fall 2026) and tested by
 * predicting each season using only earlier seasons. See scripts/backtest-probability.mjs
 * to re-check them as new data arrives.
 *
 * The function is symmetric: P(A beats B) + P(B beats A) = 1.
 */

const MODEL = {
  // Racks needed before a player's own record outweighs the 50% starting point
  SHRINK: 10,

  // How much one unit of rating difference (in log-odds) counts
  RATING_WEIGHT: 0.991,

  // Effect on the HOME player's log-odds when home HCP is higher than away HCP
  // by 1, 2, 3, 4, 5+. When home HCP is lower, the same value applies with the sign flipped.
  HANDICAP_GAP_EFFECT: [0, -0.484, -0.235, 0.320, 0.448, 0.437],

  // Never claim certainty
  MIN_PROBABILITY: 0.1,
  MAX_PROBABILITY: 0.9,

  BASELINE_PROBABILITY: 0.5
};

const logOdds = (p) => {
  const bounded = Math.min(0.9999, Math.max(0.0001, p));
  return Math.log(bounded / (1 - bounded));
};

const fromLogOdds = (x) => 1 / (1 + Math.exp(-x));

/**
 * A player's strength as log-odds: shrunk rack win rate, 0 = average.
 * Uses the career record when available, otherwise the current season.
 */
export function playerRating(player) {
  let rate = null;
  let racks = 0;

  if (Number.isFinite(player.historicalWinRate) && player.totalValidMatches > 0) {
    rate = player.historicalWinRate;
    racks = player.totalValidMatches;
  } else {
    const current = parseFloat(player.winPercentage) / 100;
    const total = Number.isFinite(player.total)
      ? player.total
      : (player.wins || 0) + (player.losses || 0);
    if (Number.isFinite(current) && total > 0) {
      rate = current;
      racks = total;
    }
  }

  if (rate === null) return 0;

  const weight = racks / (racks + MODEL.SHRINK);
  const shrunk = weight * rate + (1 - weight) * MODEL.BASELINE_PROBABILITY;
  return logOdds(shrunk);
}

/**
 * Log-odds effect of the handicap gap on the home player.
 */
export function handicapGapEffect(homeHandicap, awayHandicap) {
  const gap = Number(homeHandicap) - Number(awayHandicap);
  if (!Number.isFinite(gap) || gap === 0) return 0;

  const size = Math.min(Math.abs(gap), MODEL.HANDICAP_GAP_EFFECT.length - 1);
  return Math.sign(gap) * MODEL.HANDICAP_GAP_EFFECT[size];
}

/**
 * Probability that the home player beats the away player.
 * Same signature as before; allMatches is no longer needed but is still accepted.
 */
export function calculateWinProbability(homePlayerName, awayPlayerName, teamStats, allMatches) {
  if (!homePlayerName || !awayPlayerName || !teamStats) {
    return MODEL.BASELINE_PROBABILITY;
  }

  const homePlayer = teamStats.find(p => p.name === homePlayerName);
  const awayPlayer = teamStats.find(p => p.name === awayPlayerName);
  if (!homePlayer || !awayPlayer) {
    return MODEL.BASELINE_PROBABILITY;
  }

  const score =
    MODEL.RATING_WEIGHT * (playerRating(homePlayer) - playerRating(awayPlayer)) +
    handicapGapEffect(homePlayer.handicap, awayPlayer.handicap);

  return Math.min(MODEL.MAX_PROBABILITY, Math.max(MODEL.MIN_PROBABILITY, fromLogOdds(score)));
}

/**
 * Legacy compatibility functions
 */
export function calculateWinRatesByHandicap(playerName, allMatches) {
  return {
    higher: MODEL.BASELINE_PROBABILITY,
    equal: MODEL.BASELINE_PROBABILITY,
    lower: MODEL.BASELINE_PROBABILITY
  };
}

export function getHeadToHeadRecordLegacy(player1, player2, allMatches) {
  return {
    player1Wins: 0,
    player2Wins: 0,
    totalMatches: 0
  };
}
