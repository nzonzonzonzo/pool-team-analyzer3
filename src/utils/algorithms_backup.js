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
 * Implementation of the Hungarian algorithm for optimal assignment problems
 * @param {Array<Array<number>>} matrix - Cost matrix where each cell represents the cost of assigning a player to an opponent
 * @returns {Array<Array<number>>} - Optimal assignments as [row, column] pairs
 */
export function hungarianOptimalAssignment(matrix) {
  if (!matrix || matrix.length === 0) return [];
  
  try {
    // Make a deep copy of the cost matrix
    const cost = makeMatrixCopy(matrix);
    const m = cost.length;
    const n = cost[0].length;
    
    // Step 1: Subtract row minima
    for (let i = 0; i < m; i++) {
      // Find minimum value in row
      let minVal = Infinity;
      for (let j = 0; j < n; j++) {
        if (typeof cost[i][j] !== "number" || isNaN(cost[i][j])) {
          cost[i][j] = 0.5; // Default to 0.5 if invalid
        }

        if (cost[i][j] < minVal) {
          minVal = cost[i][j];
        }
      }

      // Subtract minimum from each element in the row
      if (minVal !== Infinity) {
        for (let j = 0; j < n; j++) {
          cost[i][j] -= minVal;
        }
      }
    }

    // Step 2: Subtract column minima
    for (let j = 0; j < n; j++) {
      // Find minimum value in column
      let minVal = Infinity;
      for (let i = 0; i < m; i++) {
        if (cost[i][j] < minVal) {
          minVal = cost[i][j];
        }
      }

      // Subtract minimum from each element in the column
      if (minVal !== Infinity) {
        for (let i = 0; i < m; i++) {
          cost[i][j] -= minVal;
        }
      }
    }

    // Initialize key data structures for the Hungarian algorithm
    const rowCovered = Array(m).fill(false);
    const colCovered = Array(n).fill(false);
    const starMatrix = Array(m)
      .fill()
      .map(() => Array(n).fill(false));
    const primeMatrix = Array(m)
      .fill()
      .map(() => Array(n).fill(false));

    // Find all zeros and star them if possible
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (Math.abs(cost[i][j]) < 0.0001 && !rowCovered[i] && !colCovered[j]) {
          starMatrix[i][j] = true;
          rowCovered[i] = true;
          colCovered[j] = true;
        }
      }
    }

    // Reset row and column covered arrays
    rowCovered.fill(false);
    colCovered.fill(false);

    // Cover all columns containing starred zeros
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (starMatrix[i][j]) {
          colCovered[j] = true;
        }
      }
    }

    // Main algorithm loop
    while (colCovered.some((col) => !col)) {
      // Find an uncovered zero
      let row = -1,
        col = -1;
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

      // If no uncovered zero found, create new zeros by adjusting the matrix
      if (row === -1) {
        // Find the smallest uncovered value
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

        // Add minValue to every covered row
        for (let i = 0; i < m; i++) {
          if (rowCovered[i]) {
            for (let j = 0; j < n; j++) {
              cost[i][j] += minVal;
            }
          }
        }

        // Subtract minValue from every uncovered column
        for (let j = 0; j < n; j++) {
          if (!colCovered[j]) {
            for (let i = 0; i < m; i++) {
              cost[i][j] -= minVal;
            }
          }
        }

        continue; // Continue the main loop
      }

      // Prime the found uncovered zero
      primeMatrix[row][col] = true;

      // Check if there is a starred zero in the row
      let starCol = -1;
      for (let j = 0; j < n; j++) {
        if (starMatrix[row][j]) {
          starCol = j;
          break;
        }
      }

      if (starCol === -1) {
        // No starred zero in the row, we have an augmenting path
        // Construct the augmenting path
        const path = [[row, col]];

        while (true) {
          // Find a starred zero in the column
          let starRow = -1;
          for (let i = 0; i < m; i++) {
            if (starMatrix[i][path[path.length - 1][1]]) {
              starRow = i;
              break;
            }
          }

          if (starRow === -1) break; // No starred zero found, path is complete

          // Add the starred zero to the path
          path.push([starRow, path[path.length - 1][1]]);

          // Find a primed zero in the row
          let primeCol = -1;
          for (let j = 0; j < n; j++) {
            if (primeMatrix[starRow][j]) {
              primeCol = j;
              break;
            }
          }

          // Add the primed zero to the path
          path.push([starRow, primeCol]);
        }

        // Augment the path - convert starred to non-starred and vice versa
        for (let i = 0; i < path.length; i++) {
          const [pathRow, pathCol] = path[i];

          if (starMatrix[pathRow][pathCol]) {
            starMatrix[pathRow][pathCol] = false;
          } else {
            starMatrix[pathRow][pathCol] = true;
          }
        }

        // Reset primeMatrix and coverings
        for (let i = 0; i < m; i++) {
          for (let j = 0; j < n; j++) {
            primeMatrix[i][j] = false;
          }
        }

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
      } else {
        // There is a starred zero in the row
        // Cover the row and uncover the column with the starred zero
        rowCovered[row] = true;
        colCovered[starCol] = false;
      }
    }

    // Extract the assignments from the starred zeros
    const hungarianAssignments = [];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        if (starMatrix[i][j]) {
          hungarianAssignments.push([i, j]);
        }
      }
    }

    return hungarianAssignments;
  } catch (error) {
    console.error("Error in Hungarian algorithm:", error);
    return [];
  }
}

