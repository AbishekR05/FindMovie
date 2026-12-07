# FindMovie Admin

Self-contained admin service and dashboard, separate from the main `backend/` and `frontend/` apps, for inspecting rooms and chat messages persisted in MongoDB.

## Structure

- `admin/backend/` — Express + MongoDB server (`server.js`, default port `5000`) exposing read-only admin endpoints.
- `admin/frontend/` — Static HTML/CSS/JS dashboard (`index.html`, `admin.js`, `styles.css`) for viewing rooms and their chat history.

## Environment Variables (`admin/backend/.env`)

- `MONGODB_URI` — MongoDB connection string (required for room/message endpoints).
- `MONGODB_DBNAME` — Database name (defaults to `findmovie`).
- `ADMIN_TOKEN` — Shared secret required to access protected `/api/admin/*` routes. Do not commit this token to source control.
- `ADMIN_PORT` — Port for the admin server (defaults to `5000`).

## Running the Admin Backend

```bash
cd admin/backend
npm install
npm start
```

## Endpoints

- `GET /api/admin/health` — Public health check returning configuration and MongoDB connection status.
- `GET /api/admin/rooms` — Lists all persisted rooms (`roomId`, `users`, `createdAt`, `messagesCount`, `host`).
- `GET /api/admin/rooms/:roomId/messages` — Returns the `messages` array for a specific room.

Authentication for `/api/admin/rooms*` accepts `ADMIN_TOKEN` via:
- `Authorization: Bearer <token>` header
- `x-admin-token` header
- `?adminToken=<token>` query parameter
