/*Helper function to make a matrix copy*/
export function makeMatrixCopy(matrix) {
  return matrix.map(row => [...row]);
}

/**
 * Helper function to determine if home player selects blind based on game number and coin flip
 * @param {number} gameNum - The game number (1-4)
 * @param {boolean} wonCoinFlip - Whether the home team won the coin flip
 * @returns {boolean} - True if home team selects blind, false otherwise
 */
export function isHomeSelectingBlind(gameNum, wonCoinFlip) {
  // For WON coin flip: Home blind for Games 2, 3; Away blind for Games 1, 4
  // For LOST coin flip: Home blind for Games 1, 4; Away blind for Games 2, 3
  return (wonCoinFlip && (gameNum === 2 || gameNum === 3)) || 
         (!wonCoinFlip && (gameNum === 1 || gameNum === 4));
}

/**
 * How the league decides a team night (confirmed against official results):
 * four individual matches are played. Winning 3 or 4 wins the night. On a 2-2 split
 * the team with more total racks wins, and only an exact tie in racks goes to a
 * tiebreaker game.
 *
 * The constants below come from 1,290 real team nights (summer 2025 - fall 2026):
 * - On a 2-2 split, the stronger team (higher total of its match win probabilities)
 *   wins the rack count more often, because favorites win by more racks and lose
 *   by fewer. Fitted: log-odds = RACK_COUNT_STRENGTH_WEIGHT * (sum of probabilities - 2).
 * - About 1 in 10 two-two nights ends level on racks (RACK_TIE_RATE) and goes to a
 *   single tiebreaker game, treated as 50/50.
 */
const RACK_COUNT_STRENGTH_WEIGHT = 1.4;
const RACK_TIE_RATE = 0.1;

// Each +10 points of match win probability is worth about 0.73 racks of margin
const EXPECTED_RACKS_PER_PROBABILITY = 7.3;

/**
 * Expected rack margin for one match, given the player's win probability
 * @param {number} winProbability - Probability of winning the match
 * @returns {number} - Expected racks won minus racks lost
 */
function calculateExpectedGameDifferential(winProbability) {
  return EXPECTED_RACKS_PER_PROBABILITY * (winProbability - 0.5);
}

/**
 * Probability that the team wins the night, from each match's win probability.
 * Matches are treated as independent.
 * @param {Array<number>} matchProbabilities - Win probability of each of the team's matches
 * @returns {Object} - { teamWinProb, expectedMatchWins, expectedGameDiff }
 */
export function calculateTeamWinProbability(matchProbabilities) {
  const n = matchProbabilities.length;
  const half = n / 2;

  // Chance of winning the rack count after an even split of the matches
  const strength = matchProbabilities.reduce((sum, p) => sum + p, 0) - half;
  const rackCountWin = 1 / (1 + Math.exp(-RACK_COUNT_STRENGTH_WEIGHT * strength));
  const evenSplitWin = (1 - RACK_TIE_RATE) * rackCountWin + RACK_TIE_RATE * 0.5;

  // Probability of winning exactly k matches, built up one match at a time
  let distribution = [1];
  matchProbabilities.forEach(p => {
    const next = new Array(distribution.length + 1).fill(0);
    distribution.forEach((chance, wins) => {
      next[wins] += chance * (1 - p);
      next[wins + 1] += chance * p;
    });
    distribution = next;
  });

  let teamWinProb = 0;
  let expectedMatchWins = 0;
  distribution.forEach((chance, wins) => {
    expectedMatchWins += wins * chance;
    if (wins > half) teamWinProb += chance;
    else if (wins === half) teamWinProb += chance * evenSplitWin;
  });

  const expectedGameDiff = matchProbabilities.reduce(
    (sum, p) => sum + calculateExpectedGameDifferential(p), 0
  );

  return {
    teamWinProb,
    expectedMatchWins,
    expectedGameDiff
  };
}

/**
 * Enhanced evaluation function that considers actual winning conditions
 * @param {Array<Array<number>>} winProbMatrix - Matrix of win probabilities
 * @param {Array<number>} assignment - Current assignment [playerIndex for each opponent]
 * @returns {Object} - { score, teamWinProb, expectedMatches, expectedGameDiff }
 */

