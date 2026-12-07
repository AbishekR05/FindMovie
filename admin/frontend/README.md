# FindMovie Admin Frontend

Lightweight static dashboard (`index.html`, `admin.js`, `styles.css`) for inspecting MongoDB rooms and chat messages served by `admin/backend/server.js`.

## Usage

1. Start the admin backend (`cd admin/backend && npm start`, listening on `http://localhost:5000` by default).
2. Open `admin/frontend/index.html` in your browser (or serve the `admin/frontend` directory over HTTP).
3. Enter the **API URL** (defaults to `window.ADMIN_API_URL` or `http://localhost:5000`) and your **Admin Token** (`ADMIN_TOKEN`), then click **Load Rooms** (or press `Enter`).
4. Click any room in the list to inspect its stored chat messages.
