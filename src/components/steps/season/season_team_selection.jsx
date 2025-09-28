// Enhanced season_team_selection.jsx with player ignore functionality

import React, { useEffect, useState } from 'react';
import { useSeasonScheduler } from '../../../context/SeasonSchedulerContext';
import SearchableDropdown from '../../shared/SearchableDropdown';
import { formatName } from '../../../utils/formatters';

const SeasonTeamSelection = () => {
  const { state, actions, helpers } = useSeasonScheduler();
  const { scheduleData, selectedTeam, teamPlayers } = state;
  
  // Local state for managing ignored players
  const [ignoredPlayers, setIgnoredPlayers] = useState(new Set());
  
  const teams = helpers.getTeams();
  
  // Load team players when team is selected
  useEffect(() => {
    if (selectedTeam) {
      actions.loadTeamPlayers(selectedTeam);
      // Reset ignored players when switching teams
      setIgnoredPlayers(new Set());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTeam]);

  // Filter out ignored players from the active roster
  const activePlayers = teamPlayers.filter(player => !ignoredPlayers.has(player.name));
  const inactivePlayers = teamPlayers.filter(player => ignoredPlayers.has(player.name));

  // Toggle player ignore status
  const togglePlayerIgnore = (playerName) => {
    const newIgnoredPlayers = new Set(ignoredPlayers);
    if (newIgnoredPlayers.has(playerName)) {
      newIgnoredPlayers.delete(playerName);
    } else {
      newIgnoredPlayers.add(playerName);
    }
    setIgnoredPlayers(newIgnoredPlayers);
  };

  // Bulk actions
  const ignoreAllInactive = () => {
    // You can customize this logic based on your criteria for "inactive"
    // For example, players with very low win percentages or no recent games
    const playersToIgnore = teamPlayers.filter(player => {
      const winPct = parseFloat(player.winPercentage) || 0;
      return winPct < 20 || (player.wins + player.losses) < 3; // Example criteria
    });
    
    const newIgnoredPlayers = new Set(ignoredPlayers);
    playersToIgnore.forEach(player => newIgnoredPlayers.add(player.name));
    setIgnoredPlayers(newIgnoredPlayers);
  };

  const restoreAllPlayers = () => {
    setIgnoredPlayers(new Set());
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title">Season Scheduler</h1>
      
      {/* Header Info */}
      <div className="text-center mb-8">
        <p className="text-lg text-neutral-600 mb-2">
          {scheduleData?.season?.name} {scheduleData?.season?.year} Season Management
        </p>
        <div className="text-sm text-neutral-500">
          {teams.length} teams • Last updated: {scheduleData?.extracted_at ? new Date(scheduleData.extracted_at).toLocaleDateString() : 'Unknown'}
        </div>
      </div>

      {/* Team Selection Card */}
      <div className="p-6 border rounded-lg mb-6 mx-auto" style={{ maxWidth: '45rem', backgroundColor: 'var(--card-bg)' }}>
        <h2 className="text-xl font-semibold mb-4">Step 1: Select Your Team</h2>
        <div className="mb-4">
          <label className="block text-neutral-600 mb-2">
            Choose your team to manage this season:
          </label>
          <SearchableDropdown
            options={teams}
            value={selectedTeam}
            onChange={actions.setSelectedTeam}
            placeholder="Type to search teams..."
          />
        </div>
        
        {/* Team Roster Management */}
        {selectedTeam && teamPlayers.length > 0 && (
          <div className="mt-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-medium text-neutral-800">Team Roster Management</h3>
              <div className="flex gap-2">
                <button
                  onClick={ignoreAllInactive}
                  className="px-3 py-1 text-xs bg-warning text-neutral-800 rounded hover:opacity-80"
                  title="Ignore players with low activity or poor performance"
                >
                  Hide Inactive
                </button>
                <button
                  onClick={restoreAllPlayers}
                  className="px-3 py-1 text-xs bg-secondary text-white rounded hover:opacity-80"
                  title="Restore all players to active roster"
                >
                  Restore All
                </button>
              </div>
            </div>

            {/* Active Players Section */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <h4 className="font-medium text-secondary">
                  Active Players ({activePlayers.length})
                </h4>
                <span className="text-xs text-neutral-500">
                  (These players will be included in lineup planning)
                </span>
              </div>
              
              <div className="p-4 rounded-lg" style={{ backgroundColor: 'rgba(129, 201, 149, 0.1)', borderColor: 'rgba(129, 201, 149, 0.3)' }}>
                {activePlayers.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3">
                    {activePlayers.map(player => (
                      <div key={player.name} className="flex justify-between items-center p-3 rounded" style={{ backgroundColor: 'var(--card-bg)' }}>
                        <div className="flex-1">
                          <div className="font-medium text-sm text-neutral-800">
                            {formatName(player.name)}
                          </div>
                          <div className="text-xs text-neutral-600">
                            {player.wins}-{player.losses} ({player.winPercentage}) • HCP: {player.handicap}
                          </div>
                        </div>
                        <button
                          onClick={() => togglePlayerIgnore(player.name)}
                          className="px-2 py-1 text-xs bg-danger text-white rounded hover:opacity-80"
                          title={`Remove ${formatName(player.name)} from active roster`}
                        >
                          Ignore
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-neutral-500 py-4">
                    No active players. Use "Restore All" to bring back ignored players.
                  </div>
                )}
              </div>
            </div>

            {/* Ignored Players Section */}
            {inactivePlayers.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <h4 className="font-medium text-neutral-600">
                    Ignored Players ({inactivePlayers.length})
                  </h4>
                  <span className="text-xs text-neutral-500">
                    (These players are excluded from lineup planning)
                  </span>
                </div>
                
                <div className="p-4 rounded-lg" style={{ backgroundColor: 'rgba(139, 139, 139, 0.1)', borderColor: 'rgba(139, 139, 139, 0.3)' }}>
                  <div className="grid grid-cols-1 gap-3">
                    {inactivePlayers.map(player => (
                      <div key={player.name} className="flex justify-between items-center p-3 rounded opacity-75" style={{ backgroundColor: 'var(--card-bg)' }}>
                        <div className="flex-1">
                          <div className="font-medium text-sm text-neutral-600">
                            {formatName(player.name)}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {player.wins}-{player.losses} ({player.winPercentage}) • HCP: {player.handicap}
                          </div>
                        </div>
                        <button
                          onClick={() => togglePlayerIgnore(player.name)}
                          className="px-2 py-1 text-xs bg-secondary text-white rounded hover:opacity-80"
                          title={`Restore ${formatName(player.name)} to active roster`}
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Summary Stats */}
            <div className="p-3 rounded-lg" style={{ backgroundColor: 'rgba(138, 180, 248, 0.1)', borderColor: 'rgba(138, 180, 248, 0.3)' }}>
              <div className="grid grid-cols-3 gap-4 text-center text-sm">
                <div>
                  <div className="font-bold text-secondary text-lg">{activePlayers.length}</div>
                  <div className="text-neutral-600">Active</div>
                </div>
                <div>
                  <div className="font-bold text-neutral-600 text-lg">{inactivePlayers.length}</div>
                  <div className="text-neutral-600">Ignored</div>
                </div>
                <div>
                  <div className="font-bold text-primary text-lg">{teamPlayers.length}</div>
                  <div className="text-neutral-600">Total</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Schedule Preview (if team is selected) */}
        {selectedTeam && (() => {
          const schedule = helpers.getSelectedTeamSchedule();
          if (!schedule) return null;
          
          return (
            <div className="mt-6 p-4 rounded-lg" style={{ backgroundColor: 'rgba(138, 180, 248, 0.1)', borderColor: 'rgba(138, 180, 248, 0.3)' }}>
              <h4 className="font-medium mb-3 text-neutral-800">Season Overview</h4>
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-primary">
                    {schedule.total_matches}
                  </div>
                  <div className="text-sm text-primary">Total Matches</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-danger">
                    {schedule.division_matches}
                  </div>
                  <div className="text-sm text-danger">Division Games</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-neutral-600">
                    {schedule.bye_weeks}
                  </div>
                  <div className="text-sm text-neutral-700">Bye Weeks</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-secondary">
                    {schedule.schedule.filter(m => !m.is_bye).length}
                  </div>
                  <div className="text-sm text-secondary">Games to Play</div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Navigation */}
      <div className="flex justify-center space-x-4">
        <button
          className="px-4 py-2 bg-gray-300 text-gray-800 rounded"
          onClick={actions.handleReset}
        >
          Start Over
        </button>
        
        <button
          className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          disabled={!selectedTeam || activePlayers.length === 0}
          onClick={() => {
            // Pass only active players to the next step
            actions.setFilteredTeamPlayers(activePlayers);
            actions.handleTeamSelection();
          }}
        >
          Continue with {activePlayers.length} Active Players
        </button>
      </div>
    </div>
  );
};

export default SeasonTeamSelection;