/*
//Commented because we don't use evaluateAssignment anymore

function evaluateAssignment(winProbMatrix, assignment) {
  const matchProbs = assignment.map((playerIdx, oppIdx) => {
    return playerIdx < winProbMatrix.length ? winProbMatrix[playerIdx][oppIdx] : 0;
  });
  
  const teamStats = calculateTeamWinProbability(matchProbs);
  
  // Score primarily based on team win probability
  // Secondary consideration for expected game differential (for tiebreaker scenarios)
  const score = teamStats.teamWinProb * 1000 + teamStats.expectedGameDiff;
  
  return {
    score,
    ...teamStats,
    matchProbs
  };
}*/

/**
 * Implementation of the Hungarian algorithm for optimal assignment problems
 * Modified to work with win probabilities instead of costs
 * @param {Array<Array<number>>} winProbMatrix - Win probability matrix
 * @returns {Array<Array<number>>} - Optimal assignments as [row, column] pairs
 */
export function hungarianOptimalAssignment(winProbMatrix) {
  if (!winProbMatrix || winProbMatrix.length === 0) return [];
  
  try {
    // Convert win probabilities to costs (1 - probability)
    const costMatrix = winProbMatrix.map(row => row.map(prob => 1 - prob));
    
    const m = costMatrix.length;
    const n = costMatrix[0].length;
    
    // Make a deep copy of the cost matrix
    const cost = makeMatrixCopy(costMatrix);
    
    // Step 1: Subtract row minima
    for (let i = 0; i < m; i++) {
      let minVal = Infinity;
      for (let j = 0; j < n; j++) {
        if (typeof cost[i][j] !== "number" || isNaN(cost[i][j])) {
          cost[i][j] = 0.5;
        }
        if (cost[i][j] < minVal) {
          minVal = cost[i][j];
        }
      }
      if (minVal !== Infinity) {
        for (let j = 0; j < n; j++) {
          cost[i][j] -= minVal;
        }
      }
    }

    // Step 2: Subtract column minima
    for (let j = 0; j < n; j++) {
      let minVal = Infinity;
      for (let i = 0; i < m; i++) {
        if (cost[i][j] < minVal) {
          minVal = cost[i][j];
        }
      }
      if (minVal !== Infinity) {
        for (let i = 0; i < m; i++) {
          cost[i][j] -= minVal;
        }
      }
    }

    // Initialize key data structures
    const rowCovered = Array(m).fill(false);
    const colCovered = Array(n).fill(false);
    const starMatrix = Array(m).fill().map(() => Array(n).fill(false));
    const primeMatrix = Array(m).fill().map(() => Array(n).fill(false));

    // Find initial zeros and star them
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (Math.abs(cost[i][j]) < 0.0001 && !rowCovered[i] && !colCovered[j]) {
          starMatrix[i][j] = true;
          rowCovered[i] = true;
          colCovered[j] = true;
        }
      }
    }

    // Reset covers
    rowCovered.fill(false);
    colCovered.fill(false);

    // Cover columns with starred zeros
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (starMatrix[i][j]) {
          colCovered[j] = true;
        }
      }
    }

    // Main algorithm loop
    while (colCovered.some((col) => !col)) {
      // Find uncovered zero
      let row = -1, col = -1;
      for (let i = 0; i < m; i++) {
        if (rowCovered[i]) continue;
        for (let j = 0; j < n; j++) {
          if (colCovered[j]) continue;
          if (Math.abs(cost[i][j]) < 0.0001) {
            row = i;
            col = j;
            break;
          }
        }
        if (row !== -1) break;
      }

      if (row === -1) {
        // No uncovered zero found, adjust matrix
        let minVal = Infinity;
        for (let i = 0; i < m; i++) {
          if (rowCovered[i]) continue;
          for (let j = 0; j < n; j++) {
            if (colCovered[j]) continue;
            if (cost[i][j] < minVal) {
              minVal = cost[i][j];
            }
          }
        }

        for (let i = 0; i < m; i++) {
          if (rowCovered[i]) {
            for (let j = 0; j < n; j++) {
              cost[i][j] += minVal;
            }
          }
        }

        for (let j = 0; j < n; j++) {
          if (!colCovered[j]) {
            for (let i = 0; i < m; i++) {
              cost[i][j] -= minVal;
            }
          }
        }
        continue;
      }

      // Prime the uncovered zero
      primeMatrix[row][col] = true;

      // Check for starred zero in row
      let starCol = -1;
      for (let j = 0; j < n; j++) {
        if (starMatrix[row][j]) {
          starCol = j;
          break;
        }
      }

      if (starCol === -1) {
        // No starred zero in row, construct augmenting path
        const path = [[row, col]];

        while (true) {
          let starRow = -1;
          for (let i = 0; i < m; i++) {
            if (starMatrix[i][path[path.length - 1][1]]) {
              starRow = i;
              break;
            }
          }
          if (starRow === -1) break;

          path.push([starRow, path[path.length - 1][1]]);

          let primeCol = -1;
          for (let j = 0; j < n; j++) {
            if (primeMatrix[starRow][j]) {
              primeCol = j;
              break;
            }
          }
          path.push([starRow, primeCol]);
        }

        // Augment path
        for (let i = 0; i < path.length; i++) {
          const [pathRow, pathCol] = path[i];
          if (starMatrix[pathRow][pathCol]) {
            starMatrix[pathRow][pathCol] = false;
          } else {
            starMatrix[pathRow][pathCol] = true;
          }
        }

        // Reset
        for (let i = 0; i < m; i++) {
          for (let j = 0; j < n; j++) {
            primeMatrix[i][j] = false;
          }
        }
        rowCovered.fill(false);
        colCovered.fill(false);

        for (let i = 0; i < m; i++) {
          for (let j = 0; j < n; j++) {
            if (starMatrix[i][j]) {
              colCovered[j] = true;
            }
          }
        }
      } else {
        // Cover row and uncover column
        rowCovered[row] = true;
        colCovered[starCol] = false;
      }
    }

    // Extract assignments
    const assignments = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (starMatrix[i][j]) {
          assignments.push([i, j]);
        }
      }
    }

    return assignments;
  } catch (error) {
    console.error("Error in Hungarian algorithm:", error);
    return [];
  }
}

