import React, { useState, useEffect, useRef } from 'react';
import { loadStatsData } from '../../../utils/StatsDataLoader';
import AvailabilityToggle from '../../shared/AvailabilityToggle';
import TeamHistory from './TeamHistory';



const CloseIcon = () => (
  <span className="text-neutral-500 hover:text-neutral-400 transition-colors z-30 cursor-pointer">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  </span>
);

const calculateActualTeamWinPercentage = (team, allMatches, showCareer) => {
  // For career mode, use the original calculation (aggregated player stats)
  if (showCareer) {
    return team.winPercentage;
  }
  
  // For current season, use match-based calculation to fix the edge case
  if (!allMatches || allMatches.length === 0) {
    return team.winPercentage; // fallback to original calculation
  }
  
  // Get all matches where this team actually played
  const teamMatches = allMatches.filter(match => 
    match.homeTeam === team.name || match.awayTeam === team.name
  );
  
  if (teamMatches.length === 0) {
    return team.winPercentage; // fallback if no match data
  }
  
  let totalGamesWon = 0;
  let totalGamesLost = 0;
  
  teamMatches.forEach(match => {
    const isHome = match.homeTeam === team.name;
    const teamScore = isHome ? match.homeScore : match.awayScore;
    const opponentScore = isHome ? match.awayScore : match.homeScore;
    
    totalGamesWon += teamScore || 0;
    totalGamesLost += opponentScore || 0;
  });
  
  const totalGames = totalGamesWon + totalGamesLost;
  return totalGames > 0 ? (totalGamesWon / totalGames) * 100 : team.winPercentage;
};

