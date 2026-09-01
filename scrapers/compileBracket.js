// scrapers/compileBracket.js
const fs = require('fs');
const path = require('path');

const MATCHES_PATH = path.join(__dirname, '../public/data/all_matches_latest.json');
const BRACKET_OUTPUT_PATH = path.join(__dirname, '../public/data/updated_bracket.json');

// Default initial state preserving all placeholder labels
const initialBracketData = {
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

function compileBracketData() {
  let bracketState = JSON.parse(JSON.stringify(initialBracketData));

  if (fs.existsSync(MATCHES_PATH)) {
    const rawMatches = fs.readFileSync(MATCHES_PATH, 'utf-8');
    const matches = JSON.parse(rawMatches);

    matches.forEach((match) => {
      if (match.isCompleted && match.bracketId && bracketState[match.bracketId]) {
        bracketState[match.bracketId] = {
          team1: match.team1Name || bracketState[match.bracketId].team1,
          score1: match.team1Score !== undefined ? String(match.team1Score) : "-",
          team2: match.team2Name || bracketState[match.bracketId].team2,
          score2: match.team2Score !== undefined ? String(match.team2Score) : "-"
        };
      }
    });
  }

  fs.writeFileSync(BRACKET_OUTPUT_PATH, JSON.stringify(bracketState, null, 2));
  console.log(`Updated bracket data compiled to ${BRACKET_OUTPUT_PATH}`);
}

compileBracketData();