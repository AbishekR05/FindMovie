import React from "react";
import { BrowserRouter as Router, Routes, Route, NavLink, Link } from "react-router-dom";
import HomePage from "./pages/homepage/homepage";
import SinglePlayer from "./pages/singleplayer";
import MultiPlayer from "./pages/multiplayer/multiplayer";

function FilmIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M7 4v16" />
      <path d="M17 4v16" />
      <path d="M2 12h20" />
      <path d="M2 8h5" />
      <path d="M2 16h5" />
      <path d="M17 8h5" />
      <path d="M17 16h5" />
    </svg>
  );
}

function App() {
  return (
    <Router>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="site-logo" aria-label="FindMovie Home">
            <span className="site-logo-mark">
              <FilmIcon />
            </span>
            <span>FindMovie</span>
          </Link>
          <nav className="site-nav" aria-label="Main navigation">
            <NavLink
              to="/single"
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              Single Player
            </NavLink>
            <NavLink
              to="/multi"
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              Multiplayer
            </NavLink>
          </nav>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/single" element={<SinglePlayer />} />
        <Route path="/multi" element={<MultiPlayer />} />
      </Routes>
    </Router>
  );
}

export default App;
