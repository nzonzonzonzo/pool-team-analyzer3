import React from 'react';
import { useSeasonScheduler } from '../../../context/SeasonSchedulerContext';
import { formatName } from '../../../utils/formatters';

const SeasonAvailability = () => {
  const { state, actions, helpers } = useSeasonScheduler();
  const { scheduleData, selectedTeam, matchResults } = state;
  const teamPlayers = helpers.getActiveTeamPlayers();
  
  const nonByeMatches = helpers.getNonByeMatches();
  
  // Helper functions for match analysis
  const parseMatchResultDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/(\d+)(st|nd|rd|th)/, '$1');
      const currentYear = new Date().getFullYear();
      const fullDate = `${cleaned}, ${currentYear}`;
      const date = new Date(fullDate);
      return isNaN(date.getTime()) ? null : date;
    } catch (e) {
      return null;
    }
  };
  
  const parseScheduleDate = (dateString) => {
    try {
      const cleaned = dateString.replace(/^\w+,\s*/, '').replace(/(\d+)(st|nd|rd|th)/, '$1');
      const year = scheduleData?.season?.year || new Date().getFullYear();
      const fullDate = `${cleaned}, ${year}`;
      const date = new Date(fullDate);
      return isNaN(date.getTime()) ? null : date;
    } catch (e) {
      return null;
    }
  };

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
        weekday: 'short', 
        month: 'short', 
        day: 'numeric' 
      });
    } catch (e) {
      return dateString;
    }
  };

  const isMatchPlayed = (match) => {
    if (!matchResults || matchResults.length === 0) return false;
    
    const teamMatches = matchResults.filter(result => {
      const homeTeamMatch = result.homeTeam && result.homeTeam.toLowerCase().includes(selectedTeam.toLowerCase());
      const awayTeamMatch = result.awayTeam && result.awayTeam.toLowerCase().includes(selectedTeam.toLowerCase());
      const opponentHomeMatch = result.homeTeam && result.homeTeam.toLowerCase().includes(match.opponent.toLowerCase());
      const opponentAwayMatch = result.awayTeam && result.awayTeam.toLowerCase().includes(match.opponent.toLowerCase());
      
      return (
        (homeTeamMatch && opponentAwayMatch) ||
        (awayTeamMatch && opponentHomeMatch)
      );
    });
    
    if (teamMatches.length === 0) return false;
    
    const scheduleDate = parseScheduleDate(match.date);
    if (!scheduleDate) return false;
    
    return teamMatches.some(result => {
      const resultDate = parseMatchResultDate(result.date);
      if (!resultDate) return false;
      
      const scheduleMonth = scheduleDate.getMonth();
      const scheduleDay = scheduleDate.getDate();
      const resultMonth = resultDate.getMonth();
      const resultDay = resultDate.getDate();
      
      return scheduleMonth === resultMonth && scheduleDay === resultDay;
    });
  };

  const getPlayersWhoPlayed = (match) => {
    if (!matchResults || matchResults.length === 0) return [];
    
    const teamMatches = matchResults.filter(result => {
      const homeTeamMatch = result.homeTeam && result.homeTeam.toLowerCase().includes(selectedTeam.toLowerCase());
      const awayTeamMatch = result.awayTeam && result.awayTeam.toLowerCase().includes(selectedTeam.toLowerCase());
      const opponentHomeMatch = result.homeTeam && result.homeTeam.toLowerCase().includes(match.opponent.toLowerCase());
      const opponentAwayMatch = result.awayTeam && result.awayTeam.toLowerCase().includes(match.opponent.toLowerCase());
      
      return (
        (homeTeamMatch && opponentAwayMatch) ||
        (awayTeamMatch && opponentHomeMatch)
      );
    });
    
    if (teamMatches.length === 0) return [];
    
    const scheduleDate = parseScheduleDate(match.date);
    if (!scheduleDate) return [];
    
    const matchingResults = teamMatches.filter(result => {
      const resultDate = parseMatchResultDate(result.date);
      if (!resultDate) return false;
      
      const scheduleMonth = scheduleDate.getMonth();
      const scheduleDay = scheduleDate.getDate();
      const resultMonth = resultDate.getMonth();
      const resultDay = resultDate.getDate();
      
      return scheduleMonth === resultMonth && scheduleDay === resultDay;
    });
    
    const playersWhoPlayed = [];
    matchingResults.forEach(result => {
      const isHomeTeam = result.homeTeam && result.homeTeam.toLowerCase().includes(selectedTeam.toLowerCase());
      const playerName = isHomeTeam ? result.homePlayer : result.awayPlayer;
      
      if (playerName && !playersWhoPlayed.includes(playerName)) {
        playersWhoPlayed.push(playerName);
      }
    });
    
    return playersWhoPlayed;
  };

  return (
    <div className="container mx-auto p-4">
      <div className="app-title">Season Scheduler</div>
      
      {/* Header Info */}
      <div className="flex justify-between mb-6">
        <span className="text-sm text-neutral-500">
          {selectedTeam}
        </span>
        <span className="text-sm text-neutral-500">
          {nonByeMatches.length} matches to manage
        </span>
      </div>

      {/* Schedule Management */}
      <div className="p-6 border rounded-lg mb-6" style={{ backgroundColor: 'var(--card-bg)' }}>
        {/* Header */}

          <div className="flex justify-between items-center mb-6">
            <span>
              <div className="text-lg font-semibold text-neutral-900">Player Availability</div>
              <div className="text-neutral-600">Set availability for each match</div>
            </span>
            <span>
              <div className="text-neutral-500">Team Roster</div>
              <div className="text-neutral-600">{teamPlayers.length} players</div>
            </span>
          </div>


        {/* Desktop View - Table */}
        <div className="desktop-only">
          <div className="overflow-x-auto">
            <table className="w-full shadow rounded-lg" style={{ backgroundColor: 'var(--card-bg)' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--neutral-100)' }}>
                  <th className="p-3 text-left font-semibold text-neutral-800">Date</th>
                  <th className="p-3 text-left font-semibold text-neutral-800">Time</th>
                  <th className="p-3 text-left font-semibold text-neutral-800">Opponent</th>
                  <th className="p-3 text-center font-semibold text-neutral-800">Available</th>
                  {teamPlayers.map(player => (
                    <th key={player.name} className="p-2 text-left font-semibold text-neutral-800 text-sm" style={{ minWidth: '5rem' }}>
                      <div className="truncate" title={player.name}>{formatName(player.name)}</div>
                      <div className="text-xs text-neutral-500">HCP: {player.handicap}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nonByeMatches.map((match, index) => {
                  const availablePlayers = helpers.getAvailablePlayersForDate(match.date);
                  const isPlayed = isMatchPlayed(match);
                  const playersWhoPlayed = isPlayed ? getPlayersWhoPlayed(match) : [];
                  
                  return (
                    <tr key={index} className={`hover:bg-neutral-50 ${isPlayed ? 'opacity-75' : ''}`} style={{ borderTop: '1px solid var(--neutral-200)' }}>
                      <td className="p-3 font-medium text-neutral-800">
                        <div className="flex items-center gap-2">
                          {formatDate(match.date)}
                        </div>
                      </td>
                      <td className="p-3 text-neutral-600">
                        {match.time || '—'}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-neutral-800">{match.opponent}</span>
                          {match.is_division_match && (
                            <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 8px', borderRadius: '0px' }}>
                              DIV
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <span className={`font-semibold ${
                          availablePlayers.length < teamPlayers.length * 0.5 ? 'text-danger' :
                          availablePlayers.length < teamPlayers.length * 0.75 ? 'text-warning' :
                          'text-secondary'
                        }`}>
                          {availablePlayers.length}/{teamPlayers.length}
                        </span>
                      </td>
                      {teamPlayers.map(player => {
                        const available = helpers.isPlayerAvailable(player.name, match.date);
                        const didPlay = isPlayed && playersWhoPlayed.includes(player.name);
                        
                        return (
                          <td key={`${player.name}-${match.date}`} className="p-2 text-center">
                            <button
                              onClick={() => !isPlayed && actions.togglePlayerAvailability(player.name, match.date)}
                              disabled={isPlayed}
                              className={`transition-colors ${
                                isPlayed 
                                  ? didPlay
                                    ? 'bg-primary text-neutral-700 cursor-default'
                                    : 'bg-neutral-200 cursor-not-allowed'
                                  : available 
                                    ? 'bg-secondary hover:bg-secondary-dark' 
                                    : 'bg-danger hover:bg-danger'
                              }`}
                              style={{
                                width: '1.5rem',
                                height: '1.5rem',
                                borderRadius: '0.01rem',
                                border: '1px solid',
                                borderColor: isPlayed 
                                  ? didPlay 
                                    ? 'var(--primary-dark)' 
                                    : 'var(--neutral-300)'
                                  : available 
                                    ? 'var(--secondary-dark)' 
                                    : 'var(--danger)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                position: 'relative',
                                verticalAlign: 'top',
                                boxSizing: 'border-box'
                              }}
                              title={`${player.name} - ${
                                isPlayed 
                                  ? didPlay 
                                    ? 'Played in this match' 
                                    : 'Did not play in this match'
                                  : available 
                                    ? 'Available' 
                                    : 'Unavailable'
                              }`}
                            >
                              {isPlayed ? (
                                didPlay ? (
                                  <span className="text-neutral-800 text-xs font-bold" style={{ lineHeight: '1' }}>P</span>
                                ) : null
                              ) : (
                                available && <span className="text-neutral-50 text-xs" style={{ lineHeight: '1' }}>✓</span>
                              )}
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
        <div className="mobile-only overflow-y-auto" style={{maxHeight:'45rem'}}>
          <div className="space-y-4">
            {nonByeMatches.map((match, index) => {
              const availablePlayers = helpers.getAvailablePlayersForDate(match.date);
              const isPlayed = isMatchPlayed(match);
              const playersWhoPlayed = isPlayed ? getPlayersWhoPlayed(match) : [];
              
              return (
                <div key={index} className={`p-4 border rounded-lg ${isPlayed ? 'opacity-75' : ''}`} style={{ backgroundColor: 'var(--card-bg)' }}>
                  {/* Match Header */}
                  <div className="text-center mb-4"  style={{borderTop:'0.5px solid var(--neutral-400)', padding:'10px 0px'}}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="font-semibold text-lg text-neutral-800">
                        {formatDate(match.date)}
                      </div>
                      <span className="font-medium text-neutral-800">{match.opponent}</span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      {match.time && (
                        <div className="text-sm text-neutral-600">
                          {match.time}
                        </div>
                      )}
                      
                      {match.is_division_match && (
                        <span className="text-xs bg-danger text-neutral-50" style={{ padding: '2px 8px', borderRadius: '0px' }}>
                          DIVISION
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Player Grid - 3 columns on mobile */}
                  <div className="grid grid-cols-3 gap-4">
                    {teamPlayers.map(player => {
                      const available = helpers.isPlayerAvailable(player.name, match.date);
                      const didPlay = isPlayed && playersWhoPlayed.includes(player.name);
                      
                      return (
                        <button
                          key={`${player.name}-${match.date}`}
                          onClick={() => !isPlayed && actions.togglePlayerAvailability(player.name, match.date)}
                          disabled={isPlayed}
                          className={`p-2 border rounded-lg text-center transition-colors ${
                            isPlayed 
                              ? didPlay
                                ? 'cursor-default'
                                : 'cursor-not-allowed'
                              : available
                                ? 'hover:bg-neutral-50'
                                : 'hover:bg-neutral-50'
                          }`}
                          style={{
                            backgroundColor: isPlayed 
                              ? didPlay
                                ? 'var(--neutral-300)'
                                : 'var(--neutral-100)'
                              : available
                                ? 'rgba(129, 201, 149, 0.3)'
                                : 'rgba(242, 139, 130, 0.1)',
                            borderColor: isPlayed 
                              ? didPlay
                                ? 'rgba(138, 180, 248, 0.3)'
                                : 'var(--neutral-200)'
                              : available
                                ? 'rgba(129, 201, 149, 0.3)'
                                : 'rgba(242, 139, 130, 0.3)'
                          }}
                        >
                          <div className="font-medium text-sm truncate text-neutral-800" title={player.name}>
                            {formatName(player.name)}
                          </div>
{/*                          <div className="text-xs text-neutral-600">
                            HCP: {player.handicap}
                          </div>*/}
                        </button>
                      );
                    })}
                  </div>

                  {/* Availability Warning */}
                  {!isPlayed && availablePlayers.length < 4 && (
                    <div className={`mt-3 p-2 rounded text-center text-sm ${
                      availablePlayers.length < 2 
                        ? 'text-danger'
                        : 'text-warning'
                    }`} style={{
                      backgroundColor: availablePlayers.length < 2 
                        ? 'rgba(242, 139, 130, 0.1)'
                        : 'rgba(253, 214, 99, 0.1)'
                    }}>
                      ⚠️ {availablePlayers.length < 2 
                        ? `Only ${availablePlayers.length} players available!`
                        : `Only ${availablePlayers.length} players available`
                      }
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-center space-x-4">
        <button
          className="px-4 py-2 bg-gray-300 text-gray-800 rounded"
          onClick={() => actions.goToStep("team-selection")}
        >
          Back to Team Selection
        </button>
        
        <button
          className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          onClick={actions.handleAvailabilityManagement}
        >
         Recommended Lineup
        </button>
      </div>
    </div>
  );
};

export default SeasonAvailability;