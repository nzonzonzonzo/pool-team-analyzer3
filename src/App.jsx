import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { applyTheme } from "./utils/theme";
import Header from './components/shared/Header';
import Footer from './components/shared/Footer';
import Home from './components/pages/Home';
import Analyzer from './components/pages/Analyzer';
import SeasonScheduler from './components/pages/SeasonScheduler';
import Stats from './components/pages/Stats';
import About from './components/pages/About';
import Bracket from './components/pages/Bracket';
import './App.css';

// Force dark mode by always applying dark theme
applyTheme(true); // Always dark mode

// ScrollToTop component to handle navigation scrolling
function ScrollToTop() {
  const { pathname } = useLocation();
  
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  
  return null;
}

function App() {
  // Force dark theme always on app load
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
  }, []);

  return (
    <Router>
      <ScrollToTop />
      <div className="App">
        <Header />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/analyzer" element={<Analyzer />} />
            <Route path="/stats" element={<Stats />} />
            <Route path="/season-scheduler" element={<SeasonScheduler />} />
            <Route path="/about" element={<About />} />
            <Route path="/bracket" element={<Bracket />} />
            {/* Redirect old paths for compatibility */}
            <Route path="/Analyzer" element={<Analyzer />} />
            <Route path="/Stats" element={<Stats />} />
            <Route path="/SeasonScheduler" element={<SeasonScheduler />} />
            <Route path="/InfoPopup" element={<About />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

export default App;