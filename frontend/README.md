# FindMovie Frontend

React single-page application for FindMovie, built with Create React App and `socket.io-client`.

## Routes

- `/` — Landing page (`src/pages/homepage/homepage.jsx`) with game overview and mode selection.
- `/single` — Single Player mode (`src/pages/singleplayer.jsx`) fetching random movies from `/api/movies/random` with difficulty filtering (`all`, `easy`, `medium`, `difficult`).
- `/multi` — Multiplayer mode (`src/pages/multiplayer/multiplayer.jsx`) with 6-digit room creation/joining, live player list, room chat, WebRTC voice chat (`src/components/voicechat.jsx`), and synchronized `PuzzleGrid` rounds.

## Environment Variables

- `REACT_APP_SOCKET_URL` — Backend base URL for REST and Socket.IO calls (defaults to `http://<window.location.hostname>:4000` in multiplayer and `http://localhost:4000` in singleplayer/puzzle grid).

## Scripts

In `frontend/`:

- `npm start` — Starts the dev server on `http://localhost:3001` (`PORT=3001`).
- `npm run build` — Builds the optimized production bundle into `frontend/build/`.
- `npm test` — Runs the test runner.

## HTTPS for LAN Voice Chat

Browsers require a secure context (`https://` or `localhost`) for `navigator.mediaDevices.getUserMedia`. For testing voice chat across devices on a local network on Windows, see `setup-https-windows.ps1`.
