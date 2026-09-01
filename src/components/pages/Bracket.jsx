import React, { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import './Bracket.css';

const DEFAULT_BRACKET_DATA = {
  "tue-r1-1": { team1: "Hardly Potter", score1: "-", team2: "Mosconi Wild Card", score2: "-" },
  "tue-r1-2": { team1: "Lock,Chalk & 2 Smoking...", score1: "-", team2: "Eight Breakers", score2: "-" },
  "tue-r1-3": { team1: "No Safeties", score1: "-", team2: "Lassiter Wild Card", score2: "-" },
  "tue-r1-4": { team1: "Shotskis", score1: "-", team2: "The Chalking Dead", score2: "-" },
  "tue-r1-5": { team1: "Shots!!!!", score1: "-", team2: "Crane Wild Card", score2: "-" },
  "tue-r1-6": { team1: "The Cousins Greg", score1: "-", team2: "Demon Time", score2: "-" },
  "tue-r1-7": { team1: "Chalk Is Cheap", score1: "-", team2: "Strickland Wild Card", score2: "-" },
  "tue-r1-8": { team1: "Stick Talk", score1: "-", team2: "Rack Sabbath", score2: "-" },
  "tue-r2-1": { team1: "Mosconi R1 winner", score1: "-", team2: "Mosconi R1 winner", score2: "-" },
  "tue-r2-2": { team1: "Lassiter R1 winner", score1: "-", team2: "Lassiter R1 winner", score2: "-" },
  "tue-r2-3": { team1: "Crane R1 winner", score1: "-", team2: "Crane R1 winner", score2: "-" },
  "tue-r2-4": { team1: "Strickland R1 winner", score1: "-", team2: "Strickland R1 winner", score2: "-" },
  "tue-r3-1": { team1: "Tue Seed #1", score1: "-", team2: "Tue Seed #4", score2: "-" },
  "tue-r3-2": { team1: "Tue Seed #2", score1: "-", team2: "Tue Seed #3", score2: "-" },
  "tue-semi": { team1: "Tue R3 Winner", score1: "-", team2: "Tue R3 Winner", score2: "-" },
  "finals": { team1: "Tuesday Champion", score1: "-", team2: "Wednesday Champion", score2: "-" },
  "wed-semi": { team1: "Wed R3 Winner", score1: "-", team2: "Wed R3 Winner", score2: "-" },
  "wed-r3-1": { team1: "Wed Seed #1", score1: "-", team2: "Wed Seed #4", score2: "-" },
  "wed-r3-2": { team1: "Wed Seed #2", score1: "-", team2: "Wed Seed #3", score2: "-" },
  "wed-r2-1": { team1: "Hoppe R1 winner", score1: "-", team2: "Hoppe R1 winner", score2: "-" },
  "wed-r2-2": { team1: "Greenleaf R1 winner", score1: "-", team2: "Greenleaf R1 winner", score2: "-" },
  "wed-r2-3": { team1: "Caras R1 winner", score1: "-", team2: "Caras R1 winner", score2: "-" },
  "wed-r2-4": { team1: "Mizerak R1 winner", score1: "-", team2: "Mizerak R1 winner", score2: "-" },
  "wed-r1-1": { team1: "I NEED A SHOT!", score1: "-", team2: "Hoppe Wild Card", score2: "-" },
  "wed-r1-2": { team1: "Wild Nine West", score1: "-", team2: "Catzilla", score2: "-" },
  "wed-r1-3": { team1: "I'm Chalkin' Over Here", score1: "-", team2: "Greenleaf Wild Card", score2: "-" },
  "wed-r1-4": { team1: "Ball In Hand", score1: "-", team2: "Es - Cue - Me", score2: "-" },
  "wed-r1-5": { team1: "Cue Tang Clan", score1: "-", team2: "Caras Wild Card", score2: "-" },
  "wed-r1-6": { team1: "I'd Still Hit That", score1: "-", team2: "Hot Pockets", score2: "-" },
  "wed-r1-7": { team1: "Cue d'etat", score1: "-", team2: "Mizerak Wild Card", score2: "-" },
  "wed-r1-8": { team1: "Snookers And Blow", score1: "-", team2: "Seal Team 8-Ball", score2: "-" }
};

const Bracket = () => {
  const [bracketData, setBracketData] = useState(DEFAULT_BRACKET_DATA);

  useEffect(() => {
    fetch('/data/updated_bracket.json')
      .then((res) => res.json())
      .then((data) => setBracketData((prev) => ({ ...prev, ...data })))
      .catch((err) => console.log('Loaded default bracket placeholders', err));
  }, []);

  const getMatch = (id) => bracketData[id] || { team1: '-', score1: '-', team2: '-', score2: '-' };

  const drawBracketLines = useCallback(() => {
    const svg = document.getElementById('svgCanvas');
    const grid = document.getElementById('bracketGrid');
    if (!svg || !grid) return;

    const gridRect = grid.getBoundingClientRect();
    svg.setAttribute('width', gridRect.width);
    svg.setAttribute('height', gridRect.height);
    svg.innerHTML = '';

    const strokeColor = window.matchMedia && window.matchMedia('print').matches ? '#000000' : '#3b4252';

    const connections = [
      { top: 'tue-r1-1', bottom: 'tue-r1-2', target: 'tue-r2-1', side: 'left' },
      { top: 'tue-r1-3', bottom: 'tue-r1-4', target: 'tue-r2-2', side: 'left' },
      { top: 'tue-r1-5', bottom: 'tue-r1-6', target: 'tue-r2-3', side: 'left' },
      { top: 'tue-r1-7', bottom: 'tue-r1-8', target: 'tue-r2-4', side: 'left' },
      { top: 'tue-r3-1', bottom: 'tue-r3-2', target: 'tue-semi', side: 'left' },
      { single: 'tue-semi', target: 'finals', side: 'left-direct' },
      { top: 'wed-r1-1', bottom: 'wed-r1-2', target: 'wed-r2-1', side: 'right' },
      { top: 'wed-r1-3', bottom: 'wed-r1-4', target: 'wed-r2-2', side: 'right' },
      { top: 'wed-r1-5', bottom: 'wed-r1-6', target: 'wed-r2-3', side: 'right' },
      { top: 'wed-r1-7', bottom: 'wed-r1-8', target: 'wed-r2-4', side: 'right' },
      { top: 'wed-r3-1', bottom: 'wed-r3-2', target: 'wed-semi', side: 'right' },
      { single: 'wed-semi', target: 'finals', side: 'right-direct' }
    ];

    const createPath = (d) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('stroke', strokeColor);
      path.setAttribute('stroke-width', '2');
      path.setAttribute('fill', 'none');
      svg.appendChild(path);
    };

    connections.forEach((conn) => {
      if (conn.side === 'left-direct') {
        const el1 = document.getElementById(conn.single)?.getBoundingClientRect();
        const target = document.getElementById(conn.target)?.getBoundingClientRect();
        if (!el1 || !target) return;
        const x1 = el1.right - gridRect.left;
        const y1 = el1.top + el1.height / 2 - gridRect.top;
        const x2 = target.left - gridRect.left;
        const y2 = target.top + target.height / 2 - gridRect.top;
        createPath(`M ${x1} ${y1} L ${x2} ${y2}`);
        return;
      }

      if (conn.side === 'right-direct') {
        const el1 = document.getElementById(conn.single)?.getBoundingClientRect();
        const target = document.getElementById(conn.target)?.getBoundingClientRect();
        if (!el1 || !target) return;
        const x1 = el1.left - gridRect.left;
        const y1 = el1.top + el1.height / 2 - gridRect.top;
        const x2 = target.right - gridRect.left;
        const y2 = target.top + target.height / 2 - gridRect.top;
        createPath(`M ${x1} ${y1} L ${x2} ${y2}`);
        return;
      }

      const topEl = document.getElementById(conn.top)?.getBoundingClientRect();
      const botEl = document.getElementById(conn.bottom)?.getBoundingClientRect();
      const targetEl = document.getElementById(conn.target)?.getBoundingClientRect();

      if (!topEl || !botEl || !targetEl) return;

      if (conn.side === 'left') {
        const x1 = topEl.right - gridRect.left;
        const y1 = topEl.top + topEl.height / 2 - gridRect.top;
        const y2 = botEl.top + botEl.height / 2 - gridRect.top;
        const targetX = targetEl.left - gridRect.left;
        const targetY = targetEl.top + targetEl.height / 2 - gridRect.top;
        const midX = x1 + (targetX - x1) / 2;

        createPath(`M ${x1} ${y1} H ${midX} V ${y2} H ${x1} M ${midX} ${targetY} H ${targetX}`);
      } else {
        const x1 = topEl.left - gridRect.left;
        const y1 = topEl.top + topEl.height / 2 - gridRect.top;
        const y2 = botEl.top + botEl.height / 2 - gridRect.top;
        const targetX = targetEl.right - gridRect.left;
        const targetY = targetEl.top + targetEl.height / 2 - gridRect.top;
        const midX = x1 - (x1 - targetX) / 2;

        createPath(`M ${x1} ${y1} H ${midX} V ${y2} H ${x1} M ${midX} ${targetY} H ${targetX}`);
      }
    });
  }, []);

  useLayoutEffect(() => {
    drawBracketLines();
    window.addEventListener('resize', drawBracketLines);
    window.addEventListener('beforeprint', drawBracketLines);
    window.addEventListener('afterprint', drawBracketLines);

    return () => {
      window.removeEventListener('resize', drawBracketLines);
      window.removeEventListener('beforeprint', drawBracketLines);
      window.removeEventListener('afterprint', drawBracketLines);
    };
  }, [drawBracketLines]);

  return (
    <div className="bracket-container">
      <div className="bracket-grid" id="bracketGrid">
        <svg className="bracket-lines" id="svgCanvas" />

        {/* COLUMN 1: Tuesday Round 1 */}
        <div className="match-card col-1" id="tue-r1-1" style={{ gridRow: '1 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input text-xs" value={getMatch('tue-r1-1').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-1').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-1').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-1').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-2" style={{ gridRow: '3 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-2').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-2').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-2').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-2').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-3" style={{ gridRow: '5 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-3').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-3').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-3').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-3').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-4" style={{ gridRow: '7 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-4').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-4').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-4').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-4').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-5" style={{ gridRow: '9 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-5').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-5').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-5').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-5').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-6" style={{ gridRow: '11 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-6').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-6').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-6').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-6').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-7" style={{ gridRow: '13 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-7').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-7').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-7').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-7').score2} readOnly /></div>
        </div>
        <div className="match-card col-1" id="tue-r1-8" style={{ gridRow: '15 / span 2' }}>
          <div className="match-header"><span>Sep 8, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-8').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-8').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r1-8').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r1-8').score2} readOnly /></div>
        </div>

        {/* COLUMN 2: Tuesday Round 2 */}
        <div className="match-card col-2" id="tue-r2-1" style={{ gridRow: '2 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-1').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-1').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-1').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-1').score2} readOnly /></div>
        </div>
        <div className="match-card col-2" id="tue-r2-2" style={{ gridRow: '6 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-2').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-2').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-2').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-2').score2} readOnly /></div>
        </div>
        <div className="match-card col-2" id="tue-r2-3" style={{ gridRow: '10 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-3').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-3').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-3').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-3').score2} readOnly /></div>
        </div>
        <div className="match-card col-2" id="tue-r2-4" style={{ gridRow: '14 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-4').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-4').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r2-4').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r2-4').score2} readOnly /></div>
        </div>

        {/* COLUMN 3: Tuesday Round 3 */}
        <div className="match-card col-3" id="tue-r3-1" style={{ gridRow: '4 / span 2' }}>
          <div className="match-header"><span>Sep 16, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r3-1').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r3-1').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r3-1').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r3-1').score2} readOnly /></div>
        </div>
        <div className="match-card col-3" id="tue-r3-2" style={{ gridRow: '12 / span 2' }}>
          <div className="match-header"><span>Sep 16, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r3-2').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r3-2').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-r3-2').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-r3-2').score2} readOnly /></div>
        </div>

        {/* COLUMN 4: Tuesday Semi-Finals */}
        <div className="match-card col-4" id="tue-semi" style={{ gridRow: '8 / span 2' }}>
          <div className="match-header"><span>Sep 19, 12:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-semi').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-semi').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('tue-semi').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('tue-semi').score2} readOnly /></div>
        </div>

        {/* COLUMN 5: FINALS */}
        <div className="match-card col-5" id="finals" style={{ gridRow: '8 / span 2' }}>
          <div className="match-header"><span>Sep 21, 7:00 PM</span><span className="badge-finals">FINALS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('finals').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('finals').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('finals').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('finals').score2} readOnly /></div>
        </div>

        {/* COLUMN 6: Wednesday Semi-Finals */}
        <div className="match-card col-6" id="wed-semi" style={{ gridRow: '8 / span 2' }}>
          <div className="match-header"><span>Sep 19, 12:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-semi').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-semi').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-semi').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-semi').score2} readOnly /></div>
        </div>

        {/* COLUMN 7: Wednesday Round 3 */}
        <div className="match-card col-7" id="wed-r3-1" style={{ gridRow: '4 / span 2' }}>
          <div className="match-header"><span>Sep 16, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r3-1').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r3-1').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r3-1').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r3-1').score2} readOnly /></div>
        </div>
        <div className="match-card col-7" id="wed-r3-2" style={{ gridRow: '12 / span 2' }}>
          <div className="match-header"><span>Sep 16, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r3-2').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r3-2').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r3-2').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r3-2').score2} readOnly /></div>
        </div>

        {/* COLUMN 8: Wednesday Round 2 */}
        <div className="match-card col-8" id="wed-r2-1" style={{ gridRow: '2 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-1').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-1').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-1').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-1').score2} readOnly /></div>
        </div>
        <div className="match-card col-8" id="wed-r2-2" style={{ gridRow: '6 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-2').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-2').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-2').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-2').score2} readOnly /></div>
        </div>
        <div className="match-card col-8" id="wed-r2-3" style={{ gridRow: '10 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-3').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-3').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-3').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-3').score2} readOnly /></div>
        </div>
        <div className="match-card col-8" id="wed-r2-4" style={{ gridRow: '14 / span 2' }}>
          <div className="match-header"><span>Sep 15, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-4').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-4').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r2-4').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r2-4').score2} readOnly /></div>
        </div>

        {/* COLUMN 9: Wednesday Round 1 */}
        <div className="match-card col-9" id="wed-r1-1" style={{ gridRow: '1 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-1').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-1').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-1').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-1').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-2" style={{ gridRow: '3 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-2').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-2').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-2').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-2').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-3" style={{ gridRow: '5 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-3').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-3').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-3').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-3').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-4" style={{ gridRow: '7 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-4').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-4').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-4').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-4').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-5" style={{ gridRow: '9 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-5').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-5').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-5').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-5').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-6" style={{ gridRow: '11 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-6').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-6').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-6').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-6').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-7" style={{ gridRow: '13 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-7').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-7').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-7').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-7').score2} readOnly /></div>
        </div>
        <div className="match-card col-9" id="wed-r1-8" style={{ gridRow: '15 / span 2' }}>
          <div className="match-header"><span>Sep 9, 7:00 PM</span><span className="badge-vs">VS</span></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-8').team1} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-8').score1} readOnly /></div>
          <div className="team-row"><input type="text" className="team-input" value={getMatch('wed-r1-8').team2} readOnly /><input type="text" className="team-score-input" value={getMatch('wed-r1-8').score2} readOnly /></div>
        </div>
      </div>
    </div>
  );
};

export default Bracket;