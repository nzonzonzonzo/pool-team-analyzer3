import React, { useEffect, useState } from 'react';
import { useSeasonScheduler } from '../../../context/SeasonSchedulerContext';
import SearchableDropdown from '../../shared/SearchableDropdown';
import AvailabilityToggle from '../../shared/AvailabilityToggle';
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

  // Toggle player ignore status
  const togglePlayerActive = (playerName) => {
    const newIgnoredPlayers = new Set(ignoredPlayers);
    if (newIgnoredPlayers.has(playerName)) {
      newIgnoredPlayers.delete(playerName);
    } else {
      newIgnoredPlayers.add(playerName);
    }
    setIgnoredPlayers(newIgnoredPlayers);
  };

  // Check if player is active (not ignored)
  const isPlayerActive = (playerName) => {
    return !ignoredPlayers.has(playerName);
  };

  // Bulk actions
  const activateAllPlayers = () => {
    setIgnoredPlayers(new Set());
  };

  const deactivateInactivePlayers = () => {
    // Players with very low win percentages or no recent games
    const playersToIgnore = teamPlayers.filter(player => {
      const winPct = parseFloat(player.winPercentage) || 0;
      return winPct < 20 || (player.wins + player.losses) < 3;
    });
    
    const newIgnoredPlayers = new Set(ignoredPlayers);
    playersToIgnore.forEach(player => newIgnoredPlayers.add(player.name));
    setIgnoredPlayers(newIgnoredPlayers);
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
              <div>
                <h3 className="font-medium text-neutral-800">Team Roster</h3>
                {/*<p className="text-sm text-neutral-600">
                  Toggle off players who are no longer on the team
                </p>*/}
              </div>
              {/*<div className="flex gap-2">
                <button
                  onClick={deactivateInactivePlayers}
                  className="px-3 py-1 text-xs bg-warning text-neutral-800 rounded hover:opacity-80"
                  title="Deactivate players with low activity"
                >
                  Hide Inactive
                </button>
                <button
                  onClick={activateAllPlayers}
                  className="px-3 py-1 text-xs bg-secondary text-white rounded hover:opacity-80"
                  title="Activate all players"
                >
                  Show All
                </button>
              </div>*/}
            </div>

            {/* Player List */}
            <div className="space-y-4 mb-4">
              {teamPlayers.map(player => {
                const isActive = isPlayerActive(player.name);
                return (
                  <div key={player.name} className={`flex flex-start gap-4 items-center p-2 rounded border transition-all ${
                    isActive 
                      ? 'bg-neutral-100 border-neutral-200' 
                      : 'bg-neutral-50 border-neutral-200 opacity-60'
                  }`}>
                  <div className="flex items-center gap-3">
                      {/*<span className={`text-xs font-medium ${isActive ? 'text-secondary' : 'text-neutral-400'}`}>
                        {isActive ? 'Active' : 'Inactive'}
                      </span>*/}
                      <AvailabilityToggle
                        isAvailable={isActive}
                        onChange={() => togglePlayerActive(player.name)}
                      />
                    </div>
                    <div className="flex flex-start gap-4">
                      <div className={`font-medium text-sm ${isActive ? 'text-neutral-800' : 'text-neutral-500'}`}>
                        {formatName(player.name)}
                      </div>
                      <div className={`text-xs ${isActive ? 'text-neutral-600' : 'text-neutral-400'}`}>
                        {player.wins}-{player.losses} ({player.winPercentage}) • HCP: {player.handicap}
                      </div>
                    </div>
                    
                  </div>
                );
              })}
            </div>

            {/* Summary Stats */}
            <div className="p-3 rounded-lg border" style={{ backgroundColor: 'rgba(138, 180, 248, 0.1)', borderColor: 'rgba(138, 180, 248, 0.3)' }}>
              <div className="grid grid-cols-3 gap-4 text-center text-sm">
                <div>
                  <div className="font-bold text-secondary text-lg">{activePlayers.length}</div>
                  <div className="text-neutral-600">Active</div>
                </div>
                <div>
                  <div className="font-bold text-neutral-600 text-lg">{teamPlayers.length - activePlayers.length}</div>
                  <div className="text-neutral-600">Inactive</div>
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
            <div className="mt-6 p-4 rounded-lg border" style={{ backgroundColor: 'rgba(138, 180, 248, 0.1)', borderColor: 'rgba(138, 180, 248, 0.3)' }}>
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