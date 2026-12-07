import React, { useState, useMemo, useRef, useEffect } from "react";
import "./puzzlegrid.css";
import sampleMovie from "../../data/sampleMovie.json";

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// contract: accepts optional `movie` prop. If not provided, falls back to sampleMovie.
// grid positions (row,col) -> index mapping:
// 0 -> (0,0) maleLead initial
// 1 -> (0,1) femaleLead initial
// 2 -> (1,0) movie title initial
// 3 -> (1,1) song initial (first song)
const PuzzleGrid = ({ movie, onSubmitGuess, onAllFound }) => {
  const [selectedCells, setSelectedCells] = useState([]);
  const [answerText, setAnswerText] = useState("");
  const inputRef = useRef(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [tileStatus, setTileStatus] = useState([null, null, null, null]); // null | 'success' | 'fail'
  const tileTimeouts = useRef({});
  const [tileLocked, setTileLocked] = useState([false, false, false, false]);
  const containerRef = useRef(null);
  const [confettiPlayed, setConfettiPlayed] = useState(false);

  useEffect(() => {
    const tt = tileTimeouts.current;
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      Object.values(tt || {}).forEach((t) => t && clearTimeout(t));
    };
  }, []);

  // When all tiles are locked, fire confetti once and notify parent via onAllFound
  useEffect(() => {
    const allLocked = tileLocked.length > 0 && tileLocked.every(Boolean);
    if (allLocked && !confettiPlayed) {
      setConfettiPlayed(true);
      fireConfetti();
      if (typeof onAllFound === "function") {
        try {
          onAllFound();
        } catch (err) {
          console.error('onAllFound handler threw', err);
        }
      }
    }
  }, [tileLocked, confettiPlayed, onAllFound]);

  const fireConfetti = (count = 40) => {
    const colors = ["#FBBF24", "#16A34A", "#DC2626", "#2563EB", "#F97316"];
    const container = containerRef.current || document.body;
    const pieces = [];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.style.background = colors[Math.floor(Math.random() * colors.length)];
      el.style.left = `${30 + Math.random() * 40}%`;
      el.style.transform = `rotate(${Math.random() * 360}deg)`;
      el.style.opacity = `${0.9 + Math.random() * 0.1}`;
      container.appendChild(el);
      pieces.push(el);
      setTimeout(() => {
        try { el.remove(); } catch (e) {}
      }, 2200 + Math.random() * 800);
    }
  };

  const showToast = (msg, ms = 2200) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };

  const activeMovie = movie || sampleMovie;

  // Reset grid state when the movie prop changes (new puzzle)
  useEffect(() => {
    setTileLocked([false, false, false, false]);
    setTileStatus([null, null, null, null]);
    setSelectedCells([]);
    setAnswerText("");
    setConfettiPlayed(false);
    Object.values(tileTimeouts.current || {}).forEach((t) => t && clearTimeout(t));
    tileTimeouts.current = {};
  }, [activeMovie && JSON.stringify([activeMovie.title, activeMovie.maleLead, activeMovie.femaleLead, (activeMovie.songs && activeMovie.songs[0]) || ''])]);

  const initials = useMemo(() => {
    const safe = (s) => (typeof s === "string" && s.trim().length > 0 ? s.trim() : "?");

    const male = safe(activeMovie.maleLead);
    const female = safe(activeMovie.femaleLead);
    const title = safe(activeMovie.title);
    let song = "";
    if (Array.isArray(activeMovie.songs) && activeMovie.songs.length > 0) {
      song = safe(activeMovie.songs[0]);
    } else {
      song = safe(activeMovie.musicDirector || "?");
    }

    const firstLetter = (str) => {
      const m = str.match(/[A-Za-z0-9]/);
      return m ? m[0].toUpperCase() : str.charAt(0).toUpperCase() || "?";
    };

    return [firstLetter(male), firstLetter(female), firstLetter(title), firstLetter(song)];
  }, [activeMovie]);

  const handleCellClick = (index) => {
    if (tileLocked[index]) return;

    setSelectedCells((prev) => {
      const next = prev.includes(index) ? prev.filter((i) => i !== index) : [index];
      setTimeout(() => {
        if (next.length > 0) {
          inputRef.current?.focus();
        } else {
          inputRef.current?.blur();
        }
      }, 0);
      return next;
    });
  };

  const labels = ["Male Lead", "Female Lead", "Movie Title", "Song"];
  const solvedCount = tileLocked.filter(Boolean).length;

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (selectedCells.length === 0) return;
    if (!answerText || answerText.trim().length === 0) return;

    const allowedLetters = selectedCells.map((i) => initials[i]).filter(Boolean).map((c) => c.toLowerCase());
    const guessFirst = answerText.trim().charAt(0).toLowerCase();
    if (!allowedLetters.includes(guessFirst)) {
      showToast(`Must start with "${allowedLetters.map((l) => l.toUpperCase()).join(", ")}"`);
      return;
    }

    const payload = {
      guess: answerText.trim(),
      selectedCells: [...selectedCells],
      movie: activeMovie,
    };

    // Flexible regex normalization: lowercase, strip diacritics & punctuation, collapse repeated chars and spaces
    const canonicalize = (s) =>
      String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .replace(/(.)\1+/g, "$1");

    const guessCanon = canonicalize(answerText);
    const guessTokens = answerText.trim().split(/\s+/).filter(Boolean);
    const host = (typeof window !== "undefined" && window.location && window.location.hostname) || "localhost";
    const base = process.env.REACT_APP_SOCKET_URL || `http://${host}:4000`;

    for (const idx of selectedCells) {
      if (tileLocked[idx]) continue;
      let actual = "";
      switch (idx) {
        case 0:
          actual = activeMovie.maleLead;
          break;
        case 1:
          actual = activeMovie.femaleLead;
          break;
        case 2:
          actual = activeMovie.title;
          break;
        case 3:
          if (Array.isArray(activeMovie.songs) && activeMovie.songs.length > 0) actual = activeMovie.songs[0];
          else actual = activeMovie.musicDirector || "";
          break;
        default:
          actual = "";
      }

      const actualCanon = canonicalize(actual);
      let ok = actualCanon.length > 0 && actualCanon === guessCanon;

      // For titles with a colon subtitle (e.g. "Indian 3: War Mode"), also accept the main title before ":"
      if (!ok && idx === 2 && typeof actual === "string" && actual.includes(":")) {
        const mainTitleCanon = canonicalize(actual.split(":")[0]);
        if (mainTitleCanon.length > 0 && mainTitleCanon === guessCanon) {
          ok = true;
        }
      }

      if (!ok && guessTokens.length === 1 && (idx === 0 || idx === 1)) {
        const guessFirstToken = guessTokens[0].toLowerCase();
        const actualFirst = (String(actual || '').split(/\s+/)[0] || '').toLowerCase();
        if (canonicalize(guessFirstToken) === canonicalize(actualFirst)) {
          try {
            const res = await fetch(`${base}/api/first-name-count?field=${idx===0? 'maleLead':'femaleLead'}&name=${encodeURIComponent(actualFirst)}`);
            if (res.ok) {
              const j = await res.json();
              const count = Number(j && j.count) || 0;
              if (count === 1) ok = true;
            }
          } catch (err) {
            console.warn('first-name-count lookup failed', err);
          }
        }
      }

      if (ok) {
        setTileLocked((prev) => {
          const c = [...prev];
          c[idx] = true;
          return c;
        });
        setTileStatus((prev) => {
          const copy = [...prev];
          copy[idx] = "success";
          return copy;
        });
        setSelectedCells((prev) => prev.filter((i) => i !== idx));
      } else {
        setTileStatus((prev) => {
          const copy = [...prev];
          copy[idx] = "fail";
          return copy;
        });

        if (tileTimeouts.current[idx]) clearTimeout(tileTimeouts.current[idx]);
        tileTimeouts.current[idx] = setTimeout(() => {
          setTileStatus((prev) => {
            const copy = [...prev];
            copy[idx] = null;
            return copy;
          });
        }, 900);
      }
    }

    if (typeof onSubmitGuess === "function") {
      try {
        onSubmitGuess(payload);
      } catch (err) {
        console.error("onSubmitGuess handler threw:", err);
      }
    }

    setAnswerText("");
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const activeLabel = selectedCells.length === 1 ? labels[selectedCells[0]] : null;

  return (
    <div className="puzzle-container" ref={containerRef}>
      <div className="puzzle-progress" aria-live="polite">
        <span className="progress-count">{solvedCount} / 4 solved</span>
        <div className="progress-dots" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`progress-dot${tileLocked[i] ? " done" : ""}`} />
          ))}
        </div>
      </div>

      <div className="grid grid-2x2">
        {initials.map((letter, i) => {
          const isSelected = selectedCells.includes(i);
          const isLocked = tileLocked[i];
          const status = tileStatus[i];

          return (
            <div
              key={i}
              role="button"
              tabIndex={isLocked ? -1 : 0}
              aria-pressed={isSelected}
              aria-disabled={isLocked}
              aria-label={`${labels[i]} starting with ${letter}${isLocked ? " (solved)" : ""}`}
              className={`cell ${isSelected ? "active" : ""} ${status || ""} ${isLocked ? "locked" : ""}`}
              onClick={() => handleCellClick(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleCellClick(i);
                }
              }}
            >
              {isLocked && (
                <span className="cell-check" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
              <div className="cell-inner">
                <span className="initial">{letter}</span>
              </div>
              <span className="cell-label">{labels[i]}</span>
            </div>
          );
        })}
      </div>

      <form className="answer-wrapper" onSubmit={handleSubmit} aria-label="Submit answer">
        <label htmlFor="answer-input" className="visually-hidden">
          {activeLabel ? `Guess ${activeLabel}` : "Select a tile to enable typing"}
        </label>
        <div className="answer-field">
          {toast ? <div className="puzzle-toast" role="status">{toast}</div> : null}
          <input
            id="answer-input"
            ref={inputRef}
            className="answer-input"
            type="text"
            placeholder={
              activeLabel
                ? `Guess ${activeLabel} (starts with ${initials[selectedCells[0]]})...`
                : "Tap any tile above to guess"
            }
            value={answerText}
            onChange={(e) => setAnswerText(e.target.value)}
            disabled={selectedCells.length === 0}
            aria-disabled={selectedCells.length === 0}
          />
          <button
            type="submit"
            className="answer-submit"
            disabled={selectedCells.length === 0 || answerText.trim().length === 0}
            aria-label="Submit guess"
          >
            Guess
          </button>
        </div>
      </form>
    </div>
  );
};

export default PuzzleGrid;
