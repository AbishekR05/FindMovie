import React, { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import PuzzleGrid from "../../components/puzzlegrid/puzzlegrid";
import VoiceChat from "../../components/voicechat";
import "./multiplayer.css";

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}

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

export default function Multiplayer() {
  const [roomId, setRoomId] = useState("");
  const [userName, setUserName] = useState("");
  const [joined, setJoined] = useState(false);
  const [mode, setMode] = useState("create"); // 'create' | 'join'

  const [difficulty, setDifficulty] = useState("all");
  const [movie, setMovie] = useState(null);
  const [loadingMovie, setLoadingMovie] = useState(false);
  const [movieError, setMovieError] = useState(null);
  const [peekAnswer, setPeekAnswer] = useState(false);

  const [socketStatus, setSocketStatus] = useState("idle");
  const [users, setUsers] = useState([]);
  const [roomHost, setRoomHost] = useState(null);
  const [copied, setCopied] = useState(false);

  const socketRef = useRef(null);
  const chatEndRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const socketUrl = process.env.REACT_APP_SOCKET_URL || `http://${window.location.hostname || "localhost"}:4000`;
    setSocketStatus("connecting");
    socketRef.current = io(socketUrl);

    try {
      fetch(`${socketUrl.replace(/\/$/, "")}/health`)
        .then((res) => {
          if (res.ok) setSocketStatus((s) => (s === "connecting" ? "connected" : s));
        })
        .catch(() => {});
    } catch (e) {}

    const handleNewMessage = (data) => {
      setMessages((prev) => [...prev, data]);
    };

    const handleRoomUpdate = (room) => {
      if (room && room.messages) setMessages(room.messages);
      if (room && room.users) setUsers(room.users);
      if (room && room.currentMovie) {
        setMovie(room.currentMovie.movie || room.currentMovie);
        setPeekAnswer(false);
      }
      if (room && room.host) setRoomHost(room.host);
    };

    const handlePuzzleUpdate = (chosen) => {
      if (chosen && chosen.movie) {
        setMovie(chosen.movie);
        setPeekAnswer(false);
      }
    };

    socketRef.current.on("newMessage", handleNewMessage);
    socketRef.current.on("roomUpdate", handleRoomUpdate);
    socketRef.current.on("puzzleUpdate", handlePuzzleUpdate);

    socketRef.current.on("connect", () => setSocketStatus("connected"));
    socketRef.current.on("connect_error", () => setSocketStatus("error"));
    socketRef.current.on("disconnect", () => setSocketStatus("disconnected"));

    return () => {
      if (socketRef.current) {
        socketRef.current.off("newMessage", handleNewMessage);
        socketRef.current.off("roomUpdate", handleRoomUpdate);
        socketRef.current.off("puzzleUpdate", handlePuzzleUpdate);
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    let mounted = true;
    const base = process.env.REACT_APP_SOCKET_URL || `http://${window.location.hostname || "localhost"}:4000`;
    const fetchMovie = async () => {
      if (joined) return;
      setLoadingMovie(true);
      setMovieError(null);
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
        else setMovieError("no_movie_returned");
      } catch (err) {
        console.error("fetch movie failed", err);
        if (mounted) setMovieError(err && err.message ? err.message : String(err));
      } finally {
        if (mounted) setLoadingMovie(false);
      }
    };

    fetchMovie();
    return () => { mounted = false; };
  }, [difficulty, joined]);

  function makeRoomId() {
    return Math.floor(Math.random() * 1000000).toString().padStart(6, "0");
  }

  const handleCreate = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!userName.trim() || !socketRef.current) return;
    const newId = makeRoomId();
    setRoomId(newId);
    socketRef.current.emit("createRoom", { roomId: newId, username: userName }, () => {});
    socketRef.current.emit("joinRoom", { roomId: newId, username: userName });
    setJoined(true);
    setUsers((prev) => (!prev ? [userName] : prev.includes(userName) ? prev : [...prev, userName]));
    setRoomHost(userName);
  };

  const handleJoin = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!roomId.trim() || !userName.trim() || !socketRef.current) return;
    socketRef.current.emit("joinRoom", { roomId, username: userName }, () => {});
    setJoined(true);
    setUsers((prev) => (!prev ? [userName] : prev.includes(userName) ? prev : [...prev, userName]));
  };

  const sendMessage = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!message.trim() || !socketRef.current) return;
    socketRef.current.emit("chatMessage", { roomId, username: userName, message }, () => {});
    setMessage("");
  };

  const copyRoomCode = () => {
    if (!roomId) return;
    try {
      navigator.clipboard?.writeText(roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (e) {}
  };

  const handleNextPuzzle = () => {
    if (socketRef.current && socketRef.current.connected) {
      if (roomHost && roomHost !== userName) {
        setMovieError("Only the host can change the puzzle.");
        return;
      }
      setLoadingMovie(true);
      setMovieError(null);
      setPeekAnswer(false);
      socketRef.current.emit(
        "nextPuzzle",
        { roomId, difficulty: difficulty === "all" ? undefined : difficulty },
        (ack) => {
          setLoadingMovie(false);
          if (ack && ack.error) {
            setMovieError(ack.error === "not_host" ? "Only the host can change the puzzle." : ack.error);
          }
        }
      );
    } else {
      const base = process.env.REACT_APP_SOCKET_URL || `http://${window.location.hostname || "localhost"}:4000`;
      setLoadingMovie(true);
      setMovieError(null);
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
          else setMovieError("no_movie_returned");
        })
        .catch((err) => setMovieError(err && err.message ? err.message : String(err)))
        .finally(() => setLoadingMovie(false));
    }
  };

  const isNonHost = joined && roomHost && roomHost !== userName;

  return (
    <main className="multi-page">
      {!joined ? (
        <section className="lobby-wrapper">
          <div className="lobby-card">
            <div className="lobby-header">
              <span className={`conn-pill status-${socketStatus}`}>
                <span className="conn-dot" />
                {socketStatus === "connected" ? "Server Online" : socketStatus === "connecting" ? "Connecting…" : "Offline"}
              </span>
              <h1 className="lobby-title">Multiplayer Room</h1>
              <p className="lobby-sub">Start a room and share the 6-digit code, or join a friend&apos;s game.</p>
            </div>

            <div className="lobby-tabs" role="tablist" aria-label="Room mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "create"}
                className={`lobby-tab${mode === "create" ? " active" : ""}`}
                onClick={() => setMode("create")}
              >
                Create Room
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "join"}
                className={`lobby-tab${mode === "join" ? " active" : ""}`}
                onClick={() => setMode("join")}
              >
                Join Room
              </button>
            </div>

            {mode === "create" ? (
              <form className="lobby-form" onSubmit={handleCreate}>
                <label className="field-label" htmlFor="create-name">Your Name</label>
                <input
                  id="create-name"
                  className="field-input"
                  placeholder="e.g. Alex"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  maxLength={24}
                />
                <button type="submit" className="btn-primary lobby-submit" disabled={!userName.trim()}>
                  Create &amp; Enter Room
                </button>
              </form>
            ) : (
              <form className="lobby-form" onSubmit={handleJoin}>
                <label className="field-label" htmlFor="join-code">Room Code</label>
                <input
                  id="join-code"
                  className="field-input code-input"
                  placeholder="6-digit code"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  maxLength={12}
                />
                <label className="field-label" htmlFor="join-name">Your Name</label>
                <input
                  id="join-name"
                  className="field-input"
                  placeholder="e.g. Sam"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  maxLength={24}
                />
                <button type="submit" className="btn-primary lobby-submit" disabled={!roomId.trim() || !userName.trim()}>
                  Join Room
                </button>
              </form>
            )}
          </div>
        </section>
      ) : (
        <div className="room-shell">
          <div className="room-topbar">
            <div className="room-identity">
              <span className="room-label">Room</span>
              <code className="room-code">{roomId}</code>
              <button type="button" className="btn-ghost copy-btn" onClick={copyRoomCode}>
                <CopyIcon />
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <span className={`conn-pill status-${socketStatus}`}>
                <span className="conn-dot" />
                {socketStatus === "connected" ? "Live" : socketStatus}
              </span>
            </div>

            <div className="filter-bar">
              <label htmlFor="mp-difficulty" className="visually-hidden">Difficulty</label>
              <select
                id="mp-difficulty"
                className="filter-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="all">All Levels</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="difficult">Difficult</option>
              </select>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: "8px 14px", fontSize: 14 }}
                onClick={handleNextPuzzle}
                disabled={isNonHost}
                title={isNonHost ? "Only the host can change the puzzle" : "Load next puzzle"}
              >
                <RefreshIcon />
                <span>New Movie</span>
              </button>
            </div>
          </div>

          <div className="game-layout">
            <aside className="sidebar-panel left-rail">
              <div className="players-card">
                <div className="card-header-row">
                  <span className="card-title">Players</span>
                  <span className="count-badge">{users ? users.length : 0}</span>
                </div>
                <div className="players-list">
                  {users && users.length > 0 ? (
                    users.map((u) => (
                      <div key={u} className={`player${u === userName ? " me" : ""}`}>
                        <div className="avatar">{(u || "?").split(" ")[0].slice(0, 2).toUpperCase()}</div>
                        <div className="player-meta">
                          <div className="player-name">
                            {u}
                            {u === userName && <span className="role-tag">You</span>}
                            {u === roomHost && <span className="role-tag host">Host</span>}
                          </div>
                          <div className="mic-status">Online</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="no-players">Waiting for players…</div>
                  )}
                </div>
              </div>

              <VoiceChat roomId={roomId} userName={userName} socket={socketRef.current} />

              <div className="chat-container">
                <div className="chat-header">Room Chat</div>
                <div className="chat-messages">
                  {messages.length === 0 ? (
                    <div className="chat-empty">No messages yet. Say hello!</div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id || m.timestamp || Math.random()}
                        className={m.username === userName ? "message self" : "message other"}
                      >
                        <div className="msg-meta-line">
                          <span className="msg-author">{m.username}</span>
                          <span className="time">
                            {m.timestamp
                              ? new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
                              : m.time}
                          </span>
                        </div>
                        <div className="msg-body">{m.message}</div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form className="chat-input" onSubmit={sendMessage}>
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type a message..."
                    aria-label="Chat message"
                  />
                  <button type="submit" className="chat-send-btn" disabled={!message.trim()} aria-label="Send message">
                    <SendIcon />
                  </button>
                </form>
              </div>
            </aside>

            <section className="puzzle-panel">
              <div className="puzzle-wrapper">
                {loadingMovie ? (
                  <div className="loading-state">Loading puzzle…</div>
                ) : (
                  <>
                    {movieError && <div className="error-banner">{String(movieError)}</div>}
                    {movie && (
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
                    )}
                    <PuzzleGrid
                      movie={movie}
                      onAllFound={() => {
                        if (!socketRef.current) return;
                        try {
                          const diff = difficulty === "all" ? undefined : difficulty;
                          socketRef.current.emit("nextPuzzle", { roomId, difficulty: diff }, (ack) => {
                            if (ack && ack.error) {
                              setMovieError(ack.error === "not_host" ? "Only the host can change the puzzle." : ack.error);
                            }
                          });
                        } catch (e) {
                          console.warn("onAllFound emit failed", e);
                        }
                      }}
                    />
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
