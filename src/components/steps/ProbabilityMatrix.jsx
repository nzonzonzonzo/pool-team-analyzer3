import React from 'react';
import { useGame } from '../../context/GameContext';
import FloatingInfoButton from '../layout/FloatingInfoButton';
import InfoPopup from '../layout/InfoPopup';
import { calculateWinProbability } from '../../utils/probability';
import { hungarianOptimalAssignment } from '../../utils/algorithms';

const ProbabilityMatrix = ({ showInfoPopup, setShowInfoPopup }) => {
  const { state, actions } = useGame();
  const { homeTeamPlayers, awayTeamPlayers, teamStats, allMatches } = state;

  // Calculate team win probability scenarios with error handling
  const calculateTeamWinProbabilities = () => {
    try {
      if (homeTeamPlayers.length === 0 || awayTeamPlayers.length === 0) {
        return { min: 0, max: 0, average: 0, optimal: 0 };
      }

      // Limit to reasonable matrix size to prevent performance issues
      const maxPlayers = 8;
      const limitedHomePlayers = homeTeamPlayers.slice(0, maxPlayers);
      const limitedAwayPlayers = awayTeamPlayers.slice(0, maxPlayers);

      // Create win probability matrix
      const winProbMatrix = [];
      
      limitedHomePlayers.forEach((homePlayer) => {
        const row = [];
        limitedAwayPlayers.forEach((awayPlayer) => {
          try {
            const winProb = calculateWinProbability(
              homePlayer.name,
              awayPlayer.name,
              teamStats,
              allMatches
            );
            // Ensure valid probability
            row.push(isNaN(winProb) ? 0.5 : Math.max(0.1, Math.min(0.9, winProb)));
          } catch (e) {
            console.warn('Error calculating win probability:', e);
            row.push(0.5); // Default to 50% if calculation fails
          }
        });
        winProbMatrix.push(row);
      });

      // Simple calculations for min, max, average (skip Hungarian for now to avoid crashes)
      let optimal = 0;
      
      // Try Hungarian algorithm with safety checks
      try {
        if (winProbMatrix.length > 0 && winProbMatrix[0].length > 0) {
          // Create square matrix for Hungarian algorithm
          const size = Math.max(winProbMatrix.length, winProbMatrix[0].length);
          const squareMatrix = [];
          
          for (let i = 0; i < size; i++) {
            const row = [];
            for (let j = 0; j < size; j++) {
              if (i < winProbMatrix.length && j < winProbMatrix[0].length) {
                row.push(1 - winProbMatrix[i][j]); // Convert to cost
              } else {
                row.push(0.5); // Dummy values
              }
            }
            squareMatrix.push(row);
          }

          const assignments = hungarianOptimalAssignment(squareMatrix);
          
          if (assignments && assignments.length > 0) {
            let optimalSum = 0;
            let validCount = 0;
            
            assignments.forEach(([homeIdx, awayIdx]) => {
              if (homeIdx < limitedHomePlayers.length && awayIdx < limitedAwayPlayers.length) {
                optimalSum += winProbMatrix[homeIdx][awayIdx];
                validCount++;
              }
            });
            
            optimal = validCount > 0 ? optimalSum / validCount : 0;
          }
        }
      } catch (hungarianError) {
        console.warn('Hungarian algorithm failed, using fallback:', hungarianError);
        // Fallback: use average as optimal
        let totalSum = 0;
        let totalCount = 0;
        winProbMatrix.forEach(row => {
          row.forEach(prob => {
            totalSum += prob;
            totalCount++;
          });
        });
        optimal = totalCount > 0 ? totalSum / totalCount : 0.5;
      }

      // Calculate min (worst case for each player)
      let worstCaseTotal = 0;
      limitedHomePlayers.forEach((homePlayer, homeIdx) => {
        if (homeIdx < winProbMatrix.length) {
          const worstMatchup = Math.min(...winProbMatrix[homeIdx]);
          worstCaseTotal += worstMatchup;
        }
      });
      const min = limitedHomePlayers.length > 0 ? worstCaseTotal / limitedHomePlayers.length : 0;

      // Calculate max (best case for each player)
      let bestCaseTotal = 0;
      limitedHomePlayers.forEach((homePlayer, homeIdx) => {
        if (homeIdx < winProbMatrix.length) {
          const bestMatchup = Math.max(...winProbMatrix[homeIdx]);
          bestCaseTotal += bestMatchup;
        }
      });
      const max = limitedHomePlayers.length > 0 ? bestCaseTotal / limitedHomePlayers.length : 0;

      // Calculate simple average
      let totalSum = 0;
      let totalCount = 0;
      winProbMatrix.forEach(row => {
        row.forEach(prob => {
          totalSum += prob;
          totalCount++;
        });
      });
      const average = totalCount > 0 ? totalSum / totalCount : 0;

      return {
        min: Math.round(Math.max(0, Math.min(100, min * 100))),
        max: Math.round(Math.max(0, Math.min(100, max * 100))), 
        average: Math.round(Math.max(0, Math.min(100, average * 100))),
        optimal: Math.round(Math.max(0, Math.min(100, optimal * 100)))
      };
    } catch (error) {
      console.error('Error in calculateTeamWinProbabilities:', error);
      return { min: 45, max: 55, average: 50, optimal: 52 }; // Safe fallback values
    }
  };

  // Helper function to get CSS class based on probability
  const getProbabilityClass = (probability) => {
    if (probability >= 0.65) return 'prob-bar-excellent';
    if (probability >= 0.59) return 'prob-bar-very-good';
    if (probability >= 0.54) return 'prob-bar-good';
    if (probability >= 0.51) return 'prob-bar-slight-good';
    if (probability >= 0.49) return 'prob-bar-neutral';
    if (probability >= 0.46) return 'prob-bar-slight-bad';
    if (probability >= 0.41) return 'prob-bar-bad';
    if (probability >= 0.35) return 'prob-bar-very-bad';
    return 'prob-bar-poor';
  };

  // Calculate the probability matrix
  const calculateMatrix = () => {
    const matrix = [];
    
    homeTeamPlayers.forEach((homePlayer) => {
      const playerRow = {
        player: homePlayer,
        matchups: []
      };
      
      awayTeamPlayers.forEach((awayPlayer) => {
        const winProb = calculateWinProbability(
          homePlayer.name,
          awayPlayer.name,
          teamStats,
          allMatches
        );
        
        playerRow.matchups.push({
          opponent: awayPlayer,
          winProbability: winProb
        });
      });
      
      // Calculate average win probability for this player
      const avgWinProb = playerRow.matchups.reduce((sum, matchup) => sum + matchup.winProbability, 0) / playerRow.matchups.length;
      playerRow.averageWinProbability = avgWinProb;
      
      matrix.push(playerRow);
    });
    
    return matrix;
  };

  const matrix = calculateMatrix();
  const teamProbs = calculateTeamWinProbabilities();
  
  // Sort players by average win probability (best first)
  const sortedMatrix = [...matrix].sort((a, b) => b.averageWinProbability - a.averageWinProbability);

  // Sort opponents by how easy they are to beat (easiest first)
  const sortedAwayPlayers = [...awayTeamPlayers].sort((opponentA, opponentB) => {
    // Calculate average win probability against each opponent across all home players
    const avgWinProbA = homeTeamPlayers.reduce((sum, homePlayer) => {
      return sum + calculateWinProbability(homePlayer.name, opponentA.name, teamStats, allMatches);
    }, 0) / homeTeamPlayers.length;
    
    const avgWinProbB = homeTeamPlayers.reduce((sum, homePlayer) => {
      return sum + calculateWinProbability(homePlayer.name, opponentB.name, teamStats, allMatches);
    }, 0) / homeTeamPlayers.length;
    
    // Sort by easiest first (highest win probability against them)
    return avgWinProbB - avgWinProbA;
  });

  const handleContinue = () => {
    actions.goToStep("coin-flip");
  };

  return (
    <div className="container mx-auto p-4">
      <FloatingInfoButton onClick={() => setShowInfoPopup(true)} />
      <InfoPopup isOpen={showInfoPopup} onClose={() => setShowInfoPopup(false)} />
      
      {/* Team Win Probability Summary */}
      <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-lg mb-6 border border-blue-200">
        <h2 className="text-2xl font-bold mb-4 text-center text-blue-800">Team Match Analysis</h2>
       {/* <div className="text-center mb-4">
          <p className="text-lg text-gray-700">
            You have a <span className="font-bold text-red-600">{teamProbs.min}%</span> to{' '}
            <span className="font-bold text-green-600">{teamProbs.max}%</span> chance of winning, with an average of{' '}
            <span className="font-bold text-blue-600">{teamProbs.average}%</span>.
          </p>
          <p className="text-md text-gray-600 mt-2">
            With optimal strategy, your win probability could be{' '}
            <span className="font-bold text-green-700">{teamProbs.optimal}%</span>.
          </p>
        </div>
        */}
        {/* Visual representation */}
        <div className="flex items-center justify-center space-x-4 mt-4">
          <div className="text-center">
            <div className="text-sm text-gray-600">Hardest Lineup</div>
            <div className="w-20 h-6 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-red-500"
                style={{ width: `${teamProbs.min}%` }}
              ></div>
            </div>
            <div className="text-sm font-semibold text-red-600">{teamProbs.min}%</div>
          </div>
          
          <div className="text-center">
            <div className="text-lg text-gray-600">Avg Lineup</div>
            <div className="w-20 h-6 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-blue-500"
                style={{ width: `${teamProbs.optimal}%` }}
              ></div>
            </div>
            <div className="text-sm font-semibold text-blue-600">{teamProbs.average}%</div>
          </div>
          
          {/*<div className="text-center">
            <div className="text-sm text-gray-600">Optimal</div>
            <div className="w-20 h-6 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-green-500"
                style={{ width: `${teamProbs.optimal}%` }}
              ></div>
            </div>
            <div className="text-sm font-semibold text-green-600">{teamProbs.optimal}%</div>
          </div>*/}
          
          <div className="text-center">
            <div className="text-sm text-gray-600">Easiest Lineup</div>
            <div className="w-20 h-6 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-green-600"
                style={{ width: `${teamProbs.max}%` }}
              ></div>
            </div>
            <div className="text-sm font-semibold text-green-600">{teamProbs.max}%</div>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 p-6 rounded-lg mb-8">
        <h2 className="text-xl font-semibold mb-4">Individual Matchup Probability Matrix</h2>

         {/* Desktop Matrix View - Hidden on mobile */}
        <div className="desktop-only overflow-x-auto">
          <table className="w-full border-collapse bg-white rounded-lg overflow-hidden shadow-lg table-fixed">
            <colgroup>
              <col style={{ width: '200px' }} />
              {Array.from({ length: sortedAwayPlayers.length + 1 }, (_, index) => (
                <col key={`col-${index}`} style={{ width: `${100 / (sortedAwayPlayers.length + 1)}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr className="bg-gray-100">
                <th className="p-3 text-left font-semibold">Your Players</th>
                <th className="p-2 text-center font-semibold text-xs">Avg</th>
                {sortedAwayPlayers.map((opponent) => (
                  <th key={opponent.name} className="p-2 text-center font-semibold text-xs">
                    <div className="flex flex-col items-center">
                      <span className="truncate max-w-full">{opponent.displayName} ({opponent.handicap})</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedMatrix.map((playerRow, rowIndex) => (
                <tr key={playerRow.player.name} className={rowIndex % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                  <td className="p-3 font-medium">
                    <div className="flex flex-col">
                      <span>{playerRow.player.displayName} ({playerRow.player.handicap})</span>
                    </div>
                  </td>
                  <td className="p-2 text-center">
                    <div className="flex flex-col items-center">
                      <div className={`probability-bar desktop-bar ${getProbabilityClass(playerRow.averageWinProbability)}`}>
                        <span className="probability-text">
                          {Math.round(playerRow.averageWinProbability * 100)}%
                        </span>
                      </div>
                    </div>
                  </td>
                  {/* Show matchups in sorted opponent order */}
                  {sortedAwayPlayers.map((sortedOpponent) => {
                    // Find the matchup for this sorted opponent
                    const matchup = playerRow.matchups.find(m => m.opponent.name === sortedOpponent.name);
                    return (
                      <td key={`${playerRow.player.name}-${sortedOpponent.name}`} className="p-2 text-center">
                        <div className="flex flex-col items-center">
                          <div className={`probability-bar desktop-bar ${getProbabilityClass(matchup.winProbability)}`}>
                            <span className="probability-text">
                              {Math.round(matchup.winProbability * 100)}%
                            </span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View - Hidden on desktop */}
        <div className="mobile-only">
          <div className="overflow-y-auto" style={{ maxHeight: '68vh', minHeight: '384px'}}>
            {sortedMatrix.map((playerRow) => (
              <div key={playerRow.player.name} className="probability-card bg-white p-4 rounded-lg shadow border">
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <h3 className="font-semibold">{playerRow.player.displayName}</h3>
                    <p className="text-sm text-gray-500">Handicap: {playerRow.player.handicap}</p>
                  </div>
                  <div className="text-center">
                    <div className="text-sm text-gray-600">Average</div>
                    <div className="probability-percentage text-lg font-bold text-green-600">
                      {Math.round(playerRow.averageWinProbability * 100)}%
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-gray-700">vs Opponents:</h4>
                  {sortedAwayPlayers.map((sortedOpponent) => {
                    // Find the matchup for this sorted opponent
                    const matchup = playerRow.matchups.find(m => m.opponent.name === sortedOpponent.name);
                    return (
                      <div key={sortedOpponent.name} className="flex justify-between items-center">
                        <span className="text-sm">
                          {sortedOpponent.displayName} (HCP {sortedOpponent.handicap})
                        </span>
                        <div className="flex items-center">
                          <div className={`probability-bar mobile-bar ${getProbabilityClass(matchup.winProbability)}`}>
                            <span className="probability-text">
                              {Math.round(matchup.winProbability * 100)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-center space-x-4">
         <button
          className="px-4 py-2 bg-gray-300 text-gray-800 rounded"
          onClick={actions.handleReset}
        >
          Start Over
        </button>
        <button
          className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          onClick={handleContinue}
        >
          Continue to Coin Flip
        </button>
      </div>
    </div>
  );
};

export default ProbabilityMatrix;