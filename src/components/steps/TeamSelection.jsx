import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
/*import FloatingInfoButton from '../layout/FloatingInfoButton';
import InfoPopup from '../layout/InfoPopup';*/
import SearchableDropdown from '../shared/SearchableDropdown';
import AvailabilityToggle from '../shared/AvailabilityToggle';

const TeamSelection = (/*{ showInfoPopup, setShowInfoPopup }*/) => {
  const { state, actions } = useGame();
  const {
    teams,
    teamStats,
    selectedHomeTeam,
    selectedAwayTeam,
    homeTeamAllPlayers,
    awayTeamAllPlayers,
    homeTeamPlayers,
    awayTeamPlayers,
  } = state;

  // State for toggling between current season and career stats
  const [showCareerStats, setShowCareerStats] = useState(false);

  const renderPlayerCard = (player, teamType) => {
    const hasHistoricalData = player.totalHistoricalMatches > 0 || player.seasonsPlayed > 1;
    const currentSeasonWins = player.wins;
    const currentSeasonLosses = player.losses;
    const currentSeasonWinPct = parseFloat(player.winPercentage);
    
    // Historical/career stats - use the archive data directly
    let careerWins, careerLosses, careerTotal, careerWinPct;
    
    if (hasHistoricalData && player.totalValidMatches) {
      // Use the processed archive data
      careerTotal = player.totalValidMatches;
      careerWinPct = player.historicalWinRate ? player.historicalWinRate * 100 : 0;
      careerWins = Math.round(careerTotal * (careerWinPct / 100));
      careerLosses = careerTotal - careerWins;
    } else {
      // Fall back to current season
      careerWins = currentSeasonWins;
      careerLosses = currentSeasonLosses;
      careerTotal = currentSeasonWins + currentSeasonLosses;
      careerWinPct = currentSeasonWinPct;
    }
    
    // Recent form
    /*const recentFormPct = player.recentForm !== null ? player.recentForm * 100 : null;*/
    
    const statsToShow = showCareerStats ? {
      wins: careerWins,
      losses: careerLosses,
      total: careerTotal,
      winPct: careerWinPct,
      label: 'Career'
    } : {
      wins: currentSeasonWins,
      losses: currentSeasonLosses,
      total: currentSeasonWins + currentSeasonLosses,
      winPct: currentSeasonWinPct,
      label: 'This Season'
    };

    // DEBUG: Log Mark's data
    if (player.name === "Mark Kachelries") {
      console.log('=== MARK RENDER DEBUG ===');
      console.log('Has historical data:', hasHistoricalData);
      console.log('Player object:', player);
      console.log('Stats to show:', statsToShow);
      console.log('Show career stats:', showCareerStats);
      console.log('=== END MARK RENDER DEBUG ===');
    }

    return (
      <div
        key={`${teamType}-player-${player.name}`}
        className={`p-3 px-4 mb-2 rounded-lg border hover:bg-blue-50 transition-all ${
          player.available === false ? 'opacity-50' : ''
        }`}
      >
        <div className="flex justify-between items-center">
          <div className="flex-1">
            <span className="font-medium px-2">{player.displayName}</span>
            {/*{hasHistoricalData && (
              <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                {player.seasonsPlayed || 1} seasons
              </span>
            )}*/}
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm py-1 px-2 rounded-full text-primary-dark">
              HCP: {player.handicap}
            </span>
            {/*{player.handicapTrend !== 'stable' && (
              <span className={`text-xs px-2 py-1 rounded-full ${
                player.handicapTrend === 'increasing' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}>
                {player.handicapTrend === 'increasing' ? '↗' : '↘'}
              </span>
            )}*/}
          </div>
        </div>
        
        <div className="text-sm text-gray-600 mt-2">
          <div className="flex justify-between items-center mb-1">
            <div className="flex items-center">
              <span className="mr-1 px-2">{statsToShow.label} Record:</span>
              <span className="font-medium">
                {statsToShow.wins}-{statsToShow.losses}
              </span>
              {statsToShow.total > 0 && (
                <>
                  <span className="mx-1">•</span>
                  <div className="flex items-center">
                    <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden mr-1">
                      <div
                        className="h-full bg-green-500"
                        style={{
                          width: `${statsToShow.winPct}%`,
                        }}
                      ></div>
                    </div>
                    <span className="text-xs">
                      ({statsToShow.winPct.toFixed(1)}%)
                    </span>
                  </div>
                </>
              )}
            </div>
            
            <AvailabilityToggle
              isAvailable={player.available !== false}
              onChange={() => {
                console.log(`Before toggle - ${player.name}: available=${player.available}`);
                actions.togglePlayerAvailability(player.name);
                setTimeout(() => {
                  console.log(`After toggle - ${player.name}: available=${player.available}`);
                }, 100);
              }}
            />
          </div>
          
          {/* Additional stats row */}
          {/*{hasHistoricalData && (
            <div className="flex justify-between items-center text-xs text-gray-500 mt-1">
              <div className="flex items-center space-x-3">
                {recentFormPct !== null && (
                  <span className={`${
                    recentFormPct >= 60 ? 'text-green-600' : 
                    recentFormPct >= 40 ? 'text-yellow-600' : 'text-red-600'
                  }`}>
                    Recent: {recentFormPct.toFixed(0)}%
                  </span>
                )}
                
                {player.experienceLevel && (
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    player.experienceLevel === 'veteran' ? 'bg-purple-100 text-purple-700' :
                    player.experienceLevel === 'experienced' ? 'bg-blue-100 text-blue-700' :
                    player.experienceLevel === 'intermediate' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {player.experienceLevel}
                  </span>
                )}
                
                {player.ratingTrend !== 'stable' && (
                  <span className={`${
                    player.ratingTrend === 'improving' ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {player.ratingTrend === 'improving' ? '📈' : '📉'} {player.ratingTrend}
                  </span>
                )}
              </div>
              
              {hasHistoricalData && (
                <span className="text-gray-400">
                  {careerTotal} total matches
                </span>
              )}
            </div>
          )}*/}
          
          {/* Handicap performance preview */}
          {/*{hasHistoricalData && player.handicapPerformance && (
            <div className="mt-2 text-xs">
              <div className="flex items-center space-x-2">
                <span className="text-gray-500">vs Handicaps:</span>
                {player.handicapPerformance.vsHigher && player.handicapPerformance.vsHigher.total > 0 && (
                  <span className={`px-1 rounded ${
                    player.handicapPerformance.vsHigher.winRate >= 0.5 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    Higher: {(player.handicapPerformance.vsHigher.winRate * 100).toFixed(0)}%
                  </span>
                )}
                {player.handicapPerformance.vsEqual && player.handicapPerformance.vsEqual.total > 0 && (
                  <span className={`px-1 rounded ${
                    player.handicapPerformance.vsEqual.winRate >= 0.5 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    Equal: {(player.handicapPerformance.vsEqual.winRate * 100).toFixed(0)}%
                  </span>
                )}
                {player.handicapPerformance.vsLower && player.handicapPerformance.vsLower.total > 0 && (
                  <span className={`px-1 rounded ${
                    player.handicapPerformance.vsLower.winRate >= 0.5 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    Lower: {(player.handicapPerformance.vsLower.winRate * 100).toFixed(0)}%
                  </span>
                )}
              </div>
            </div>
          )}*/}
        </div>
      </div>
    );
  };

  const renderTeamSection = (teamType, teamName, allPlayers, availablePlayers, setTeamAction) => {
    const hasAnyHistoricalData = allPlayers.some(p => p.totalHistoricalMatches > 0);
    
    return (
      <div className="p-4 border rounded-lg">
        <h2 className="text-xl font-semibold mb-4">
          {teamType === 'home' ? 'Our Team' : 'Opponent Team'}
        </h2>
        
        <div className="mb-4">
          <label className="block text-neutral-600 mb-1">
            Select {teamType === 'home' ? 'Your' : 'Opponent'} Team
          </label>
          <SearchableDropdown
            options={teams}
            value={teamName}
            onChange={setTeamAction}
            placeholder={`Type to search ${teamType === 'home' ? '' : 'opponent '}teams...`}
          />
        </div>

        {allPlayers.length > 0 && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-medium">
                Available Players: {availablePlayers.length}/{allPlayers.length}
              </h3>
              
              {hasAnyHistoricalData && (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowCareerStats(!showCareerStats)}
                    className={`p-4 text-xs text-center flex justify-between items-center transition-colors appearance-none select-none outline-none border-none bg-transparent cursor-pointer transition-all focus:outline-none focus:border-none focus:ring-0 ${
                      showCareerStats 
                        ? 'bg-neutral-700 text-neutral-700 hover:bg-neutral-500' 
                        : 'bg-neutral-700 text-neutral-700 hover:bg-neutral-500'
                    }`}
                    style={{ 
                      border: 'none',
                      outline: 'none',
                      boxShadow: 'none',
                      WebkitAppearance: 'none',
                      MozAppearance: 'none',
                      appearance: 'none'
                    }}
                  >
                    {showCareerStats ? 'Show Season' : 'Show Career'}
                  </button>
                </div>
              )}
            </div>
            
{/*            {hasAnyHistoricalData && (
              <div className="mb-3 p-2 bg-blue-50 rounded text-xs text-blue-700">
                <div className="flex items-center space-x-4">
                  <span>📊 Enhanced with historical data</span>
                  <span>📈 Recent form tracking</span>
                  <span>🎯 Handicap performance analysis</span>
                </div>
              </div>
            )}*/}
            
            <div className="border border-neutral-200 p-2 mb-4 max-h-64 overflow-y-auto">
              {allPlayers.map((player) => renderPlayerCard(player, teamType))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="container mx-auto p-4">
         
      <h1 className="app-title">Game Night Matchups</h1>
      <div className="text-xs text-gray-500 mb-4 flex justify-between items-center">
        <span>Found {teams.length} teams and {teamStats.length} players</span>
        {teamStats.some(p => p.totalHistoricalMatches > 0) && (
          <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full">
            ✓ Historical data loaded
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md-grid-cols-2 gap-6 mb-8">
        {renderTeamSection('home', selectedHomeTeam, homeTeamAllPlayers, homeTeamPlayers, actions.setHomeTeam)}
        {renderTeamSection('away', selectedAwayTeam, awayTeamAllPlayers, awayTeamPlayers, actions.setAwayTeam)}
      </div>

      {/* Summary stats if historical data is available */}
{/*      {teamStats.some(p => p.totalHistoricalMatches > 0) && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <h3 className="font-medium mb-2">League Statistics Summary</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="text-center">
              <div className="font-semibold text-lg text-blue-600">
                {teamStats.filter(p => p.totalHistoricalMatches > 0).length}
              </div>
              <div className="text-gray-600">Players with History</div>
            </div>
            <div className="text-center">
              <div className="font-semibold text-lg text-green-600">
                {Math.max(...teamStats.map(p => p.seasonsPlayed || 1))}
              </div>
              <div className="text-gray-600">Max Seasons</div>
            </div>
            <div className="text-center">
              <div className="font-semibold text-lg text-purple-600">
                {teamStats.reduce((sum, p) => sum + (p.totalHistoricalMatches || 0), 0)}
              </div>
              <div className="text-gray-600">Total Matches</div>
            </div>
            <div className="text-center">
              <div className="font-semibold text-lg text-orange-600">
                {teamStats.filter(p => p.experienceLevel === 'veteran').length}
              </div>
              <div className="text-gray-600">Veterans</div>
            </div>
          </div>
        </div>
      )}*/}

      <div className="flex justify-center">
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded disabled:bg-gray-400"
          disabled={!selectedHomeTeam || !selectedAwayTeam}
          onClick={actions.handleTeamSelection}
        >
          Continue to Probability Matrix
        </button>
      </div>
    </div>
  );
};

export default TeamSelection;