import React from "react";
import { useNavigate } from "react-router-dom";
import "./homepage.css";

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

const PREVIEW_TILES = [
  { letter: "R", label: "Male Lead", tone: "default" },
  { letter: "R", label: "Female Lead", tone: "active" },
  { letter: "J", label: "Movie Title", tone: "solved" },
  { letter: "K", label: "Song", tone: "default" },
];

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <main className="hp-hero">
      <section className="hp-card" aria-labelledby="hp-title">
        <div className="hp-preview-grid" aria-hidden="true">
          {PREVIEW_TILES.map((tile, idx) => (
            <div key={idx} className={`hp-mini-tile ${tile.tone}`}>
              <span className="hp-mini-letter">{tile.letter}</span>
              <span className="hp-mini-label">{tile.label}</span>
            </div>
          ))}
        </div>

        <span className="hp-eyebrow">2×2 Cinema Puzzle</span>
        <h1 id="hp-title" className="hp-title">Guess the Movie from Four Initials</h1>
        <p className="hp-sub">
          Crack the Male Lead, Female Lead, Title, and Song from their starting letters — solo or in a live room with voice &amp; chat.
        </p>

        <div className="hp-actions">
          <button
            type="button"
            className="btn-primary hp-cta"
            onClick={() => navigate("/single")}
          >
            <UserIcon />
            <span>Play Solo</span>
          </button>
          <button
            type="button"
            className="btn-secondary hp-cta"
            onClick={() => navigate("/multi")}
          >
            <UsersIcon />
            <span>Play with Friends</span>
          </button>
        </div>
      </section>
    </main>
  );
};

export default HomePage;
