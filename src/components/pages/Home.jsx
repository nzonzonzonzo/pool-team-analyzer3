import React from 'react';
import { Link } from 'react-router-dom';

const Home = () => {
  return (
      <div className="container mx-auto p-4">
          
          <div className="tools-grid">
          {/* League Statistics Tool */}
            <div className="tool-card">
              <h3 className="tool-title">League Statistics</h3>
              <p className="tool-description">
                All the stats that are fit to print.
              </p>
              <Link to="/stats" className="tool-button">
                View Statistics →
              </Link>
            </div>


          {/* Season Scheduler Tool */}
            <div className="tool-card">
              <h3 className="tool-title">Season Scheduler</h3>
              <p className="tool-description">
                Plan your team's season schedule to ensure fair rotation and maximize team performance.
              </p>
              <Link to="/season-scheduler" className="tool-button">
                Launch Scheduler →
              </Link>
            </div>

            {/* Game Night Matchups Tool */}
            <div className="tool-card">
              <h3 className="tool-title">Game Night Matchups</h3>
              <p className="tool-description">
                Get real-time recommendations for blind selections and strategic responses.
              </p>
              <Link to="/analyzer" className="tool-button">
                Launch Analyzer →
              </Link>
            </div>

            
          </div>
      </div>
  );
};

export default Home;