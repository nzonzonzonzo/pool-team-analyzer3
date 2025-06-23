import React, { useState, useEffect, useCallback } from 'react';
import TeamStandings from '../steps/stats/TeamStandings';
import IndividualStandings from '../steps/stats/IndividualStandings';
import TeamHistory from '../steps/stats/TeamHistory';
import { loadAppData } from '../../utils/DataLoader';
import { 
  calculatePlayerStats, 
  calculateTeamStats, 
  processIndividualStandings, 
  processTeamStandings
  // Removed unused imports: processAllTimeIndividualStandings, processAllTimeTeamStandings
} from '../../utils/statsCalculator';

const Stats = () => {
  const [activeSection] = useState('teamStandings'); // Removed setActiveSection since it's never used
  
  // Data states
  const [currentSeasonData, setCurrentSeasonData] = useState(null);
  const [allTimeData, setAllTimeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allHistoricalMatches, setAllHistoricalMatches] = useState([]);
  const [enhancedPlayerData, setEnhancedPlayerData] = useState(null);

  // Memoize functions to prevent unnecessary re-renders and fix dependency warnings
  const loadStatsData = useCallback(async () => {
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
  }, []); // Empty dependency array since it only depends on external API calls

  const loadAllTimeData = useCallback(async () => {
    if (!enhancedPlayerData) return;

    try {
      const basePath = process.env.PUBLIC_URL || '';
      
      // Load historical data
      const [matchesResponse, statsResponse] = await Promise.all([
        fetch(`${basePath}/data/all_matches_latest.json`),
        fetch(`${basePath}/data/player_stats_latest.json`)
      ]);

      if (matchesResponse.ok && statsResponse.ok) {
        const matches = await matchesResponse.json();
        const stats = await statsResponse.json();
        
        const allTimeProcessed = processAllTimeData(matches, stats, enhancedPlayerData.teamStats, allHistoricalMatches);
        setAllTimeData(allTimeProcessed);
      }

    } catch (error) {
      console.error('Error loading all-time data:', error);
    }
  }, [enhancedPlayerData, allHistoricalMatches]); // Added proper dependencies

  const loadEnhancedData = useCallback(async () => {
    try {
      console.log('Loading enhanced player data (same as TeamSelection)...');
      const appData = await loadAppData();
      setEnhancedPlayerData(appData);
      setAllHistoricalMatches(appData.allMatches || []);
      console.log(`Loaded enhanced data for ${appData.teamStats.length} players`);
    } catch (error) {
      console.error('Error loading enhanced data:', error);
    }
  }, []); // Empty dependency array since it only depends on external API calls

  // Load data on component mount
  useEffect(() => {
    loadStatsData();
  }, [loadStatsData]); // Fixed dependency

  // Load enhanced player data (same as TeamSelection uses)
  useEffect(() => {
    loadEnhancedData();
  }, [loadEnhancedData]); // Fixed dependency

  // Reload all-time data when enhanced player data is loaded
  useEffect(() => {
    if (enhancedPlayerData && allHistoricalMatches.length > 0) {
      loadAllTimeData();
    }
  }, [loadAllTimeData, enhancedPlayerData, allHistoricalMatches]); // Fixed dependency

  const processSeasonData = (matches, stats) => {
    // Calculate player and team stats from match data
    const { playerGameStats } = calculatePlayerStats(matches, true); // Removed unused playerMatchStats
    const { teamGameStats, teamMatchStats } = calculateTeamStats(matches, true);
    
    // Process individual standings
    const individualStandings = processIndividualStandings(stats, playerGameStats, playerGameStats); // Fixed to use playerGameStats instead of undefined playerMatchStats
    
    // Process team standings (now includes player game/match stats)
    const teamsArray = processTeamStandings(stats, teamGameStats, teamMatchStats, playerGameStats, playerGameStats); // Fixed to use playerGameStats instead of undefined playerMatchStats

    return {
      teams: teamsArray,
      individuals: individualStandings,
      matches: matches
    };
  };

  const processAllTimeData = (matches, stats, teamStats, historicalMatches) => {
    // Calculate comprehensive stats using both current and historical data
    const allMatches = [...matches, ...historicalMatches];
    
    // Calculate player and team stats from all match data
    const { playerGameStats } = calculatePlayerStats(allMatches, true); // Removed unused playerMatchStats
    const { teamGameStats, teamMatchStats } = calculateTeamStats(allMatches, true);
    
    // Process all-time individual standings
    const allTimeIndividuals = teamStats.map(player => {
      const gameStats = playerGameStats[player.name] || { gamesWon: 0, gamesLost: 0 };
      
      // Use enhanced data for career totals if available
      const careerWins = player.totalWins || player.wins || 0;
      const careerLosses = player.totalLosses || player.losses || 0;
      const careerTotal = careerWins + careerLosses;
      const careerWinPct = careerTotal > 0 ? (careerWins / careerTotal) * 100 : 0;
      
      // Use game stats for win percentage if available, otherwise use career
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
      
      <div className="relative">
        <div className={`transition-transform duration-300 ease-in-out`}>
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default Stats;