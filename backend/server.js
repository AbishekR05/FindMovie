// load local .env for development (optional)
try { require('dotenv').config(); } catch (e) { /* ignore if dotenv not installed */ }
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const db = require("./db");
const nameIndex = require("./nameIndex");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const MAX_ROOM_MESSAGES = 200;
const MAX_IN_MEMORY_ROOMS = 500;

const allowedOriginsRaw = process.env.ALLOWED_ORIGINS;
const corsOrigin = allowedOriginsRaw
  ? allowedOriginsRaw.split(",").map((s) => s.trim()).filter(Boolean)
  : "*";

const app = express();
app.use(cors({ origin: corsOrigin }));

// Expose DB status as part of health so it's easy to verify Atlas connectivity
app.get("/health", (req, res) => {
  const dbAvailable = !!(db && typeof db.enabled === 'function' && db.enabled());
  res.json({ status: "ok", time: new Date().toISOString(), dbConnected: dbAvailable });
});

// Load the movie dataset (Final_with_difficulty.json) once at startup if present
let MOVIES = null;
try {
  const datasetPath = path.resolve(__dirname, "..", "Final_with_difficulty.json");
  if (fs.existsSync(datasetPath)) {
    const raw = fs.readFileSync(datasetPath, "utf8");
    MOVIES = JSON.parse(raw);
    console.log(`Loaded ${Array.isArray(MOVIES) ? MOVIES.length : 0} movies from Final_with_difficulty.json`);
    try {
      nameIndex.init(MOVIES);
      console.log('Built name index for fast first-name lookups');
    } catch (e) {
      console.warn('Failed to build name index', e && e.message ? e.message : e);
    }
  } else {
    console.warn("Final_with_difficulty.json not found at", datasetPath);
  }
} catch (err) {
  console.error("Failed to load movie dataset:", err && err.message ? err.message : err);
  MOVIES = null;
}

// helper to pick a random movie (optionally by difficulty) with its true MOVIES index
function chooseRandomMovie(difficulty) {
  if (!Array.isArray(MOVIES) || MOVIES.length === 0) return null;
  let pool = MOVIES.map((movie, index) => ({ movie, index }));
  if (difficulty) {
    const target = String(difficulty).toLowerCase();
    pool = pool.filter((entry) => String(entry.movie && entry.movie.difficulty || "").toLowerCase() === target);
  }
  if (!pool || pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

// API to fetch movies from the dataset loaded above
app.get("/api/movies/random", (req, res) => {
  if (!Array.isArray(MOVIES) || MOVIES.length === 0) {
    return res.status(500).json({ error: "movies_not_available" });
  }
  const difficulty = typeof req.query.difficulty === "string" ? req.query.difficulty : undefined;
  const chosen = chooseRandomMovie(difficulty);
  if (!chosen) return res.status(404).json({ error: "no_movies_for_filter" });
  res.json(chosen);
});

app.get("/api/movies/:index", (req, res) => {
  const idx = Number(req.params.index);
  if (!Array.isArray(MOVIES) || MOVIES.length === 0) return res.status(500).json({ error: "movies_not_available" });
  if (!Number.isInteger(idx) || idx < 0 || idx >= MOVIES.length) return res.status(400).json({ error: "invalid_index" });
  res.json({ movie: MOVIES[idx], index: idx });
});

// Return how many movies have a given first-name for a specified field (maleLead/femaleLead)
app.get('/api/first-name-count', (req, res) => {
  if (!Array.isArray(MOVIES) || MOVIES.length === 0) return res.status(500).json({ error: 'movies_not_available' });
  const field = typeof req.query.field === 'string' ? req.query.field : '';
  const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
  if (!field || !name) return res.status(400).json({ error: 'missing_field_or_name' });
  if (name.length > 64) return res.status(400).json({ error: 'name_too_long' });
  if (!['maleLead', 'femaleLead'].includes(field)) return res.status(400).json({ error: 'invalid_field' });
  try {
    const count = nameIndex.getFirstNameCount(field, name);
    return res.json({ count });
  } catch (err) {
    console.error('first-name-count error', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"] },
  maxHttpBufferSize: 1e5, // 100 KB cap per socket payload
});
console.log("Using HTTP server for Socket.IO (local dev)");

const rooms = {};
const socketToRoom = {};
const socketToUsername = {};
// simple map to prevent concurrent nextPuzzle picks per room
const roomNextInProgress = {};

// Initialize DB module if URI provided
if (process.env.MONGODB_URI) {
  db.init(process.env.MONGODB_URI, process.env.MONGODB_DBNAME).catch((err) => {
    console.error('db.init failed', err && err.message ? err.message : err);
  });
}

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function cleanRoomId(val) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(trimmed)) return null;
  return trimmed;
}

function cleanUsername(val) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (trimmed.length === 0 || trimmed.length > 32) return null;
  return trimmed;
}

function cleanMessage(val) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  if (trimmed.length === 0 || trimmed.length > 500) return null;
  return trimmed;
}

