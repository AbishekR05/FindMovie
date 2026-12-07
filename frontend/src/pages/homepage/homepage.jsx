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

function ArrowRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="2" y1="14" x2="6" y2="14" />
      <line x1="10" y1="8" x2="14" y2="8" />
      <line x1="18" y1="16" x2="22" y2="16" />
    </svg>
  );
}

const CLUE_ROWS = [
  { num: "01", label: "Male Lead", hint: "Full name or unique first name" },
  { num: "02", label: "Female Lead", hint: "Full name or unique first name" },
  { num: "03", label: "Movie Title", hint: "Exact film title" },
  { num: "04", label: "Featured Song", hint: "Opening track or music clue" },
];

const STEPS = [
  {
    num: "1",
    title: "Pick a Clue",
    desc: "Choose any of the four categories to focus your guess.",
  },
  {
    num: "2",
    title: "Match the Initial",
    desc: "Every answer starts with its clue letter. Unique first names count for leads.",
  },
  {
    num: "3",
    title: "Clear the Reel",
    desc: "Lock in all four answers to celebrate and advance to the next movie.",
  },
];

const HomePage = () => {
  const navigate = useNavigate();

  return (
    <main className="hp-page">
      <section className="hp-hero" aria-labelledby="hp-title">
        <div className="hp-hero-copy">
          <span className="hp-kicker">Cinema Guessing Game</span>
          <h1 id="hp-title" className="hp-title">
            Four clues. One movie. Can you name it?
          </h1>
          <p className="hp-sub">
            Every round reveals four starting letters—for the leads, the film title, and a song.
            Play solo at your own pace or team up in a live room with chat and voice.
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
              <span>Multiplayer Room</span>
            </button>
          </div>
        </div>

        <aside className="hp-ticket" aria-label="Game round overview">
          <div className="ticket-top">
            <div className="ticket-stamp">ADMIT ONE</div>
            <div className="ticket-series">ROUND BRIEF</div>
          </div>

          <div className="ticket-list">
            {CLUE_ROWS.map((row) => (
              <div key={row.num} className="ticket-row">
                <span className="ticket-num">{row.num}</span>
                <div className="ticket-row-text">
                  <span className="ticket-row-label">{row.label}</span>
                  <span className="ticket-row-hint">{row.hint}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="ticket-perforation" aria-hidden="true">
            <span className="perf-notch left" />
            <span className="perf-line" />
            <span className="perf-notch right" />
          </div>

          <div className="ticket-stub">
            <div className="stub-meta">
              <span className="stub-caption">DIFFICULTIES</span>
              <span className="stub-value">Easy • Medium • Difficult</span>
            </div>
            <div className="ticket-barcode" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        </aside>
      </section>

      <section className="hp-modes" aria-label="Game modes">
        <article className="mode-card" onClick={() => navigate("/single")} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("/single"); } }}>
          <div className="mode-icon">
            <SlidersIcon />
          </div>
          <div className="mode-body">
            <h2 className="mode-title">Single Player</h2>
            <p className="mode-desc">
              Filter by difficulty, peek at the answer if you get stuck, and roll straight into the next movie when you solve all four.
            </p>
          </div>
          <span className="mode-link">
            Start Solo <ArrowRightIcon />
          </span>
        </article>

        <article className="mode-card" onClick={() => navigate("/multi")} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("/multi"); } }}>
          <div className="mode-icon accent">
            <MicIcon />
          </div>
          <div className="mode-body">
            <h2 className="mode-title">Multiplayer Rooms</h2>
            <p className="mode-desc">
              Create a 6-digit room code, sync the exact same movie across all players, and talk it out via live chat or voice.
            </p>
          </div>
          <span className="mode-link">
            Open Lobby <ArrowRightIcon />
          </span>
        </article>
      </section>

      <section className="hp-steps" aria-labelledby="how-it-works">
        <div className="steps-header">
          <h2 id="how-it-works" className="steps-heading">How a Round Works</h2>
        </div>
        <div className="steps-grid">
          {STEPS.map((s) => (
            <div key={s.num} className="step-item">
              <span className="step-num">{s.num}</span>
              <div>
                <h3 className="step-title">{s.title}</h3>
                <p className="step-desc">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};

export default HomePage;