/**
 * Find the optimal player to select blind based on team win probability
 * @param {Array} availableHomePlayers - List of available home players
 * @param {Array} availableAwayPlayers - List of available away players
 * @param {Array} teamStats - All team statistics
 * @param {Array} allMatches - All match history data
 * @param {Function} calculateWinProbability - Win probability function
 * @param {Array<number>} fixedMatchProbabilities - Win probabilities of matchups already set for earlier games,
 *   so the team win probability covers the whole night, not just the games still open
 * @returns {Object|null} - The optimal player to select with analysis
 */
export function findOptimalBlindPlayer(availableHomePlayers, availableAwayPlayers, teamStats, allMatches, calculateWinProbability, fixedMatchProbabilities = []) {
  if (availableHomePlayers.length === 1) {
    return availableHomePlayers[0];
  }
  
  if (availableAwayPlayers.length === 0) {
    return availableHomePlayers[0];
  }
  
  // Create win probability matrix
  const winProbMatrix = [];
  for (const homePlayer of availableHomePlayers) {
    const row = [];
    for (const awayPlayer of availableAwayPlayers) {
      const winProb = calculateWinProbability(
        homePlayer.name,
        awayPlayer.name,
        teamStats,
        allMatches
      );
      row.push(winProb);
    }
    winProbMatrix.push(row);
  }
  
  // Try all possible blind selections and evaluate outcomes
  let bestPlayer = null;
  let bestTeamWinProb = -1;
  let bestAnalysis = null;
  
  for (let playerIdx = 0; playerIdx < availableHomePlayers.length; playerIdx++) {
    const player = availableHomePlayers[playerIdx];
    
    // Create matrix for remaining players after this selection
    const remainingMatrix = winProbMatrix.filter((_, idx) => idx !== playerIdx);
    
    if (remainingMatrix.length === 0) {
      // This is the last player
      const avgWinProb = winProbMatrix[playerIdx].reduce((a, b) => a + b, 0) / winProbMatrix[playerIdx].length;
      if (avgWinProb > bestTeamWinProb) {
        bestTeamWinProb = avgWinProb;
        bestPlayer = player;
        bestAnalysis = {
          type: 'single-player',
          avgWinProb,
          analysis: `Last remaining player with ${Math.round(avgWinProb * 100)}% average win rate`
        };
      }
      continue;
    }
    
    // Pad matrix if needed
    while (remainingMatrix.length < availableAwayPlayers.length) {
      remainingMatrix.push(Array(availableAwayPlayers.length).fill(0));
    }
    
    // Run Hungarian on remaining matchups
    const assignments = hungarianOptimalAssignment(remainingMatrix);
    
    // Calculate expected team win probability across all possible opponent responses
    let totalTeamWinProb = 0;
    
    for (let oppIdx = 0; oppIdx < availableAwayPlayers.length; oppIdx++) {
      // Probability of this player against this opponent
      const thisMatchProb = winProbMatrix[playerIdx][oppIdx];
      
      // Get optimal assignment for remaining players/opponents
      const remainingProbs = [];
      const remainingOpponents = availableAwayPlayers.filter((_, idx) => idx !== oppIdx);
      
      assignments.forEach(([rowIdx, colIdx]) => {
        if (rowIdx < availableHomePlayers.length - 1 && colIdx < remainingOpponents.length) {
          // Map back to original indices
          const origPlayerIdx = rowIdx >= playerIdx ? rowIdx + 1 : rowIdx;
          const origOppIdx = colIdx >= oppIdx ? colIdx + 1 : colIdx;
          if (origPlayerIdx < winProbMatrix.length && origOppIdx < winProbMatrix[0].length) {
            remainingProbs.push(winProbMatrix[origPlayerIdx][origOppIdx]);
          }
        }
      });
      
      // Calculate team win probability for this scenario
      const allMatchProbs = [...fixedMatchProbabilities, thisMatchProb, ...remainingProbs];
      const teamResult = calculateTeamWinProbability(allMatchProbs);
      
      // Weight by probability of opponent selecting this player (assume uniform)
      totalTeamWinProb += teamResult.teamWinProb / availableAwayPlayers.length;
    }
    
    if (totalTeamWinProb > bestTeamWinProb) {
      bestTeamWinProb = totalTeamWinProb;
      bestPlayer = player;
      
      // Create detailed analysis
      const avgIndividualWinProb = winProbMatrix[playerIdx].reduce((a, b) => a + b, 0) / winProbMatrix[playerIdx].length;
      bestAnalysis = {
        type: 'hungarian-optimized',
        overallWinRate: bestTeamWinProb,
        avgIndividualWinProb,
        analysis: `Optimal for maximizing team win probability (${Math.round(bestTeamWinProb * 100)}% team win rate)`,
        optimalAssignments: [] // Could be populated with expected matchups
      };
    }
  }
  
  if (bestPlayer && bestAnalysis) {
    bestPlayer.hungarianAnalysis = bestAnalysis;
  }
  
  return bestPlayer;
}