function createRateLimiter(maxEvents, windowMs) {
  const hits = [];
  return () => {
    const now = Date.now();
    while (hits.length > 0 && now - hits[0] > windowMs) {
      hits.shift();
    }
    if (hits.length >= maxEvents) return false;
    hits.push(now);
    return true;
  };
}

async function leaveCurrentRoom(socket) {
  const prevRoomId = socketToRoom[socket.id];
  const prevUsername = socketToUsername[socket.id];
  if (!prevRoomId) return;

  try {
    if (db.enabled()) {
      const roomDoc = await db.removeUserFromRoom(prevRoomId, prevUsername);
      socket.leave(prevRoomId);
      if (roomDoc) io.to(prevRoomId).emit("roomUpdate", roomDoc);
    } else if (rooms[prevRoomId]) {
      rooms[prevRoomId].users = rooms[prevRoomId].users.filter((u) => u !== prevUsername);
      if (rooms[prevRoomId].host === prevUsername) {
        rooms[prevRoomId].host = rooms[prevRoomId].users[0] || null;
      }
      socket.leave(prevRoomId);
      io.to(prevRoomId).emit("roomUpdate", rooms[prevRoomId]);
      if (rooms[prevRoomId].users.length === 0) {
        delete rooms[prevRoomId];
        console.log(`Room ${prevRoomId} deleted (empty)`);
      }
    }
  } catch (err) {
    console.error('leaveCurrentRoom error', err);
  } finally {
    delete socketToRoom[socket.id];
    delete socketToUsername[socket.id];
  }
}

