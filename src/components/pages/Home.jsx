import React from 'react';
import { Link } from 'react-router-dom';

const Home = () => {
  return (
    <div className="home-page">
      <div className="container mx-auto p-4">

        {/* Tools Section */}
        <section className="tools-section">
          <h2 className="section-title">Available Tools</h2>
          
          <div className="tools-grid">
          {/* Season Scheduler Tool */}
            <div className="tool-card">
              <h3 className="tool-title">Season Scheduler</h3>
              <p className="tool-description">
                Plan and optimize your team's schedule throughout the season. Balance player workload, 
                maximize team performance, and ensure fair rotation.
              </p>
              {/*<ul className="tool-features">
                <li>Automated schedule generation</li>
                <li>Player availability tracking</li>
                <li>Performance-based recommendations</li>
                <li>Conflict resolution</li>
              </ul>*/}
              <Link to="/season-scheduler" className="tool-button">
                Launch Scheduler →
              </Link>
            </div>

            {/* Game Night Matchups Tool */}
            <div className="tool-card">
              <h3 className="tool-title">Game Night Matchups</h3>
              <p className="tool-description">
                Optimize your player lineup using advanced probability calculations and the Hungarian algorithm. 
                Get real-time recommendations for blind selections and strategic responses.
              </p>
              {/*<ul className="tool-features">
                <li>Multi-season player performance analysis</li>
                <li>Head-to-head matchup predictions</li>
                <li>Optimal lineup calculations</li>
                <li>Handicap performance tracking</li>
              </ul>*/}
              <Link to="/analyzer" className="tool-button">
                Launch Analyzer →
              </Link>
            </div>

            
          </div>
        </section>
      </div>
    </div>
  );
};

export default Home;