/**
 * Enhanced function to find the best player to respond to an opponent's choice
 * Now considers actual winning conditions and strategic punting
 * @param {number} gameNumber - Current game number
 * @param {Object} opponentPlayer - The opponent player
 * @param {Array} availableHomePlayers - List of available home players
 * @param {Array} availableAwayPlayers - List of available away players
 * @param {Object} selectedPlayers - Currently selected players for all games
 * @param {Array} teamStats - All team statistics
 * @param {Array} allMatches - All match history data
 * @returns {Object|null} - The best player to select
 */
export function findBestResponsePlayer(
  gameNumber, 
  opponentPlayer, 
  availableHomePlayers, 
  availableAwayPlayers, 
  selectedPlayers, 
  teamStats, 
  allMatches,
  calculateWinProbability
) {
  if (availableHomePlayers.length === 1) {
    return availableHomePlayers[0];
  }
  
  const remainingAwayPlayers = availableAwayPlayers.filter(p => p.name !== opponentPlayer.name);
  
  // Calculate matches already played
  /*const matchesPlayed = gameNumber - 1;*/
  let currentMatchWins = 0;
  /*let currentGameDiff = 0;*/
  const playedMatchProbs = [];
  
  // Count wins from already played games
  for (let i = 1; i < gameNumber; i++) {
    const game = `game${i}`;
    if (selectedPlayers[game]?.home && selectedPlayers[game]?.away) {
      const prob = calculateWinProbability(
        selectedPlayers[game].home.name,
        selectedPlayers[game].away.name,
        teamStats,
        allMatches
      );
      playedMatchProbs.push(prob);
      // For simplicity, assume match was won if probability > 0.5
     /* if (prob > 0.5) currentMatchWins++;
      currentGameDiff += calculateExpectedGameDifferential(prob);*/
    }
  }
  
  // STRATEGIC PUNTING CHECK
  // If opponent is very strong and we can likely win the remaining matches without this one
  const matchProbsAgainstOpponent = availableHomePlayers.map(p => 
    calculateWinProbability(p.name, opponentPlayer.name, teamStats, allMatches)
  );
  const bestProbAgainstOpponent = Math.max(...matchProbsAgainstOpponent);
  
  // Consider punting if:
  // 1. Best win probability against this opponent is very low (< 30%)
  // 2. We can still achieve 3 total wins without this match
  const shouldConsiderPunt = bestProbAgainstOpponent < 0.3 && 
                           currentMatchWins + (4 - gameNumber) >= 3;
  
  if (shouldConsiderPunt && remainingAwayPlayers.length > 0) {
    // Check if we can reliably win remaining matches
    const remainingWinProbs = [];
    
    // Quick estimation: use average win probabilities for remaining matches
    for (const homePlayer of availableHomePlayers) {
      let avgProb = 0;
      for (const awayPlayer of remainingAwayPlayers) {
        avgProb += calculateWinProbability(
          homePlayer.name,
          awayPlayer.name,
          teamStats,
          allMatches
        );
      }
      remainingWinProbs.push(avgProb / remainingAwayPlayers.length);
    }
    
    // If we have players who can win remaining matches with high probability
    const highProbPlayers = remainingWinProbs.filter(p => p > 0.7).length;
    if (highProbPlayers >= remainingAwayPlayers.length) {
      // PUNT: Select weakest player
      const weakestPlayerIdx = matchProbsAgainstOpponent.indexOf(Math.min(...matchProbsAgainstOpponent));
      console.log(`Strategic punt: Selecting weakest player against ${opponentPlayer.name} (${Math.round(bestProbAgainstOpponent * 100)}% best case)`);
      return availableHomePlayers[weakestPlayerIdx];
    }
  }
  
  // STANDARD OPTIMIZATION
  // Create win probability matrix for all remaining matchups
  const winProbMatrix = [];
  for (const homePlayer of availableHomePlayers) {
    const row = [];
    
    // First column: current opponent
    row.push(calculateWinProbability(
      homePlayer.name,
      opponentPlayer.name,
      teamStats,
      allMatches
    ));
    
    // Other columns: remaining opponents
    for (const awayPlayer of remainingAwayPlayers) {
      row.push(calculateWinProbability(
        homePlayer.name,
        awayPlayer.name,
        teamStats,
        allMatches
      ));
    }
    
    winProbMatrix.push(row);
  }
  
  // Pad matrix if needed
  while (winProbMatrix.length < 1 + remainingAwayPlayers.length) {
    winProbMatrix.push(Array(1 + remainingAwayPlayers.length).fill(0));
  }
  
  // Run Hungarian algorithm
  const assignments = hungarianOptimalAssignment(winProbMatrix);
  
  // Find which player is assigned to current opponent
  let selectedHomePlayerIndex = -1;
  for (const [rowIdx, colIdx] of assignments) {
    if (colIdx === 0 && rowIdx < availableHomePlayers.length) {
      selectedHomePlayerIndex = rowIdx;
      break;
    }
  }
  
  // If no assignment found, use player with best individual matchup
  if (selectedHomePlayerIndex === -1) {
    selectedHomePlayerIndex = matchProbsAgainstOpponent.indexOf(Math.max(...matchProbsAgainstOpponent));
  }
  
  // Calculate expected team outcome with this selection
  const selectedMatchProbs = [...playedMatchProbs];
  assignments.forEach(([rowIdx, colIdx]) => {
    if (rowIdx < availableHomePlayers.length && colIdx < winProbMatrix[0].length) {
      selectedMatchProbs.push(winProbMatrix[rowIdx][colIdx]);
    }
  });
  
  const teamResult = calculateTeamWinProbability(selectedMatchProbs);
  
  console.log(`Selected ${availableHomePlayers[selectedHomePlayerIndex].name} for Game ${gameNumber}`);
  console.log(`Expected team win probability: ${Math.round(teamResult.teamWinProb * 100)}%`);
  console.log(`Expected match wins: ${teamResult.expectedMatchWins.toFixed(1)}`);
  console.log(`Expected game differential: ${teamResult.expectedGameDiff > 0 ? '+' : ''}${teamResult.expectedGameDiff.toFixed(1)}`);
  
  return availableHomePlayers[selectedHomePlayerIndex];
}