io.on("connection", (socket) => {
  const origin = socket.handshake && socket.handshake.headers && socket.handshake.headers.origin;
  console.log("🟢 New user connected:", socket.id, "origin:", origin || "(no origin)");

  const allowChat = createRateLimiter(20, 10_000);
  const allowNextPuzzle = createRateLimiter(10, 10_000);
  const allowRoomAction = createRateLimiter(10, 10_000);

  socket.on("createRoom", async (payload = {}, ack) => {
    try {
      if (!allowRoomAction()) {
        if (typeof ack === "function") ack({ error: "rate_limited" });
        return;
      }
      const roomId = cleanRoomId(payload.roomId);
      const username = cleanUsername(payload.username);
      if (!roomId || !username) {
        socket.emit("error", "invalid_room_or_username");
        if (typeof ack === "function") ack({ error: "invalid_room_or_username" });
        return;
      }

      if (socketToRoom[socket.id] && socketToRoom[socket.id] !== roomId) {
        await leaveCurrentRoom(socket);
      }

      if (db.enabled()) {
        const initialMovie = chooseRandomMovie();
        const roomDoc = await db.createOrGetRoom(roomId, username, initialMovie);
        socket.join(roomId);
        socketToRoom[socket.id] = roomId;
        socketToUsername[socket.id] = username;
        io.to(roomId).emit("roomUpdate", roomDoc);
        if (typeof ack === "function") ack({ ok: true, room: roomDoc });
        console.log(`${username} created/joined room ${roomId} (persisted)`);
        return;
      }

      // fallback: in-memory
      if (!rooms[roomId]) {
        if (Object.keys(rooms).length >= MAX_IN_MEMORY_ROOMS) {
          socket.emit("error", "server_room_limit_reached");
          if (typeof ack === "function") ack({ error: "server_room_limit_reached" });
          return;
        }
        rooms[roomId] = { users: [], messages: [], createdAt: new Date().toISOString() };
        const chosen = chooseRandomMovie();
        if (chosen) rooms[roomId].currentMovie = chosen;
        rooms[roomId].host = username;
        console.log(`Room ${roomId} created by ${username}`);
      }
      if (!rooms[roomId].users.includes(username)) rooms[roomId].users.push(username);
      socket.join(roomId);
      socketToRoom[socket.id] = roomId;
      socketToUsername[socket.id] = username;
      io.to(roomId).emit("roomUpdate", rooms[roomId]);
      if (typeof ack === "function") ack({ ok: true, room: rooms[roomId] });
      console.log(`${username} joined room ${roomId}`);
    } catch (err) {
      console.error('createRoom error', err);
      socket.emit('error', 'create_room_failed');
      if (typeof ack === "function") ack({ error: 'create_room_failed' });
    }
  });

  socket.on("joinRoom", async (payload = {}, ack) => {
    try {
      if (!allowRoomAction()) {
        if (typeof ack === "function") ack({ error: "rate_limited" });
        return;
      }
      const roomId = cleanRoomId(payload.roomId);
      const username = cleanUsername(payload.username);
      if (!roomId || !username) {
        socket.emit("error", "invalid_room_or_username");
        if (typeof ack === "function") ack({ error: "invalid_room_or_username" });
        return;
      }

      if (socketToRoom[socket.id] && socketToRoom[socket.id] !== roomId) {
        await leaveCurrentRoom(socket);
      }

      if (db.enabled()) {
        const roomDoc = await db.getRoom(roomId);
        if (!roomDoc) {
          socket.emit("error", "Room not found");
          if (typeof ack === "function") ack({ error: "room_not_found" });
          return;
        }
        const updated = await db.addUserToRoom(roomId, username);
        socket.join(roomId);
        socketToRoom[socket.id] = roomId;
        socketToUsername[socket.id] = username;
        io.to(roomId).emit("roomUpdate", updated);
        if (typeof ack === "function") ack({ ok: true, room: updated });
        console.log(`${username} joined room ${roomId} (persisted)`);
        return;
      }

      if (rooms[roomId]) {
        if (!rooms[roomId].users.includes(username)) rooms[roomId].users.push(username);
        socket.join(roomId);
        socketToRoom[socket.id] = roomId;
        socketToUsername[socket.id] = username;
        io.to(roomId).emit("roomUpdate", rooms[roomId]);
        if (typeof ack === "function") ack({ ok: true, room: rooms[roomId] });
        console.log(`${username} joined room ${roomId}`);
      } else {
        socket.emit("error", "Room not found");
        if (typeof ack === "function") ack({ error: "room_not_found" });
      }
    } catch (err) {
      console.error('joinRoom error', err);
      socket.emit('error', 'join_room_failed');
      if (typeof ack === "function") ack({ error: 'join_room_failed' });
    }
  });

  // Request server to pick a new puzzle for the room and broadcast it (host-only)
  socket.on("nextPuzzle", async (payload = {}, ack) => {
    const roomId = cleanRoomId(payload.roomId);
    if (!roomId) {
      if (typeof ack === 'function') ack({ error: 'invalid_room_id' });
      return;
    }

    try {
      if (!allowNextPuzzle()) {
        if (typeof ack === 'function') ack({ error: 'rate_limited' });
        return;
      }

      // Verify socket is actually a member of this room
      if (socketToRoom[socket.id] !== roomId) {
        if (typeof ack === 'function') ack({ error: 'not_in_room' });
        return;
      }

      const senderUsername = socketToUsername[socket.id];

      if (roomNextInProgress[roomId]) {
        if (typeof ack === 'function') ack({ error: 'busy' });
        return;
      }
      roomNextInProgress[roomId] = true;

      try {
        // Enforce host-only check
        if (db.enabled()) {
          const roomDoc = await db.getRoom(roomId);
          if (!roomDoc) {
            if (typeof ack === 'function') ack({ error: 'room_not_found' });
            return;
          }
          if (roomDoc.host && roomDoc.host !== senderUsername) {
            if (typeof ack === 'function') ack({ error: 'not_host' });
            return;
          }
        } else if (rooms[roomId]) {
          if (rooms[roomId].host && rooms[roomId].host !== senderUsername) {
            if (typeof ack === 'function') ack({ error: 'not_host' });
            return;
          }
        } else {
          if (typeof ack === 'function') ack({ error: 'room_not_found' });
          return;
        }

        const difficulty = typeof payload.difficulty === "string" ? payload.difficulty : undefined;
        const chosen = chooseRandomMovie(difficulty);
        if (!chosen) {
          if (typeof ack === 'function') ack({ error: 'no_movies_available' });
          return;
        }

        if (rooms[roomId]) {
          rooms[roomId].currentMovie = chosen;
          io.to(roomId).emit('roomUpdate', rooms[roomId]);
          if (typeof ack === 'function') ack({ ok: true, movie: chosen });
          return;
        }

        if (db.enabled()) {
          const updated = await db.setCurrentMovie(roomId, chosen);
          io.to(roomId).emit('roomUpdate', updated);
          if (typeof ack === 'function') ack({ ok: true, movie: chosen });
          return;
        }
      } finally {
        roomNextInProgress[roomId] = false;
      }
    } catch (err) {
      console.error('nextPuzzle error', err);
      if (typeof ack === 'function') ack({ error: 'server_error' });
    }
  });

  // Accept optional acknowledgement callback as third param
  socket.on("chatMessage", async (payload = {}, ack) => {
    try {
      if (!allowChat()) {
        if (typeof ack === "function") ack({ error: "rate_limited" });
        return;
      }

      const roomId = cleanRoomId(payload.roomId);
      const message = cleanMessage(payload.message);
      if (!roomId || !message) {
        if (typeof ack === "function") ack({ error: "invalid_message" });
        return;
      }

      // Verify room membership and derive sender from server-side socket mapping
      if (socketToRoom[socket.id] !== roomId) {
        if (typeof ack === "function") ack({ error: "not_in_room" });
        return;
      }

      const username = socketToUsername[socket.id];
      if (!username) {
        if (typeof ack === "function") ack({ error: "unauthorized" });
        return;
      }

      const saved = {
        id: makeId(),
        username,
        message,
        timestamp: new Date().toISOString(),
      };

      if (db.enabled()) {
        await db.addMessageToRoom(roomId, saved);
        io.to(roomId).emit("newMessage", saved);
        if (typeof ack === "function") ack(saved);
        return;
      }

      if (rooms[roomId]) {
        rooms[roomId].messages.push(saved);
        if (rooms[roomId].messages.length > MAX_ROOM_MESSAGES) {
          rooms[roomId].messages = rooms[roomId].messages.slice(-MAX_ROOM_MESSAGES);
        }
        io.to(roomId).emit("newMessage", saved);
        if (typeof ack === "function") ack(saved);
      } else if (typeof ack === "function") {
        ack({ error: "room_not_found" });
      }
    } catch (err) {
      console.error('chatMessage error', err);
      if (typeof ack === 'function') ack({ error: 'server_error' });
    }
  });

  socket.on("disconnect", async () => {
    console.log("🔴 User disconnected:", socket.id);
    await leaveCurrentRoom(socket);
  });

  // WebRTC signaling helpers (restricted to sockets already in the room)
  socket.on("join-room", (roomIdRaw, userNameRaw) => {
    const roomId = cleanRoomId(roomIdRaw);
    if (!roomId || socketToRoom[socket.id] !== roomId) return;
    socket.join(roomId);
    const label = cleanUsername(userNameRaw) || socketToUsername[socket.id] || socket.id;
    console.log(`${label} joined voice in ${roomId}`);
    socket.to(roomId).emit("user-joined", socket.id);
  });

  socket.on("leave-room", (roomIdRaw) => {
    const roomId = cleanRoomId(roomIdRaw);
    if (!roomId || !socket.rooms.has(roomId)) return;
    socket.to(roomId).emit("user-left", socket.id);
  });

  socket.on("offer", (data) => {
    const roomId = data && cleanRoomId(data.roomId);
    if (roomId && socket.rooms.has(roomId)) {
      socket.to(roomId).emit("offer", data);
    }
  });

  socket.on("answer", (data) => {
    const roomId = data && cleanRoomId(data.roomId);
    if (roomId && socket.rooms.has(roomId)) {
      socket.to(roomId).emit("answer", data);
    }
  });

  socket.on("ice-candidate", (data) => {
    const roomId = data && cleanRoomId(data.roomId);
    if (roomId && socket.rooms.has(roomId)) {
      socket.to(roomId).emit("ice-candidate", data.candidate || data);
    }
  });
});

// bind to 0.0.0.0 so the server is reachable from other devices on the LAN
server.on("error", (err) => {
  console.error("Server error during startup:", err && err.code ? `${err.code} - ${err.message}` : err);
  process.exit(1);
});

server.listen(4000, "0.0.0.0", () => {
  const protocol = "http"; // local dev uses HTTP
  console.log(`🚀 Server running on ${protocol}://0.0.0.0:4000 (listening on all interfaces)`);
});
