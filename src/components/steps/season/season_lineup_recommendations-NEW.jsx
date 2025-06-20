import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSeasonScheduler } from '../../../context/SeasonSchedulerContext';
import { formatName } from '../../../utils/formatters';
import { optimizeSeasonLineups } from '../../../utils/seasonLineupOptimizer';
import { loadAppData } from '../../../utils/DataLoader.js';
import { calculateWinProbability } from '../../../utils/probability';

const SeasonLineupRecommendations = () => {
  const { state, actions, helpers } = useSeasonScheduler();
  const { 
    selectedTeam, 
    teamPlayers, 
    playerAvailability, 
    matchResults, 
    scheduleData 
  } = state;
  
  const [optimizationResults, setOptimizationResults] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [fullLeagueData, setFullLeagueData] = useState(null);
  const [shareSuccessMessage, setShareSuccessMessage] = useState('');
  
  // Manual edit state
  const [manualLineups, setManualLineups] = useState({});
  const [isManualMode, setIsManualMode] = useState(false);
  
  const nonByeMatches = helpers.getNonByeMatches();
  
  // Load full league data when component mounts
  useEffect(() => {
    const loadFullData = async () => {
      try {
        const data = await loadAppData();
        setFullLeagueData(data);
        console.log(`✅ Loaded full league data: ${data.teamStats.length} players from ${[...new Set(data.teamStats.map(p => p.team))].length} teams`);
      } catch (error) {
        console.error('Failed to load full league data:', error);
      }
    };
    
    loadFullData();
  }, []);
  
  // Initialize manual lineups from optimization results
  useEffect(() => {
    if (optimizationResults && !isManualMode) {
      const initialLineups = {};
      optimizationResults.recommendations.forEach(rec => {
        if (rec.recommendedLineup && rec.status === 'optimized') {
          initialLineups[rec.match.date] = rec.recommendedLineup.map(p => p.name);
        }
      });
      setManualLineups(initialLineups);
    }
  }, [optimizationResults, isManualMode]);
  
  // Memoize the optimization config
  const optimizationConfig = useMemo(() => {
    if (nonByeMatches.length === 0 || teamPlayers.length === 0 || !fullLeagueData) {
      return null;
    }
    
    return {
      matches: nonByeMatches,
      players: teamPlayers,           
      availability: playerAvailability,
      matchResults: matchResults || [],
      teamStats: fullLeagueData.teamStats  
    };
  }, [nonByeMatches, teamPlayers, playerAvailability, matchResults, fullLeagueData]);
  
  // Run optimization
  const runOptimization = useCallback(async () => {
    if (!optimizationConfig || isOptimizing || optimizationResults) {
      return;
    }
    
    setIsOptimizing(true);
    
    setTimeout(() => {
      try {
        console.log('🎯 Running season optimization with config:', {
          matches: optimizationConfig.matches.length,
          players: optimizationConfig.players.length,
          availabilityKeys: Object.keys(optimizationConfig.availability).length
        });
        
        const results = optimizeSeasonLineups(optimizationConfig);
        setOptimizationResults(results);
      } catch (error) {
        console.error('Optimization error:', error);
      } finally {
        setIsOptimizing(false);
      }
    }, 500);
  }, [optimizationConfig, isOptimizing, optimizationResults]);
  
  // Auto-run optimization
  useEffect(() => {
    runOptimization();
  }, [runOptimization]);
  
  // Helper function to calculate game results (from original)
  const calculateGameResult = (playedMatch) => {
    if (!matchResults || matchResults.length === 0) return null;
    
    // Find all individual player results for this team match
    const teamMatchResults = matchResults.filter(result => {
      // Exact team matching
      const ourTeamMatch = result.homeTeam === selectedTeam || result.awayTeam === selectedTeam;
      const opponentMatch = result.homeTeam === playedMatch.opponent || result.awayTeam === playedMatch.opponent;
      
      // Date matching - remove day of week and ordinals
      const scheduleDate = playedMatch.date.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const resultDate = result.date.replace(/(\d+)(st|nd|rd|th)/, '$1');
      
      return ourTeamMatch && opponentMatch && scheduleDate === resultDate;
    });
    
    if (teamMatchResults.length === 0) return null;
    
    // FIXED: Only count matches where our team is the HOME team to avoid duplicates
    const ourTeamMatches = teamMatchResults.filter(result => result.homeTeam === selectedTeam);
    
    if (ourTeamMatches.length === 0) return null;
    
    // Sum up individual player scores (no more doubling!)
    let ourTotalScore = 0;
    let theirTotalScore = 0;
    
    ourTeamMatches.forEach(result => {
      // Since we filtered for homeTeam === selectedTeam, we're always home
      ourTotalScore += result.homeScore || 0;
      theirTotalScore += result.awayScore || 0;
    });
    
    if (ourTotalScore > theirTotalScore) {
      return { type: 'win', score: `${ourTotalScore}-${theirTotalScore}` };
    } else if (theirTotalScore > ourTotalScore) {
      return { type: 'loss', score: `${ourTotalScore}-${theirTotalScore}` };
    } else if (ourTotalScore === theirTotalScore && ourTotalScore > 0) {
      return { type: 'tie', score: `${ourTotalScore}-${theirTotalScore}` };
    }
    
    return null;
  };
  
  // Helper functions (from original)
  const formatDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const year = scheduleData?.season?.year || new Date().getFullYear();
      const fullDate = `${cleaned}, ${year}`;
      const date = new Date(fullDate);
      
      if (isNaN(date.getTime())) {
        return dateString;
      }
      
      return date.toLocaleDateString('en-US', { 
        month: 'numeric',
        day: 'numeric'
      });
    } catch (e) {
      return dateString;
    }
  };
  
  const getPlayerScheduleDates = (playerName) => {
    if (!optimizationResults) return [];
    
    const dates = [];
    
    // Add played games
    optimizationResults.gameHistory.playedGameDetails.forEach(played => {
      if (played.players.includes(playerName)) {
        dates.push({
          date: formatDate(played.match.date),
          opponent: played.match.opponent,
          status: 'played',
          isDivision: played.match.is_division_match
        });
      }
    });
    
    // Add recommended games
    optimizationResults.recommendations.forEach(rec => {
      if (rec.recommendedLineup && rec.recommendedLineup.some(p => p.name === playerName)) {
        dates.push({
          date: formatDate(rec.match.date),
          opponent: rec.match.opponent,
          status: 'upcoming',
          isDivision: rec.match.is_division_match,
          winProbability: rec.winProbability
        });
      }
    });
    
    return dates.sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  // Calculate overall season win likelihood (handles both manual and recommended modes)
  const calculateSeasonWinLikelihood = () => {
    if (!optimizationResults) return 0;
    
    if (isManualMode) {
      // Calculate based on manual lineups where available
      let totalProbability = 0;
      let validMatches = 0;
      
      optimizationResults.recommendations.forEach(rec => {
        let probability = 0;
        
        if (manualLineups[rec.match.date] && manualLineups[rec.match.date].length === 4) {
          const manualProb = calculateManualWinProbability(rec.match.date, manualLineups[rec.match.date]);
          probability = manualProb !== null ? manualProb : (rec.winProbability || 0);
        } else if (rec.winProbability != null) {
          probability = rec.winProbability;
        }
        
        if (probability > 0) {
          totalProbability += probability;
          validMatches++;
        }
      });
      
      return validMatches > 0 ? (totalProbability / validMatches) * 100 : 0;
    } else {
      // Use original logic for recommended mode
      const upcomingMatches = optimizationResults.recommendations.filter(rec => rec.winProbability != null);
      if (upcomingMatches.length === 0) return 0;
      
      const totalWinProb = upcomingMatches.reduce((sum, rec) => sum + rec.winProbability, 0);
      return (totalWinProb / upcomingMatches.length) * 100;
    }
  };
  
  // Manual edit functions
  const togglePlayerForMatch = (matchDate, playerName) => {
    setManualLineups(prev => {
      const currentLineup = prev[matchDate] || [];
      const isSelected = currentLineup.includes(playerName);
      
      let newLineup;
      if (isSelected) {
        // Remove player
        newLineup = currentLineup.filter(name => name !== playerName);
      } else {
        // Add player (if less than 4 selected)
        if (currentLineup.length < 4) {
          newLineup = [...currentLineup, playerName];
        } else {
          // Don't add if already at max
          return prev;
        }
      }
      
      return {
        ...prev,
        [matchDate]: newLineup
      };
    });
  };
  
  const getAvailablePlayersForDate = (matchDate) => {
    return teamPlayers.filter(player => 
      playerAvailability[player.name]?.[matchDate] !== false
    );
  };
  
  const calculateManualWinProbability = (matchDate, lineup) => {
    if (!fullLeagueData || lineup.length !== 4) return null;
    
    const match = nonByeMatches.find(m => m.date === matchDate);
    if (!match) return null;
    
    // Get opponent players from the full league data
    const opponentPlayers = fullLeagueData.teamStats.filter(p => p.team === match.opponent);
    if (opponentPlayers.length < 4) return null;
    
    // Get our lineup player objects
    const ourLineup = lineup.map(name => teamPlayers.find(p => p.name === name)).filter(Boolean);
    if (ourLineup.length !== 4) return null;
    
    // Use the same calculation logic as the optimizer
    try {
      // This should mirror the logic in seasonLineupOptimizer.js
      let totalProb = 0;
      let validMatchups = 0;
      
      ourLineup.forEach(ourPlayer => {
        opponentPlayers.forEach(oppPlayer => {
          const prob = calculateWinProbability(ourPlayer, oppPlayer, matchResults);
          if (prob !== null && !isNaN(prob)) {
            totalProb += prob;
            validMatchups++;
          }
        });
      });
      
      return validMatchups > 0 ? totalProb / validMatchups : null;
    } catch (error) {
      console.warn('Error calculating manual win probability:', error);
      return null;
    }
  };

  const isMatchPlayed = (match) => {
    return matchResults?.some(result => 
      result.date === match.date && 
      (result.homeTeam === selectedTeam || result.awayTeam === selectedTeam)
    );
  };
  
  // Share functions (from original)
  const shareSchedule = async () => {
    if (!optimizationResults) return;
    
    let shareText = `UPCOMING MATCHES:\n\n`;
    
    optimizationResults.recommendations.forEach((rec, index) => {
      shareText += `${formatDate(rec.match.date)} vs ${rec.match.opponent}\n`;
      if (rec.recommendedLineup) {
        shareText += `   Lineup: ${rec.recommendedLineup.map(p => formatName(p.name)).join(', ')}\n`;
      }
      shareText += '\n';
    });
    
    // Check if Web Share API is supported (mobile devices)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${selectedTeam} Season Schedule`,
          text: shareText
        });
        console.log('Successfully shared via Web Share API');
        return;
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.log('Web Share API failed, falling back to clipboard');
        }
      }
    }
    
    // Fallback to clipboard for desktop
    try {
      await navigator.clipboard.writeText(shareText);
      showShareSuccess('Team schedule copied to clipboard!');
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = shareText;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      showShareSuccess('Team schedule copied to clipboard!');
    }
  };

  const sharePlayerSchedule = async (playerName) => {
    const playerDates = getPlayerScheduleDates(playerName);
    
    let shareText = `MATCH SCHEDULE (${playerDates.length} total matches):\n\n`;
    
    playerDates.forEach(match => {
      shareText += `${match.date} vs ${match.opponent}\n`;
    });
    
    // Check if Web Share API is supported (mobile devices)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${formatName(playerName)} - ${selectedTeam} Schedule`,
          text: shareText
        });
        console.log('Successfully shared via Web Share API');
        return;
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.log('Web Share API failed, falling back to clipboard');
        }
      }
    }
    
    // Fallback to clipboard for desktop
    try {
      await navigator.clipboard.writeText(shareText);
      // Show a brief success message
      showShareSuccess(`${formatName(playerName)}'s schedule copied to clipboard!`);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      // Fallback for older browsers - create a text area and select it
      const textArea = document.createElement('textarea');
      textArea.value = shareText;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      showShareSuccess(`${formatName(playerName)}'s schedule copied to clipboard!`);
    }
  };

  // Function to show success message
  const showShareSuccess = (message) => {
    setShareSuccessMessage(message);
    setTimeout(() => setShareSuccessMessage(''), 3000);
  };
  
  // Loading states (from original)
  if (isOptimizing || !fullLeagueData) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title">Season Scheduler</h1>
        <div className="text-center p-8">
          <div className="loading"><div></div><div></div></div>
          <p className="mt-4">
            {!fullLeagueData ? 'Loading league data...' : 'Optimizing your season lineups...'}
          </p>
          <p className="text-sm text-neutral-600 mt-2">
            {!fullLeagueData ? 'Getting opponent rosters...' : `Balancing fairness and win probability for ${nonByeMatches.length} matches`}
          </p>
        </div>
      </div>
    );
  }
  
  if (!optimizationResults) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title">Season Scheduler</h1>
        <div className="text-center p-8">
          <p className="text-danger">Unable to optimize lineups. Please check your data and try again.</p>
          <button
            className="px-4 py-2 bg-blue-600 text-white rounded mt-4"
            onClick={() => actions.goToStep("availability-management")}
          >
            Back to Availability
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title">Season Scheduler</h1>
      
      {/* Header Info */}
      <div className="text-xs text-gray-500 mb-4 flex justify-between items-center">
        <span>
          {optimizationResults.summary.totalMatches} total matches
        </span>
        <span> 
          {optimizationResults.summary.playedMatches} played &thinsp;• &thinsp; 
          {optimizationResults.recommendations.length} remaining
        </span>
      </div>

      {/* Mode Toggle */}
      <div className="text-center mb-6">
        <div className="inline-flex bg-neutral-100 rounded-lg p-1">
          <button
            onClick={() => setIsManualMode(false)}
            className={`px-4 py-2 rounded-md font-medium transition-all ${
              !isManualMode 
                ? 'bg-blue-600 text-white shadow-sm' 
                : 'text-neutral-600 hover:text-neutral-800'
            }`}
          >
            Recommended Lineups
          </button>
          <button
            onClick={() => setIsManualMode(true)}
            className={`px-4 py-2 rounded-md font-medium transition-all ${
              isManualMode 
                ? 'bg-blue-600 text-white shadow-sm' 
                : 'text-neutral-600 hover:text-neutral-800'
            }`}
          >
            Manual Edit
          </button>
        </div>
      </div>

      {/* Overall Season Win Likelihood */}
      <div className="mb-8 p-6 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg border border-green-200">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-neutral-800 mb-2">Season Win Likelihood</h2>
          <div className="text-4xl font-bold text-green-600 mb-2">
            {Math.round(calculateSeasonWinLikelihood())}%
          </div>
          <p className="text-sm text-neutral-600">
            Based on {isManualMode ? 'manual' : 'optimal'} lineups for remaining {optimizationResults.recommendations.length} matches
          </p>
        </div>
      </div>
      
      {/* Manual Edit Section */}
      {isManualMode && (
        <div className="mb-8 p-6 border rounded-lg" style={{ backgroundColor: 'var(--card-bg)' }}>
          <div className="mb-4">
            <h3 className="text-xl font-semibold text-neutral-800 mb-2">Manual Lineup Editor</h3>
            <p className="text-sm text-neutral-600">
              Select exactly 4 players for each match. Changes are reflected immediately in the schedule below.
            </p>
          </div>
          
          {/* Desktop View - Table */}
          <div className="desktop-only">
            <div className="overflow-x-auto">
              <table className="w-full shadow rounded-lg" style={{ backgroundColor: 'var(--card-bg)' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--neutral-100)' }}>
                    <th className="p-3 text-left font-semibold text-neutral-800">Date</th>
                    <th className="p-3 text-left font-semibold text-neutral-800">Opponent</th>
                    <th className="p-3 text-center font-semibold text-neutral-800">Selected</th>
                    {teamPlayers.map(player => (
                      <th key={player.name} className="p-2 text-left font-semibold text-neutral-800 text-sm" style={{ minWidth: '5rem' }}>
                        <div className="truncate" title={player.name}>{formatName(player.name)}</div>
                        <div className="text-xs text-neutral-500">HCP: {player.handicap}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nonByeMatches.filter(match => !isMatchPlayed(match)).map((match, index) => {
                    const availablePlayers = getAvailablePlayersForDate(match.date);
                    const selectedPlayers = manualLineups[match.date] || [];
                    
                    return (
                      <tr key={index} className="hover:bg-neutral-50" style={{ borderTop: '1px solid var(--neutral-200)' }}>
                        <td className="p-3 font-medium text-neutral-800">
                          <div className="flex items-center justify-between gap-2">
                            {formatDate(match.date)}
                            {match.is_division_match && (
                              <span className="text-xs bg-red-600 text-white px-2 py-1 rounded">
                                DIV
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 font-medium text-neutral-800">{match.opponent}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-1 rounded text-sm ${
                            selectedPlayers.length === 4 
                              ? 'bg-green-100 text-green-700' 
                              : selectedPlayers.length > 0
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {selectedPlayers.length}/4
                          </span>
                        </td>
                        {teamPlayers.map(player => {
                          const isAvailable = availablePlayers.includes(player);
                          const isSelected = selectedPlayers.includes(player.name);
                          const canSelect = isAvailable && (isSelected || selectedPlayers.length < 4);
                          
                          return (
                            <td key={player.name} className="p-2">
                              <button
                                onClick={() => canSelect && togglePlayerForMatch(match.date, player.name)}
                                disabled={!canSelect}
                                className={`w-full p-2 text-sm border rounded transition-all ${
                                  !isAvailable
                                    ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                                    : isSelected
                                    ? 'bg-green-100 border-green-300 text-green-700'
                                    : canSelect
                                    ? 'bg-white border-neutral-300 hover:border-blue-300 cursor-pointer'
                                    : 'bg-neutral-50 border-neutral-200 text-neutral-400 cursor-not-allowed'
                                }`}
                                style={{
                                  backgroundColor: !isAvailable
                                    ? 'var(--neutral-100)'
                                    : isSelected
                                    ? 'rgba(129, 201, 149, 0.3)'
                                    : canSelect
                                    ? 'var(--card-bg)'
                                    : 'rgba(242, 139, 130, 0.1)',
                                  borderColor: !isAvailable
                                    ? 'var(--neutral-200)'
                                    : isSelected
                                    ? 'rgba(129, 201, 149, 0.5)'
                                    : canSelect
                                    ? 'var(--neutral-300)'
                                    : 'rgba(242, 139, 130, 0.3)'
                                }}
                              >
                                <div className="font-medium text-xs truncate">
                                  {formatName(player.name)}
                                </div>
                                <div className="text-xs text-neutral-600">
                                  {isSelected ? '✓' : !isAvailable ? '✗' : '○'}
                                </div>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile View - Cards */}
          <div className="mobile-only">
            <div className="space-y-4">
              {nonByeMatches.filter(match => !isMatchPlayed(match)).map((match, index) => {
                const availablePlayers = getAvailablePlayersForDate(match.date);
                const selectedPlayers = manualLineups[match.date] || [];
                
                return (
                  <div key={index} className="border rounded-lg p-4" style={{ backgroundColor: 'var(--card-bg)' }}>
                    <div className="flex justify-between items-center mb-3">
                      <div>
                        <div className="font-semibold text-neutral-800">
                          {formatDate(match.date)} vs {match.opponent}
                        </div>
                        {match.is_division_match && (
                          <span className="text-xs bg-red-600 text-white px-2 py-1 rounded mt-1 inline-block">
                            Division Match
                          </span>
                        )}
                      </div>
                      <span className={`px-2 py-1 rounded text-sm ${
                        selectedPlayers.length === 4 
                          ? 'bg-green-100 text-green-700' 
                          : selectedPlayers.length > 0
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {selectedPlayers.length}/4 selected
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      {teamPlayers.map(player => {
                        const isAvailable = availablePlayers.includes(player);
                        const isSelected = selectedPlayers.includes(player.name);
                        const canSelect = isAvailable && (isSelected || selectedPlayers.length < 4);
                        
                        return (
                          <button
                            key={player.name}
                            onClick={() => canSelect && togglePlayerForMatch(match.date, player.name)}
                            disabled={!canSelect}
                            className={`p-3 text-sm border rounded transition-all ${
                              !isAvailable
                                ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                                : isSelected
                                ? 'bg-green-100 border-green-300 text-green-700'
                                : canSelect
                                ? 'bg-white border-neutral-300 hover:border-blue-300 cursor-pointer'
                                : 'bg-neutral-50 border-neutral-200 text-neutral-400 cursor-not-allowed'
                            }`}
                          >
                            <div className="font-medium truncate text-neutral-800" title={player.name}>
                              {formatName(player.name)}
                            </div>
                            <div className="text-xs text-neutral-600">
                              HCP: {player.handicap} {isSelected ? '✓' : !isAvailable ? '✗' : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      
      {/* Main Grid - Two Column Layout */}
      <div className="grid grid-cols-1 md-grid-cols-2-lg gap-6 mb-8">
        
        {/* Left Column: Schedule Table - CONTAINER RESPONSIVE */}
        <div className="p-4 border rounded-lg table-container" style={{ backgroundColor: 'var(--card-bg)'}}>
          <div className="flex justify-between items-center mb-6">
            <div className="text-lg font-semibold text-neutral-800" style={{
                fontFamily: 'Domine',
                fontWeight: '600',
                color: 'var(--neutral-900)'
                  }}>Match Schedule</div>
            <button
              onClick={shareSchedule}
              className="table-cell-text-small p-2 text-neutral-700 appearance-none rounded-lg select-none outline-none bg-transparent cursor-pointer transition-all focus:outline-none focus:ring-0"
              style={{ 
                border: 'none !important',
                outline: 'none !important',
                boxShadow: 'none !important',
                WebkitAppearance: 'none !important',
                MozAppearance: 'none !important',
                appearance: 'none !important',
                padding: '3px 7px',
                borderBottom: '1px solid var(--neutral-700)',
              }}
            >
              Share Schedule
            </button>
          </div>
          
          <div className="overflow-x-auto schedule-table">
            <table className="w-full shadow rounded-lg" style={{ backgroundColor: 'var(--card-bg)', tableLayout: 'fixed' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--neutral-100)' }}>
                  <th className="table-cell-padding text-left font-semibold text-neutral-800 table-header-text table-desktop-only">Opponent</th>
                  <th className="table-cell-padding text-right font-semibold text-neutral-800 table-header-text">Lineup</th>
                  <th className="table-cell-padding text-right font-semibold text-neutral-800 table-header-text">Win %</th>
                </tr>
              </thead>
            </table>
  
            {/* Scrollable body section */}
            <div style={{maxHeight: '60vh', overflowY: 'auto', contain: 'layout'}}>
              <table className="w-full border-collapse">
               <tbody>
                {/* Played Games First */}
                {optimizationResults.gameHistory.playedGameDetails.map((played, index) => {
                  // Calculate the game result
                  const gameResult = calculateGameResult(played.match);
                  
                  return (
                      <tr key={`played-${index}`} className="bg-neutral-50 hover:bg-neutral-100" style={{ borderTop: '1px solid var(--neutral-200)' }}>
                        <td className="table-cell-padding font-medium text-neutral-600">
                          {/* Table Mobile: Stacked Date/Opponent */}
                          <div className="table-mobile-only">
                            <div className="flex justify-between items-center gap-2 table-cell-text">
                              <span>{formatDate(played.match.date)}</span>
                              {played.match.is_division_match && (
                                <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 6px', borderRadius: '0px' }}>
                                  DIV
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-500 mt-1">vs {played.match.opponent}</div>
                          </div>
                          {/* Table Desktop: Date only */}
                          <div className="table-desktop-only flex justify-between items-center gap-2 table-cell-text">
                            {formatDate(played.match.date)}
                            {played.match.is_division_match && (
                              <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 8px', borderRadius: '0px' }}>
                                DIV
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="table-cell-padding font-medium text-neutral-600 table-desktop-only table-cell-text">{played.match.opponent}</td>
                        <td className="table-cell-padding text-neutral-500 table-cell-text-small">
                          <div className="truncate" title={played.players.map(p => formatName(p)).join(', ')}>
                            {played.players.map(p => formatName(p)).join(', ')}
                          </div>
                        </td>
                        <td className="table-cell-padding text-center"  style={{width: '13%'}}>
                          {gameResult ? (
                            <div className="table-cell-text-small">
                              <span className={`font-semibold table-desktop-only ${
                                gameResult.type === 'win' ? 'text-green-600' : 
                                gameResult.type === 'loss' ? 'text-red-600' : 
                                'text-neutral-600'
                              }`}>
                                {gameResult.type === 'win' ? 'W' : gameResult.type === 'loss' ? 'L' : 'T'}
                              </span>
                              <div className="text-xs text-neutral-500">{gameResult.score}</div>
                            </div>
                          ) : (
                            <span className="text-neutral-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  
                  {/* Upcoming Games */}
                  {optimizationResults.recommendations.map((rec, index) => {
                    let lineup = '';
                    let winProbability = null;
                    
                    if (isManualMode && manualLineups[rec.match.date]) {
                      const manualLineup = manualLineups[rec.match.date];
                      if (manualLineup.length === 4) {
                        lineup = manualLineup.map(name => formatName(name)).join(', ');
                        winProbability = calculateManualWinProbability(rec.match.date, manualLineup);
                      } else {
                        lineup = `${manualLineup.length}/4 selected`;
                      }
                    } else if ((rec.status === 'optimized' || rec.status === 'fairness_relaxed') && rec.recommendedLineup) {
                      lineup = rec.recommendedLineup.map(p => formatName(p.name)).join(', ');
                      winProbability = rec.winProbability;
                    } else if (rec.status === 'insufficient_players') {
                      lineup = '⚠️ Not enough players available';
                    } else {
                      lineup = `⚠️ ${rec.status}`;
                    }
                    
                    return (
                      <tr key={`rec-${index}`} className="hover:bg-neutral-50" style={{ borderTop: '1px solid var(--neutral-200)' }}>
                        <td className="table-cell-padding font-medium text-neutral-600">
                          {/* Mobile: Stacked Date/Opponent */}
                          <div className="table-mobile-only">
                            <div className="flex justify-between items-center gap-2 table-cell-text">
                              <span>{formatDate(rec.match.date)}</span>
                              {rec.match.is_division_match && (
                                <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 6px', borderRadius: '0px' }}>
                                  DIV
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-500 mt-1">vs {rec.match.opponent}</div>
                          </div>
                          {/* Desktop: Date only */}
                          <div className="table-desktop-only flex justify-between items-center gap-2 table-cell-text">
                            {formatDate(rec.match.date)}
                            {rec.match.is_division_match && (
                              <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 8px', borderRadius: '0px' }}>
                                DIV
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="table-cell-padding font-medium text-neutral-600 table-desktop-only table-cell-text">{rec.match.opponent}</td>
                        <td className="table-cell-padding text-neutral-500 table-cell-text-small">{lineup}</td>
                        <td className="p-2 md:p-3 text-center">
                          {winProbability ? (
                            <span className="font-semibold text-secondary text-sm">
                              {Math.round(winProbability * 100)}%
                            </span>
                          ) : (
                            <span className="text-neutral-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        
        {/* Right Column: Player Schedule Table */}
        <div className="space-y-4 border border-neutral-200 rounded-lg p-4 table-container">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold">Player Schedules</h2>
          </div>
          
          {/* Scrollable player schedules */}
          <div className="space-y-4" style={{maxHeight: '67vh', overflowY: 'auto'}}>
            {teamPlayers.map(player => {
              const playerDates = getPlayerScheduleDates(player.name);
              return (
                <div key={player.name} className="border border-neutral-200 rounded-lg p-4 bg-neutral-50 hover:bg-neutral-50 "  style={{ borderTop: '1px solid var(--neutral-200)' }}>
                  <div className="mb-3">
                    {/* Top row: Player name (left) and Share button (right) */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="font-semibold text-neutral-800 table-cell-text">
                        {formatName(player.name)}
                      </div>
                      <button
                        onClick={() => sharePlayerSchedule(player.name)}
                        className="table-cell-text-small p-2 text-neutral-700 appearance-none rounded-lg select-none outline-none bg-transparent cursor-pointer transition-all focus:outline-none focus:ring-0"
                        title={`Share ${formatName(player.name)}'s schedule`}
                        style={{ 
                          border: 'none !important',
                          outline: 'none !important',
                          boxShadow: 'none !important',
                          WebkitAppearance: 'none !important',
                          MozAppearance: 'none !important',
                          appearance: 'none !important',
                          padding: '2px 7px',
                          borderBottom: '1px solid var(--neutral-700)',
                        }}
                      >
                        Share
                      </button>
                    </div>
                    
                    {/* Second row: Games count and Handicap */}
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span>{playerDates.length} games</span>
                      <span>HCP: {player.handicap}</span>
                    </div>
                  </div>
                  
                  {/* Match schedule for this player */}
                  <div className="space-y-2">
                    {playerDates.map((match, idx) => (
                      <div key={idx} className="flex items-center justify-between text-neutral-600 table-cell-text-small py-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{match.date}</span>
                          {match.isDivision && (
                            <span className="text-xs bg-danger text-neutral-50 px-1 rounded">DIV</span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-neutral-600">vs {match.opponent} &nbsp;
                          <span className={`text-xs ${
                            match.status === 'played' ? 'text-neutral-500' : 'text-blue-600'
                          }`}>
                            {match.status === 'played' ? '(Played)' : ''}
                          </span></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Share Success Message */}
      {shareSuccessMessage && (
        <div className="fixed top-4 right-4 z-999">
          <div className="bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
            <span>✓</span>
            <span>{shareSuccessMessage}</span>
          </div>
        </div>
      )}
      
      {/* Action Buttons */}
      <div className="text-center space-x-4">
        <button
          className="px-6 py-2 bg-neutral-600 text-white rounded hover:bg-neutral-700"
          onClick={() => actions.goToStep("availability-management")}
        >
          ← Back to Availability
        </button>
      </div>
    </div>
  );
};

export default SeasonLineupRecommendations;