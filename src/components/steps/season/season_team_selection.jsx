import React, { useEffect } from 'react';
import { useSeasonScheduler } from '../../../context/SeasonSchedulerContext';
import SearchableDropdown from '../../shared/SearchableDropdown';
import { formatName } from '../../../utils/formatters';

const SeasonTeamSelection = () => {
  const { state, actions, helpers } = useSeasonScheduler();
  const { scheduleData, selectedTeam, teamPlayers } = state;
  
  const teams = helpers.getTeams();
  
  // Load team players when team is selected
  useEffect(() => {
    if (selectedTeam) {
      actions.loadTeamPlayers(selectedTeam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTeam]); // Only depend on selectedTeam, not actions

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title">Season Scheduler</h1>
      
      {/* Header Info */}
      <div className="text-xs text-gray-500 mb-4 flex justify-between items-center" style={{ maxWidth: '52rem', margin: 'auto', padding: '5px 5px'}}>
        <span>
          {teams.length} teams • Last updated: {scheduleData?.extracted_at ? new Date(scheduleData.extracted_at).toLocaleDateString() : 'Unknown'}
        </span>
        <span>
          {scheduleData?.season?.name} {scheduleData?.season?.year} Season Management
        </span>
      </div>

      {/* Team Selection Card */}
      <div className="p-6 border rounded-lg mb-6 mx-auto" style={{ maxWidth: '50rem', backgroundColor: 'var(--card-bg)' }}>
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
        
        {/* Team Roster Preview */}
        {selectedTeam && teamPlayers.length > 0 && (
          <div className="mt-6">
            <h3 className="font-medium mb-3 text-neutral-800">Team Roster Preview</h3>
            <div className="p-4 rounded-lg" style={{ backgroundColor: 'rgba(138, 180, 248, 0.1)', borderColor: 'rgba(138, 180, 248, 0.3)' }}>
              <div className="grid grid-cols-2 gap-4">
                {teamPlayers.map(player => (
                  <div key={player.name} className="flex justify-between items-center p-2 rounded" style={{ backgroundColor: 'var(--card-bg)' }}>
                    <div>
                      <div className="font-medium text-sm text-neutral-800">
                        {formatName(player.name)}
                      </div>
                      <div className="text-xs text-neutral-600">
                        {player.wins}-{player.losses} ({player.winPercentage})
                      </div>
                    </div>
                    <div className="text-sm font-medium text-primary">
                      HCP: {player.handicap}
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-4 pt-4 border-t" style={{ borderColor: 'rgba(138, 180, 248, 0.3)' }}>
                {/*<div className="grid grid-cols-3 gap-4 text-center">*/}
                  {/*<div>
                    <div className="text-lg font-bold text-primary">
                      {teamPlayers.length}
                    </div>
                    <div className="text-xs text-primary">Players</div>
                  </div>*/}
                  <div>
                    <div className="text-lg font-bold text-secondary">
                      {Math.round(teamPlayers.reduce((sum, p) => sum + parseFloat(p.winPercentage), 0) / teamPlayers.length)}%
                    </div>
                    <div className="text-xs text-secondary">Avg Win Rate</div>
                  </div>
                  {/*<div>
                    <div className="text-lg font-bold text-neutral-600">
                      {Math.round(teamPlayers.reduce((sum, p) => sum + p.handicap, 0) / teamPlayers.length)}
                    </div>
                    <div className="text-xs text-neutral-700">Avg Handicap</div>
                  </div>*/}
                {/*</div>*/}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Season Overview */}
{/*      {selectedTeam && (
        <div className="p-6 border rounded-lg mb-8" style={{ backgroundColor: 'var(--card-bg)' }}>
          <h3 className="font-medium mb-4 text-neutral-800">Season Overview</h3>
          {(() => {
            const schedule = helpers.getSelectedTeamSchedule();
            if (!schedule) return null;
            
            return (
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
            );
          })()}
        </div>
      )}*/}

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
          disabled={!selectedTeam || teamPlayers.length === 0}
          onClick={actions.handleTeamSelection}
        >
          Continue to Availability Management
        </button>
      </div>
    </div>
  );
};

export default SeasonTeamSelection;