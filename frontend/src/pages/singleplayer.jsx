import React, { useEffect, useState } from "react";
import PuzzleGrid from "../components/puzzlegrid/puzzlegrid";

function RefreshIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

const SinglePlayer = () => {
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [difficulty, setDifficulty] = useState("all"); // all | easy | medium | difficult
  const [peekAnswer, setPeekAnswer] = useState(false);

  useEffect(() => {
    let mounted = true;
    const base = process.env.REACT_APP_SOCKET_URL || "http://localhost:4000";

    const fetchMovie = async () => {
      setLoading(true);
      setError(null);
      setPeekAnswer(false);
      try {
        const q = difficulty && difficulty !== "all" ? `?difficulty=${encodeURIComponent(difficulty)}` : "";
        const res = await fetch(`${base}/api/movies/random${q}`);
        const ct = res.headers.get("content-type") || "";
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`HTTP ${res.status} ${res.statusText}: ${text.slice(0, 200)}`);
        }
        if (!ct.includes("application/json")) {
          const text = await res.text();
          throw new Error(`non_json_response: ${text.slice(0, 200)}`);
        }
        const data = await res.json();
        if (!mounted) return;
        if (data && data.movie) setMovie(data.movie);
        else setError("no_movie_returned");
      } catch (err) {
        console.error("fetch movie failed", err);
        if (mounted) setError(err && err.message ? err.message : String(err));
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchMovie();

    return () => {
      mounted = false;
    };
  }, [difficulty]);

  const handleRefresh = () => {
    const base = process.env.REACT_APP_SOCKET_URL || "http://localhost:4000";
    setLoading(true);
    setError(null);
    setPeekAnswer(false);
    const q = difficulty && difficulty !== "all" ? `?difficulty=${encodeURIComponent(difficulty)}` : "";
    fetch(`${base}/api/movies/random${q}`)
      .then(async (res) => {
        const ct = res.headers.get("content-type") || "";
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`HTTP ${res.status} ${res.statusText}: ${text.slice(0, 200)}`);
        }
        if (!ct.includes("application/json")) {
          const text = await res.text();
          throw new Error(`non_json_response: ${text.slice(0, 200)}`);
        }
        return res.json();
      })
      .then((data) => {
        if (data && data.movie) setMovie(data.movie);
        else setError("no_movie_returned");
      })
      .catch((err) => {
        console.error("fetch movie failed", err);
        setError(err && err.message ? err.message : String(err));
      })
      .finally(() => setLoading(false));
  };

  return (
    <main className="single-wrapper">
      <div className="single-topbar">
        <div className="single-heading">
          <h1 className="section-title">Single Player</h1>
          <p className="section-subtitle">Select a tile and guess from its starting letter.</p>
        </div>

        <div className="filter-bar">
          <label htmlFor="difficulty-select" className="visually-hidden">Difficulty</label>
          <select
            id="difficulty-select"
            className="filter-select"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            aria-label="Select difficulty"
          >
            <option value="all">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="difficult">Difficult</option>
          </select>
          <button type="button" onClick={handleRefresh} className="btn-secondary" style={{ padding: "8px 14px", fontSize: 14 }}>
            <RefreshIcon />
            <span>New Movie</span>
          </button>
        </div>
      </div>

      <section className="movie-stage-card">
        {loading ? (
          <div className="loading-state">Loading puzzle…</div>
        ) : error ? (
          <div>
            <div className="error-banner">Could not reach server ({String(error)}). Playing offline sample.</div>
            <PuzzleGrid />
          </div>
        ) : (
          <div>
            <div className="movie-meta-row">
              {movie.year ? <span className="meta-pill">Year: {movie.year}</span> : null}
              <span className="meta-pill">Difficulty: {movie.difficulty || "standard"}</span>
              <button
                type="button"
                className="peek-pill"
                onClick={() => setPeekAnswer((v) => !v)}
              >
                {peekAnswer ? `Title: ${movie.title}` : "Peek Title"}
              </button>
            </div>
            <PuzzleGrid movie={movie} onAllFound={() => setTimeout(() => handleRefresh(), 1400)} />
          </div>
        )}
      </section>
    </main>
  );
};

export default SinglePlayer;