/**
 * SIMPLIFIED: Find optimal blind player - focuses on what actually works
 * @param {Array} availableHomePlayers - Available home players
 * @param {Array} availableAwayPlayers - Available away players  
 * @param {Array} teamStats - All team statistics
 * @param {Array} allMatches - All match history
 * @param {Function} calculateWinProbability - Win probability function
 * @returns {Object} - Best player with reasoning
 */
export function findOptimalBlindPlayer(availableHomePlayers, availableAwayPlayers, teamStats, allMatches, calculateWinProbability) {
  if (availableHomePlayers.length <= 1) {
    return availableHomePlayers[0];
  }
  
  if (availableAwayPlayers.length === 0) {
    return availableHomePlayers[0];
  }
  
  console.log("=== SIMPLIFIED HUNGARIAN BLIND SELECTION ===");
  console.log(`Testing ${availableHomePlayers.length} home players against ${availableAwayPlayers.length} away players`);
  
  // SIMPLE APPROACH: For each potential blind player, calculate what happens
  let bestPlayer = null;
  let bestScore = -1;
  
  for (const candidatePlayer of availableHomePlayers) {
    console.log(`\n--- Testing ${candidatePlayer.name} as blind choice ---`);
    
    // Calculate this player's average performance as blind
    const avgBlindPerformance = availableAwayPlayers.reduce((sum, opponent) => {
      return sum + calculateWinProbability(candidatePlayer.name, opponent.name, teamStats, allMatches);
    }, 0) / availableAwayPlayers.length;
    
    console.log(`${candidatePlayer.name} average blind performance: ${(avgBlindPerformance * 100).toFixed(1)}%`);
    
    // Get remaining players after this choice
    const remainingHomePlayers = availableHomePlayers.filter(p => p.name !== candidatePlayer.name);
    
    if (remainingHomePlayers.length === 0) {
      // This is the only player
      if (avgBlindPerformance > bestScore) {
        bestScore = avgBlindPerformance;
        bestPlayer = candidatePlayer;
      }
      continue;
    }
    
    // Create matrix of remaining players vs all opponents
    const winMatrix = [];
    for (let i = 0; i < remainingHomePlayers.length; i++) {
      const row = [];
      for (let j = 0; j < availableAwayPlayers.length; j++) {
        const winProb = calculateWinProbability(
          remainingHomePlayers[i].name, 
          availableAwayPlayers[j].name, 
          teamStats, 
          allMatches
        );
        row.push(winProb);
      }
      winMatrix.push(row);
    }
    
    // Convert to cost matrix: higher win prob = lower cost
    const maxWinProb = Math.max(...winMatrix.flat());
    const costMatrix = winMatrix.map(row => 
      row.map(winProb => maxWinProb - winProb)
    );
    
    // Make square matrix by padding
    const maxDim = Math.max(costMatrix.length, costMatrix[0]?.length || 0);
    
    // Pad with high costs
    while (costMatrix.length < maxDim) {
      costMatrix.push(Array(maxDim).fill(maxWinProb));
    }
    costMatrix.forEach(row => {
      while (row.length < maxDim) {
        row.push(maxWinProb);
      }
    });
    
    // Run Hungarian algorithm
    const assignments = hungarianOptimalAssignment(costMatrix);
    
    // Calculate the total win probability from optimal assignments
    let optimalAssignmentScore = 0;
    let validAssignments = 0;
    
    console.log("Optimal future assignments:");
    for (const [homeIdx, awayIdx] of assignments) {
      if (homeIdx < remainingHomePlayers.length && awayIdx < availableAwayPlayers.length) {
        const homePlayer = remainingHomePlayers[homeIdx];
        const awayPlayer = availableAwayPlayers[awayIdx];
        const winProb = winMatrix[homeIdx][awayIdx];
        
        optimalAssignmentScore += winProb;
        validAssignments++;
        
        console.log(`  ${homePlayer.name} vs ${awayPlayer.name}: ${(winProb * 100).toFixed(1)}%`);
      }
    }
    
    // Calculate overall scenario score
    let scenarioScore;
    if (validAssignments > 0) {
      const avgOptimalScore = optimalAssignmentScore / validAssignments;
      // Simple average: blind performance + optimal future performance
      scenarioScore = (avgBlindPerformance + avgOptimalScore) / 2;
    } else {
      scenarioScore = avgBlindPerformance;
    }
    
    console.log(`Scenario score for ${candidatePlayer.name}: ${(scenarioScore * 100).toFixed(1)}%`);
    
    if (scenarioScore > bestScore) {
      bestScore = scenarioScore;
      bestPlayer = candidatePlayer;
    }
  }
  
  console.log(`\n=== BEST BLIND CHOICE ===`);
  console.log(`Selected: ${bestPlayer?.name}`);
  console.log(`Expected scenario score: ${(bestScore * 100).toFixed(1)}%`);
  
  // Add analysis
  if (bestPlayer) {
    bestPlayer.hungarianAnalysis = {
      type: 'simplified-optimal',
      expectedWinRate: bestScore,
      analysis: `Best overall scenario with ${(bestScore * 100).toFixed(1)}% expected performance`
    };
  }
  
  return bestPlayer;
}

