import React, { useState, useEffect } from 'react';
import TeamStandings from '../steps/stats/TeamStandings';
import IndividualStandings from '../steps/stats/IndividualStandings';
import TeamHistory from '../steps/stats/TeamHistory';
import { loadAppData } from '../../utils/DataLoader';
import { 
  calculatePlayerStats, 
  calculateTeamStats, 
  processIndividualStandings, 
  processTeamStandings,
  processAllTimeIndividualStandings,
  processAllTimeTeamStandings
} from '../../utils/statsCalculator';

const Stats = () => {
  const [activeSection, setActiveSection] = useState('teamStandings');
  
  // Data states
  const [currentSeasonData, setCurrentSeasonData] = useState(null);
  const [allTimeData, setAllTimeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allHistoricalMatches, setAllHistoricalMatches] = useState([]);
  const [enhancedPlayerData, setEnhancedPlayerData] = useState(null);

  // Load data on component mount
  useEffect(() => {
    loadStatsData();
  }, []);

  // Load enhanced player data (same as TeamSelection uses)
  useEffect(() => {
    loadEnhancedData();
  }, []);

  // Reload all-time data when enhanced player data is loaded
  useEffect(() => {
    if (enhancedPlayerData && allHistoricalMatches.length > 0) {
      loadAllTimeData();
    }
  }, [enhancedPlayerData, allHistoricalMatches]);

  const loadEnhancedData = async () => {
    try {
      console.log('Loading enhanced player data (same as TeamSelection)...');
      const appData = await loadAppData();
      setEnhancedPlayerData(appData);
      console.log(`Loaded enhanced data for ${appData.teamStats.length} players`);
    } catch (error) {
      console.error('Error loading enhanced player data:', error);
    }
  };

  const loadAllHistoricalMatches = async () => {
    try {
      const basePath = process.env.PUBLIC_URL || '';
      const allMatches = [];
      
      // List of known historical season files to try
      const seasonFiles = [
        'all_matches_spring_2024.json',
        'all_matches_summer_2024.json', 
        'all_matches_fall_2024.json',
        'all_matches_spring_2025.json',
        'all_matches_summer_2025.json'
      ];
      
      // Try to load each season file
      for (const seasonFile of seasonFiles) {
        try {
          const response = await fetch(`${basePath}/data/${seasonFile}`);
          if (response.ok) {
            const matches = await response.json();
            console.log(`Loaded ${matches.length} matches from ${seasonFile}`);
            allMatches.push(...matches);
          }
        } catch (error) {
          console.log(`Could not load ${seasonFile}:`, error);
        }
      }
      
      // Also try archive directories
      const archiveSeasons = [
        'spring_2025'
      ];
      
      for (const archiveSeason of archiveSeasons) {
        try {
          const response = await fetch(`${basePath}/data/archives/${archiveSeason}/all_matches_FINAL.json`);
          if (response.ok) {
            const matches = await response.json();
            console.log(`Loaded ${matches.length} matches from archive ${archiveSeason}`);
            allMatches.push(...matches);
          }
        } catch (error) {
          console.log(`Could not load archive ${archiveSeason}:`, error);
        }
      }
      
      // Include current season matches
      if (currentSeasonData?.matches) {
        allMatches.push(...currentSeasonData.matches);
      }
      
      console.log(`Total historical matches loaded for stats: ${allMatches.length}`);
      setAllHistoricalMatches(allMatches);
      
    } catch (error) {
      console.error('Error loading historical match data for stats:', error);
    }
  };

  const loadAllTimeData = async () => {
    if (!enhancedPlayerData) return;
    
    try {
      console.log('Processing all-time data using enhanced player data...');
      const allTimeProcessed = processAllTimeDataFromEnhanced(enhancedPlayerData);
      setAllTimeData(allTimeProcessed);
    } catch (error) {
      console.log('Error processing all-time data:', error);
    }
  };

  const processAllTimeDataFromEnhanced = (appData) => {
    // Use the enhanced player data (same as TeamSelection) for all-time stats
    const { teamStats, allMatches } = appData;
    
    // Calculate player and team stats from all historical matches
    const { playerGameStats, playerMatchStats } = calculatePlayerStats(allMatches);
    const { teamGameStats, teamMatchStats } = calculateTeamStats(allMatches);
    
    // Process all-time individual standings using enhanced data
    const allTimeIndividuals = teamStats.map(player => {
      // Use the same logic as TeamSelection for career stats
      const hasHistoricalData = player.totalHistoricalMatches > 0 || player.seasonsPlayed > 1;
      let careerWins, careerLosses, careerTotal, careerWinPct;
      
      if (hasHistoricalData && player.totalValidMatches) {
        // Use the processed archive data (same as TeamSelection)
        careerTotal = player.totalValidMatches;
        careerWinPct = player.historicalWinRate ? player.historicalWinRate * 100 : 0;
        careerWins = Math.round(careerTotal * (careerWinPct / 100));
        careerLosses = careerTotal - careerWins;
      } else {
        // Fall back to current season
        careerWins = player.wins;
        careerLosses = player.losses;
        careerTotal = player.wins + player.losses;
        careerWinPct = parseFloat(player.winPercentage);
      }
      
      // Get game stats from match data
      const gameStats = playerGameStats[player.name] || { gamesWon: 0, gamesLost: 0 };
      const gameWinPercentage = (gameStats.gamesWon + gameStats.gamesLost) > 0 
        ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
        : careerWinPct;
      
      return {
        name: player.name,
        team: player.team,
        wins: careerWins,
        losses: careerLosses,
        total: careerTotal,
        winPercentage: gameWinPercentage,
        seasonsPlayed: player.seasonsPlayed || 1,
        gamesWon: gameStats.gamesWon,
        gamesLost: gameStats.gamesLost
      };
    }).sort((a, b) => b.winPercentage - a.winPercentage);
    
    // Process all-time team standings
    const teamData = {};
    
    // Group players by team using enhanced data
    teamStats.forEach(player => {
      const team = player.team;
      if (!teamData[team]) {
        teamData[team] = {
          name: team,
          division: player.division || 'Unknown',
          players: [],
          totalWins: 0,
          totalLosses: 0
        };
      }
      
      // Find the corresponding individual data for this player
      const playerIndividualData = allTimeIndividuals.find(p => p.name === player.name);
      if (playerIndividualData) {
        teamData[team].players.push({
          name: player.name,
          wins: playerIndividualData.wins,
          losses: playerIndividualData.losses,
          total: playerIndividualData.total,
          winPercentage: playerIndividualData.winPercentage,
          handicap: player.handicap || 0,
          gamesWon: playerIndividualData.gamesWon,
          gamesLost: playerIndividualData.gamesLost
        });
        
        teamData[team].totalWins += playerIndividualData.wins;
        teamData[team].totalLosses += playerIndividualData.losses;
      }
    });

    // Create final team array with game stats
    const allTimeTeamsArray = Object.values(teamData).map(team => {
      const gameStats = teamGameStats[team.name] || { gamesWon: 0, gamesLost: 0 };
      const matchStats = teamMatchStats[team.name] || { matchesWon: 0, matchesLost: 0 };
      
      return {
        ...team,
        totalWins: matchStats.matchesWon || team.totalWins,
        totalLosses: matchStats.matchesLost || team.totalLosses,
        totalMatches: (matchStats.matchesWon || team.totalWins) + (matchStats.matchesLost || team.totalLosses),
        winPercentage: (gameStats.gamesWon + gameStats.gamesLost) > 0 
          ? (gameStats.gamesWon / (gameStats.gamesWon + gameStats.gamesLost)) * 100 
          : 0,
        totalGamesWon: gameStats.gamesWon,
        totalGamesLost: gameStats.gamesLost
      };
    }).sort((a, b) => b.winPercentage - a.winPercentage);

    return {
      teams: allTimeTeamsArray,
      individuals: allTimeIndividuals
    };
  };

  const loadStatsData = async () => {
    try {
      setLoading(true);
      const basePath = process.env.PUBLIC_URL || '';
      
      // Load current season data
      const [matchesResponse, statsResponse] = await Promise.all([
        fetch(`${basePath}/data/all_matches_latest.json`),
        fetch(`${basePath}/data/player_stats_latest.json`)
      ]);

      if (matchesResponse.ok && statsResponse.ok) {
        const matches = await matchesResponse.json();
        const stats = await statsResponse.json();
        
        const currentData = processSeasonData(matches, stats);
        setCurrentSeasonData(currentData);
      }

    } catch (error) {
      console.error('Error loading stats data:', error);
    } finally {
      setLoading(false);
    }
  };

  const processSeasonData = (matches, stats) => {
    // Calculate player and team stats from match data
    const { playerGameStats, playerMatchStats } = calculatePlayerStats(matches, true);
    const { teamGameStats, teamMatchStats } = calculateTeamStats(matches, true);
    
    // Process individual standings
    const individualStandings = processIndividualStandings(stats, playerGameStats, playerMatchStats);
    
    // Process team standings (now includes player game/match stats)
    const teamsArray = processTeamStandings(stats, teamGameStats, teamMatchStats, playerGameStats, playerMatchStats);

    return {
      teams: teamsArray,
      individuals: individualStandings,
      matches: matches
    };
  };

  const renderSectionButtons = () => (
    <div className="flex justify-center mb-6">
      <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50">
        {[
          { id: 'teamStandings', label: 'Team Standings' },
          { id: 'individualStandings', label: 'Individual Standings' },
          { id: 'teamHistory', label: 'Team History' }
        ].map(section => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeSection === section.id
                ? 'bg-white text-neutral-900 shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {section.label}
          </button>
        ))}
      </div>
    </div>
  );

  const renderContent = () => {
    const commonProps = {
      currentSeasonData,
      allTimeData,
      allHistoricalMatches: enhancedPlayerData?.allMatches || allHistoricalMatches
    };

    switch (activeSection) {
      case 'teamStandings':
        return <TeamStandings {...commonProps} />;
      case 'individualStandings':
        return <IndividualStandings {...commonProps} />;
      case 'teamHistory':
        return <TeamHistory {...commonProps} />;
      default:
        return <TeamStandings {...commonProps} />;
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <h1 className="app-title text-center mb-8">League Statistics</h1>
        <div className="text-center">Loading stats data...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <h1 className="app-title text-center mb-8">League Statistics</h1>
      
      {renderSectionButtons()}
      
      <div className="relative overflow-hidden">
        <div className={`transition-transform duration-300 ease-in-out`}>
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default Stats;