const UnifiedStandings = ({ currentSeasonData, allTimeData, allHistoricalMatches }) => {
  const [statsData, setStatsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCareer, setShowCareer] = useState(false);
  const [expandedTeams, setExpandedTeams] = useState(new Set());
  const [showModal, setShowModal] = useState(false);
  const [modalTeam, setModalTeam] = useState('');
  
  // New toggles
  const [showDivisions, setShowDivisions] = useState(true);
  const [showTeams, setShowTeams] = useState(true);

    const [isFiltersSticky, setIsFiltersSticky] = useState(false);
  const filtersRef = useRef(null);
  const triggerRef = useRef(null);



  // Monitor scroll to determine when filters should be sticky
  useEffect(() => {
    const handleScroll = () => {
      if (triggerRef.current) {
        const triggerRect = triggerRef.current.getBoundingClientRect();
        const headerHeight = 150; // Your fixed header height
        
        // Make sticky when the trigger element reaches the header
        setIsFiltersSticky(triggerRect.top <= headerHeight);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await loadStatsData();
      setStatsData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleTeamExpansion = (teamName) => {
    const newExpanded = new Set(expandedTeams);
    if (newExpanded.has(teamName)) {
      newExpanded.delete(teamName);
    } else {
      newExpanded.add(teamName);
    }
    setExpandedTeams(newExpanded);
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <div className="text-center py-8">
          <div className="loading"><div></div><div></div></div>
          <p className="mt-4 text-neutral-600">Loading standings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-4">
        <div className="text-center py-8">
          <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
            <h2 className="text-xl font-semibold mb-2 text-red-800">Error Loading Data</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={loadData}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentTeams = showCareer ? statsData.teams.allTime : statsData.teams.current;
  const currentPlayers = showCareer ? statsData.individuals.allTime : statsData.individuals.current;
  const matchDataToUse = showCareer ? allHistoricalMatches : (currentSeasonData?.matches || []);
  /*const currentSeason = statsData?.meta?.currentSeason;*/

  // Create a lookup map for individual player data
  const playerLookup = {};
  currentPlayers.forEach(player => {
    playerLookup[player.name] = player;
  });

  // Helper function to get division from player data
  const getTeamDivision = (team) => {
    if (!team.players || team.players.length === 0) return 'Unknown';
    
    // Get divisions of all players in the team
    const playerDivisions = team.players
      .map(player => {
        const individualData = playerLookup[player.name];
        return individualData?.division || player.division;
      })
      .filter(div => div && div !== 'Unknown' && div !== null);
    
    // Return most common division
    if (playerDivisions.length === 0) return 'Unknown';
    
    const divisionCounts = {};
    playerDivisions.forEach(div => {
      divisionCounts[div] = (divisionCounts[div] || 0) + 1;
    });
    
    return Object.keys(divisionCounts).reduce((a, b) => 
      divisionCounts[a] > divisionCounts[b] ? a : b
    );
  };

  // Add division info to teams
  const teamsWithDivisions = currentTeams.map(team => ({
    ...team,
    division: getTeamDivision(team)
  }));

  // Add division info to players
  const playersWithDivisions = currentPlayers.map(player => ({
    ...player,
    division: player.division || 'Unknown'
  }));

  // Group by division if needed
  const groupByDivision = (data) => {
    const grouped = {};
    data.forEach(item => {
      const division = item.division || 'Unknown';
      if (!grouped[division]) {
        grouped[division] = [];
      }
      grouped[division].push(item);
    });

    // Sort each division by win percentage
    Object.keys(grouped).forEach(division => {
      grouped[division].sort((a, b) => {
        // For teams, use the same calculation as display; for individuals, use originalWinPercentage
        if (a.players && b.players) {
          // This is team data - use the same calculation as display
          const aPercent = calculateActualTeamWinPercentage(a, matchDataToUse, showCareer);
          const bPercent = calculateActualTeamWinPercentage(b, matchDataToUse, showCareer);
          return bPercent - aPercent;
        } else {
          // This is individual data - use originalWinPercentage
          const aPercent = a.originalWinPercentage !== undefined ? a.originalWinPercentage : a.winPercentage;
          const bPercent = b.originalWinPercentage !== undefined ? b.originalWinPercentage : b.winPercentage;
          return bPercent - aPercent;
        }
      });
    });

    return grouped;
  };

    const getProbabilityClass = (winPercentage) => {
      const decimal = winPercentage / 100;
      
      if (decimal >= 0.65) return 'win-percent-excellent';
      if (decimal >= 0.59) return 'win-percent-very-good';
      if (decimal >= 0.54) return 'win-percent-good';
      if (decimal >= 0.51) return 'win-percent-slight-good';
      if (decimal >= 0.49) return 'win-percent-neutral';
      if (decimal >= 0.46) return 'win-percent-slight-bad';
      if (decimal >= 0.41) return 'win-percent-bad';
      if (decimal >= 0.35) return 'win-percent-very-bad';
      return 'win-percent-poor';
    };

  // Handle modal functions
  const openModal = (teamName) => {
    setModalTeam(teamName);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setModalTeam('');
  };

  // Modal component
  const Modal = ({ isOpen, onClose, children }) => {
    if (!isOpen) return null;

    return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-start z-50 info-popup-backdrop overflow-y-auto pt-8" onClick={onClose} style={{backgroundColor:'rgba(42, 42, 42, 0.6)', alignItems:'flex-start', backdropFilter:'blur(1px)'}}>
      <div 
        className="modal-container"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--neutral-800)',
          width: '95%',
          maxWidth: '48rem',
          maxHeight: 'calc(100vh - 4rem)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          margin: '0 auto',
          marginTop: '0.3rem' 
        }}
      >
        {/* Fixed Header */}
        <div 
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '.5rem',
            backgroundColor: 'var(--bg-color)',
            flexShrink: '0'
          }}
        >
          <div>
            <div className="text-xl font-semibold text-white">{modalTeam}</div>
            <div className="text-neutral-400">Team History</div>
          </div>
          <button 
            className="text-neutral-400 hover:text-white transition-colors" 
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '0.5rem',
              cursor: 'pointer'
            }}
          >
            <CloseIcon />
          </button>
        </div>
        
        {/* Scrollable Content */}
        <div 
          style={{
            flex: '1',
            overflowY: 'auto',
            padding: '1.5rem',
            backgroundColor: 'var(--bg-color)'
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

const TeamStandingsHeader = () => {
  return (
    <div className="overflow-x-auto table-container schedule-table" style={{marginBottom: '0px'}}>
      <table className="w-full">
        <thead className="bg-neutral-50 border-b border-neutral-200">
          <tr>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'5%'}}>
              <div>
                <span className="table-desktop-only">Rank</span>
                <span className="table-mobile-only">#</span>
              </div>
            </th>
            <th className="text-left text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'30%'}}>
              Team
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'5%'}}>
              Players
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'35%'}}>
              <div className="table-desktop-only">Team Record</div>
              <div className="table-mobile-only">Record</div>
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'10%'}}>
              <div>
                <span className="table-desktop-only text-center">Win %</span>
                <span className="table-mobile-only text-center">%</span>
              </div>
            </th>
            {showCareer && (
              <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'5%'}}>
                Seasons
              </th>
            )}
          </tr>
        </thead>
      </table>
    </div>
  );
};