/**
 * SIMPLIFIED: Find best response player - direct and reliable
 * @param {number} gameNumber - Current game number
 * @param {Object} opponentPlayer - The opponent player
 * @param {Array} availableHomePlayers - List of available home players
 * @param {Array} availableAwayPlayers - List of available away players
 * @param {Object} selectedPlayers - Currently selected players for all games
 * @param {Array} teamStats - All team statistics
 * @param {Array} allMatches - All match history data
 * @param {Function} calculateWinProbability - Win probability calculation function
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
  if (availableHomePlayers.length <= 1) {
    return availableHomePlayers[0];
  }
  
  const remainingAwayPlayers = availableAwayPlayers.filter(p => p.name !== opponentPlayer.name);
  
  // If this is the last game, just find best direct matchup
  if (remainingAwayPlayers.length === 0) {
    console.log("=== FINAL GAME - BEST DIRECT MATCHUP ===");
    
    let bestPlayer = null;
    let bestWinProb = -1;
    
    for (const homePlayer of availableHomePlayers) {
      const winProb = calculateWinProbability(homePlayer.name, opponentPlayer.name, teamStats, allMatches);
      console.log(`${homePlayer.name} vs ${opponentPlayer.name}: ${(winProb * 100).toFixed(1)}%`);
      
      if (winProb > bestWinProb) {
        bestWinProb = winProb;
        bestPlayer = homePlayer;
      }
    }
    
    console.log(`Best direct matchup: ${bestPlayer?.name} (${(bestWinProb * 100).toFixed(1)}%)`);
    return bestPlayer;
  }
  
  console.log("=== SIMPLIFIED RESPONSE OPTIMIZATION ===");
  console.log(`Responding to: ${opponentPlayer.name}`);
  
  let bestResponsePlayer = null;
  let bestScenarioScore = -1;
  
  // Test each possible response
  for (const responseCandidate of availableHomePlayers) {
    console.log(`\n--- Testing ${responseCandidate.name} vs ${opponentPlayer.name} ---`);
    
    // Direct matchup win probability
    const directWinProb = calculateWinProbability(responseCandidate.name, opponentPlayer.name, teamStats, allMatches);
    console.log(`Direct win probability: ${(directWinProb * 100).toFixed(1)}%`);
    
    // Get remaining home players
    const remainingHomePlayers = availableHomePlayers.filter(p => p.name !== responseCandidate.name);
    
    if (remainingHomePlayers.length === 0) {
      // Only this player left
      if (directWinProb > bestScenarioScore) {
        bestScenarioScore = directWinProb;
        bestResponsePlayer = responseCandidate;
      }
      continue;
    }
    
    // Create matrix for remaining players vs remaining opponents
    const winMatrix = [];
    for (let i = 0; i < remainingHomePlayers.length; i++) {
      const row = [];
      for (let j = 0; j < remainingAwayPlayers.length; j++) {
        const winProb = calculateWinProbability(
          remainingHomePlayers[i].name, 
          remainingAwayPlayers[j].name, 
          teamStats, 
          allMatches
        );
        row.push(winProb);
      }
      winMatrix.push(row);
    }
    
    // Find optimal assignments for remaining games
    const maxWinProb = Math.max(...winMatrix.flat());
    const costMatrix = winMatrix.map(row => 
      row.map(winProb => maxWinProb - winProb)
    );
    
    // Make square and run Hungarian
    const maxDim = Math.max(costMatrix.length, costMatrix[0]?.length || 0);
    while (costMatrix.length < maxDim) {
      costMatrix.push(Array(maxDim).fill(maxWinProb));
    }
    costMatrix.forEach(row => {
      while (row.length < maxDim) {
        row.push(maxWinProb);
      }
    });
    
    const assignments = hungarianOptimalAssignment(costMatrix);
    
    // Calculate future optimal performance
    let futureOptimalScore = 0;
    let validFutureAssignments = 0;
    
    for (const [homeIdx, awayIdx] of assignments) {
      if (homeIdx < remainingHomePlayers.length && awayIdx < remainingAwayPlayers.length) {
        futureOptimalScore += winMatrix[homeIdx][awayIdx];
        validFutureAssignments++;
      }
    }
    
    // Calculate scenario score
    let scenarioScore = directWinProb;
    if (validFutureAssignments > 0) {
      const avgFutureScore = futureOptimalScore / validFutureAssignments;
      scenarioScore = (directWinProb + avgFutureScore) / 2;
    }
    
    console.log(`Scenario score: ${(scenarioScore * 100).toFixed(1)}%`);
    
    if (scenarioScore > bestScenarioScore) {
      bestScenarioScore = scenarioScore;
      bestResponsePlayer = responseCandidate;
    }
  }
  
  console.log(`\n=== BEST RESPONSE ===`);
  console.log(`Selected: ${bestResponsePlayer?.name}`);
  console.log(`Expected scenario score: ${(bestScenarioScore * 100).toFixed(1)}%`);
  
  return bestResponsePlayer;
}