const IndividualStandingsHeader = () => {
  return (
    <div className="overflow-x-auto table-container schedule-table" style={{marginBottom: '0px'}}>
      <table className="w-full">
        <thead className="bg-neutral-50 border-b border-neutral-200">
          <tr>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'5%'}}>
              <div>
                <span className="table-desktop-only">Rank</span>
                <span className="table-mobile-only">#</span>
              </div>
            </th>
            <th className="text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'30%'}}>
              <div className="text-left table-desktop-only" >Player</div>
              <div className="text-center table-mobile-only">Player</div>
            </th>
            <th className="text-left text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'20%'}}>
              Team
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'5%'}}>
              HCP
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'15%'}}>
              <div>
                <span className="table-desktop-only text-center">Games</span>
                <span className="table-mobile-only text-center">G</span>
              </div>
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'15%'}}>
              <div>
                <span className="table-desktop-only text-center">Matches</span>
                <span className="table-mobile-only text-center">M</span>
              </div>
            </th>
            <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'10%'}}>
              <div>
                <span className="table-desktop-only text-center">Win %</span>
                <span className="table-mobile-only text-center">%</span>
              </div>
            </th>
            {showCareer && (
              <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'10%'}}>
                Seasons
              </th>
            )}
          </tr>
        </thead>
      </table>
    </div>
  );
};


  const renderTeamStandings = () => {
  // Sort teams properly whether divisions are shown or not
    let sortedTeams = [...teamsWithDivisions];
    if (!showDivisions) {
      // When not showing divisions, sort all teams by the SAME calculation used for display
      sortedTeams.sort((a, b) => {
        const aPercent = calculateActualTeamWinPercentage(a, matchDataToUse, showCareer);
        const bPercent = calculateActualTeamWinPercentage(b, matchDataToUse, showCareer);
        return bPercent - aPercent;
      });
    }
    
    const dataToRender = showDivisions ? groupByDivision(teamsWithDivisions) : { 'All Teams': sortedTeams };
    const divisions = Object.keys(dataToRender).sort();

    return (
      <div className="overflow-x-auto -mx-3 md:mx-0" /*style={{maxHeight: '38rem'}}*/>
        {divisions.map(division => (
          <div key={division} className="bg-white rounded-lg shadow-sm border border-neutral-200 overflow-hidden">
            {showDivisions && (
              <div className="bg-neutral-50 px-6 py-4 border-b border-neutral-200">
                <div className="text-lg font-semibold text-neutral-900" style={{padding:'3px 10px'}}>
                  {division === 'Unknown' ? 'Unassigned Division' : 
                   division === 'All Teams' ? 'All Teams' : `${division}`}
                </div>
                <div className="text-sm text-neutral-600" style={{padding:'0px 10px'}}>
                  {dataToRender[division].length} teams
                </div>
              </div>
            )}

            <div className="overflow-x-auto table-container" style={{paddingBottom:'20px', overflowY: 'auto', contain: 'layout'}}>
              <table className="w-full">
               {/* <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding " style={{width:'5%'}}>
                      <div>
                      <span className="table-desktop-only"> Rank</span>
                      <span className="table-mobile-only">#</span>
                    </div>
                    </th>
                    <th className="text-left text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'30%'}}>
                      Team
                    </th>
                    <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'5%'}}>
                      Players
                    </th>
                    <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'35%'}}>
                      <div className="table-desktop-only"> Team Record </div>
                      <div className="table-mobile-only"> Record </div>
                    </th>
                    <th className=" text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'10%'}}>
                      <div>
                      <span className="table-desktop-only text-center">Win %</span>
                      <span className="table-mobile-only text-center">%</span>
                    </div>
                      
                    </th>
                    {showCareer && (
                      <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'5%'}}>
                        Seasons
                      
                      </th>
                    )}
                  </tr>
                </thead>*/}
                <tbody className="bg-white divide-y divide-neutral-200">
                  {dataToRender[division].map((team, index) => (
                    <React.Fragment key={`${team.name}-${showCareer ? 'career' : 'current'}`}>
                      {/* Team Row */}
                      <tr 
                        className="hover:bg-neutral-50 transition-colors cursor-pointer"
                        onClick={() => toggleTeamExpansion(team.name)}
                      >
                        <td className="px-4 py-3 text-center font-medium text-neutral-900 table-cell-text-small table-cell-padding" style={{width:'5%'}}>
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 font-medium text-neutral-900 table-cell-text-small table-cell-padding" style={{width:'30%'}}>
                              {expandedTeams.has(team.name) ? '▼' : '▶'} &nbsp;
                            {team.name}
                        </td>
                        <td className="px-4 py-3 text-center text-neutral-600 table-cell-text-small table-cell-padding table-desktop-only" style={{width:'5%'}}>
                          {team.playerCount}
                        </td>
                        <td className="px-4 py-3 text-center font-medium text-green-600 table-cell-text-small table-cell-padding" style={{width:'35%'}}>
                          {team.teamWins} - {team.teamLosses} 
                        </td>
                        <td className={
                          `px-4 py-3 text-center font-semibold table-cell-text-small table-cell-padding 
                          ${getProbabilityClass(calculateActualTeamWinPercentage(team, matchDataToUse, showCareer))}`}
                          style={{
                            width:'10%'}}>
                          {calculateActualTeamWinPercentage(team, matchDataToUse, showCareer).toFixed(1)}%
                        </td>
                        {showCareer && (
                          <td className="px-4 py-3 text-sm text-center text-neutral-600 table-cell-text-small table-cell-padding table-desktop-only" style={{width:'5%'}}>
                            {team.seasonsActive || 1}
                          </td>
                        )}
                      </tr>
                      
                      {/* Expanded Player Rows */}
                      {expandedTeams.has(team.name) && (
                        <tr className="bg-neutral-50">
                          <td colSpan={showCareer ? 7 : 6} className="px-4 py-0">
                            <div className="py-4">
                              
                              <div className="overflow-hidden schedule-table -mx-2 md:mx-0" style={{ alignItems:'center'}}>
                                <table className="w-full text-xs"  style={{width:'99.5%'}}>
                                  <thead className="bg-neutral-25 border-b border-neutral-100">
                                    <tr>
                                      <th className="text-left text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'25%'}}>Player</th>
                                      <th className="ext-center text-xs font-medium text-neutral-500 uppercase table-desktop-only table-cell-padding" style={{width:'5%'}}>HCP</th>
                                      
                                      <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'15%'}}>
                                        <div>
                                          <span className="table-desktop-only text-center">Games</span>
                                          <span className="table-mobile-only text-center">G</span>
                                        </div>
                                      </th>
                 
                                      <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'15%'}}><div>
                                          <span className="table-desktop-only text-center">Matches</span>
                                          <span className="table-mobile-only text-center">M</span>
                                        </div></th>
                                      <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'10%'}}>
                                        <div>
                                          <span className="table-desktop-only text-center">Win %</span>
                                          <span className="table-mobile-only text-center">%</span>
                                        </div>
                                      </th>
                                      {showCareer && (
                                        <th className="text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'5%'}}>
                                          Seasons
                                        </th>
                                      )}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-neutral-50">
                                    {team.players.map((player) => {
                                      // Get the individual standings data for this player
                                      const individualData = playerLookup[player.name] || player;
                                      
                                      return (
                                        <tr key={player.name} className="hover:bg-neutral-25">
                                          <td className="table-cell-padding ">
                                            <div className="table-mobile-only">
                                              <div className="px-4 py-3 table-cell-text-small table-cell-padding text-center font-medium text-neutral-900">{player.name} (HCP {player.handicap || '-'})</div>
                                            </div>
                                            <div className="table-desktop-only">
                                              <span className="px-4 py-3 table-cell-text-small table-cell-padding text-center font-medium text-neutral-900">{player.name}</span>
                                            </div>
                                          </td>
                                          <td className="px-3 py-2 text-center table-cell-text-small table-cell-padding font-medium text-neutral-900 table-desktop-only">
                                            {individualData.handicap || player.handicap || '-'}
                                          </td>
                                          <td className="px-3 py-2 text-center table-cell-text-small table-cell-padding font-medium text-red-600">
                                            {individualData.gamesWon} - {individualData.gamesLost}
                                          </td>
                                          <td className="px-3 py-2 text-center table-cell-text-small table-cell-padding font-medium text-orange-600">
                                            {individualData.matchesWon} - {individualData.matchesLost}
                                          </td>
                                          <td className={
                                            `px-3 py-2 text-center table-cell-text-small table-cell-padding font-semibold
                                            ${getProbabilityClass(individualData.originalWinPercentage || individualData.winPercentage || 0)}`}
                                           >
                                            {(individualData.originalWinPercentage ?? individualData.winPercentage ?? 0).toFixed(1)}%
                                          
                                          </td>
                                                
                                          {showCareer && (
                                            <td className="px-3 py-2 text-center text-sm text-neutral-600 table-desktop-only">
                                              {individualData.seasonsPlayed || player.seasonsWithTeam || 1}
                                            </td>
                                          )}
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                              <div style={{textAlign:'right', alignItems:'right'}}>
                              
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openModal(team.name);
                                  }}
                                  className="px-3 py-1 bg-blue-600 text-white rounded-md text-xs hover:bg-blue-700 transition-colors"
                                  style={{padding:'4px 2px'}}
                                >
                                  View Team History
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderIndividualStandings = () => {
    let sortedPlayers = [...playersWithDivisions];
  if (!showDivisions) {
    // When not showing divisions, sort all players by originalWinPercentage
    sortedPlayers.sort((a, b) => {
      const aPercent = a.originalWinPercentage !== undefined ? a.originalWinPercentage : a.winPercentage;
      const bPercent = b.originalWinPercentage !== undefined ? b.originalWinPercentage : b.winPercentage;
      return bPercent - aPercent;
    });
  }
  
  const dataToRender = showDivisions ? groupByDivision(playersWithDivisions) : { 'All Players': sortedPlayers };
  const divisions = Object.keys(dataToRender).sort();

    return (
      <div className="overflow-x-auto -mx-3 md:mx-0" /*style={{maxHeight: '60rem', overflowY: 'auto', minWidth:'200px'}}*/>
        {divisions.map(division => (
          <div key={division} className="bg-white border border-neutral-200 rounded-lg shadow-sm overflow-hidden">
            {showDivisions && (
              <div className="bg-neutral-50 px-6 py-4 border-b border-neutral-200">
                <div className="text-lg font-semibold text-neutral-900" style={{padding:'3px 10px'}}>
                  {division === 'Unknown' ? 'Unassigned Division' : 
                   division === 'All Teams' ? 'All Teams' : `${division}`}
                </div>
                <div className="text-sm text-neutral-600" style={{padding:'0px 10px'}}>
                  {dataToRender[division].length} teams
                </div>
              </div>
            )}
            
            <div className="overflow-x-auto table-container schedule-table" style={{paddingBottom:'20px', overflowY: 'auto'}}>
              <table className="w-full">
              {/*  <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                     <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'5%'}}>
                      <div>
                      <span className="table-desktop-only"> Rank</span>
                      <span className="table-mobile-only">#</span>
                    </div>
                    </th>
                    <th className="px-4 py-3 text-xs font-medium text-neutral-500 uppercase">
                      <div className="text-left table-desktop-only"  style={{width:'20%'}}> Player</div>
                      <div className="text-center table-mobile-only"  style={{width:'35%'}}> Player</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase table-cell-padding table-desktop-only" style={{width:'20%'}}>Team</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase table-desktop-only table-cell-padding" style={{width:'5%'}}>HCP</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding" style={{width:'15%'}}>
                      <div>
                        <span className="table-desktop-only text-center">Games</span>
                        <span className="table-mobile-only text-center">G</span>
                      </div>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding"style={{width:'15%'}}>
                      <div>
                        <span className="table-desktop-only text-center">Matches</span>
                        <span className="table-mobile-only text-center">M</span>
                      </div>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase table-cell-padding"style={{width:'10%'}}>
                      <div>
                        <span className="table-desktop-only text-center">Win %</span>
                        <span className="table-mobile-only text-center">%</span>
                      </div>
                    </th>
                    {showCareer && (
                      <th className="px-4 py-3 text-center text-xs font-medium text-neutral-500 uppercase table-desktop-only table-cell-padding" style={{width:'10%'}}>Seasons</th>
                    )}
                  </tr>
                </thead>*/}
                <tbody className="bg-white divide-y divide-neutral-200">
                  {dataToRender[division].map((player, index) => (
                    <tr key={player.name} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-3 py-2 text-center table-cell-text-small table-cell-padding font-medium text-neutral-900" style={{width:'5%'}}>
                        {index + 1}
                      </td>
                      <td className="px-3 py-2 table-cell-padding "  style={{width:'25%'}}>
                       <div className="table-mobile-only">
                          <div className="table-cell-text-small table-cell-padding text-center font-medium text-neutral-900">{player.name} (HCP {player.handicap || '-'})</div>
                          <div className="text-xs text-center text-neutral-600">{player.team}</div>
                        </div>
                        <div className="table-desktop-only">
                          <span>{player.name}</span>
                        </div>
                     
                      </td>
                      <td className="px-3 py-2 table-cell-text-small table-cell-padding  text-left text-neutral-600 table-desktop-only" style={{width:'20%'}}>
                        {player.team} 
                      </td>
                      <td className="px-3 py-2 table-cell-text-small table-cell-padding  text-center font-medium text-neutral-900 table-desktop-only" style={{width:'5%'}}>
                        {player.handicap || '-'}
                      </td>

                      <td className="px-3 py-2 table-cell-text-small table-cell-padding  text-center font-medium text-green-600" style={{width:'15%'}}>
                        {player.gamesWon} - {player.gamesLost}
                      </td>

                      <td className="px-3 py-2 table-cell-text-small table-cell-padding  text-center font-medium text-blue-600" style={{width:'10%'}}>
                        {player.matchesWon} - {player.matchesLost}
                      </td>
                      <td className={
                        `px-4 py-3 table-cell-text-small table-cell-padding text-center font-semibold
                        ${getProbabilityClass(player.originalWinPercentage || player.winPercentage || 0)}`}
                       style={{width:'10%'}}>
                        {(player.originalWinPercentage ?? player.winPercentage ?? 0).toFixed(1)}%
                        {/*<div className="items-center">
                          <div>{player.winPercentage.toFixed(1)}%</div>
                          {player.forfeitMatches > 0 && player.originalWinPercentage && 
                           Math.abs(player.originalWinPercentage - player.winPercentage) > 0.1 && (
                            <div className="text-xs text-neutral-500 mt-1">
                              ({player.originalWinPercentage.toFixed(1)}% incl. forfeits)
                            </div>
                          )}
                        </div>*/}
                      </td>
                      {showCareer && (
                        <td className="px-4 py-3 table-cell-text-small table-cell-padding text-center text-neutral-600 table-desktop-only">
                          {player.seasonsPlayed}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    );
  };



  return (
    <div className="container mx-auto">
      {/* Season Info */}

       {/* Invisible trigger element - when this hits the header, filters become sticky */}
      <div ref={triggerRef} style={{ 
        height: '-65px', marginBottom: '-66px' }} />

      {/* Sticky Filters Container */}
      <div 
        ref={filtersRef}
        className={`filters-sticky-container ${isFiltersSticky ? 'is-sticky' : ''}`}
      >
      
      <div className="mx-auto table-container" style={{maxWidth:'1125px'}}>
        <div className="flex justify-between">
              {/* Filters */}
      <div className="grid-simple grid-cols-1 md-grid-cols-2" style={{justifyItems:'left'}}>
     
        {/* Divisions Toggle */}
        <div className="flex items-center">
          <div className="flex items-center text-right">
            <span className="text-sm text-neutral-600">Divisions &nbsp;&nbsp;</span>
            <AvailabilityToggle
              isAvailable={showDivisions} 
              onChange={() => setShowDivisions(!showDivisions)}
            /> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
          </div>
        </div>

        {/* Teams Toggle */}
        <div className="flex items-center">
          <div className="flex items-center text-right">
            <span className="text-sm text-neutral-600">Teams &nbsp;&nbsp;</span>
            <AvailabilityToggle
              isAvailable={showTeams} 
              onChange={() => setShowTeams(!showTeams)}
            />
          </div>
        </div>
     
      </div>


              {/* Season/Career Toggle */}
      <div className="text-right" style={{justifyItems:'right'}}>
        <span className="flex items-center space-x-2">
          <div className="flex items-center gap-3 text-right">
            <span className="text-sm text-neutral-600"><div className="table-desktop-only"> Current Season &nbsp;&nbsp;</div><div className="table-mobile-only">Season/Career</div></span>
            <AvailabilityToggle
              isAvailable={showCareer} 
              onChange={() => setShowCareer(!showCareer)}
            />
            <span className="text-sm text-neutral-600 table-desktop-only">&nbsp;&nbsp;&nbsp;All Time</span>
          </div>
        </span>
    </div>
    </div>
    </div>
    <div style={{paddingTop:'1.25rem'}}>
    {showTeams ? <TeamStandingsHeader /> : <IndividualStandingsHeader />}
  </div>
</div>
{isFiltersSticky && <div className="sticky-placeholder" />}
   {/* <div className="flex justify-between">
        <span className="text-sm font-semibold text-neutral-800">
          {showCareer 
            ? `All-Time ${showTeams ? 'Team' : 'Individual'} Statistics` 
            : `Current Season`
          }
        </span>
        <span className="text-sm text-neutral-600 text-right">
          {showCareer 
            ? `${showTeams ? currentTeams.length : currentPlayers.length} ${showTeams ? 'teams' : 'players'} across multiple seasons`
            : `${showTeams ? currentTeams.length : currentPlayers.length} ${showTeams ? 'teams' : 'players'}`
          }
        </span>
      </div>*/}
      

      {/* Content */}
      {showTeams ? renderTeamStandings() : renderIndividualStandings()}

      {/* Modal */}
      <Modal isOpen={showModal} onClose={closeModal}>
        <TeamHistory 
          currentSeasonData={currentSeasonData}
          allTimeData={allTimeData}
          preSelectedTeam={modalTeam}
          showAllTime={showCareer}
          setShowAllTime={setShowCareer}
        />
      </Modal>

    </div>
  );
};

export default UnifiedStandings;