# Apir Apir TCG

## Multiplayer and Render

The app is served by one Node web service. It hosts the Vite-built frontend, `/api/health`, and the `/ws` WebSocket endpoint used by the lobby and live match. The browser connects to the same origin and uses `wss` when the site is served over HTTPS.

### Deploy

1. Push this repository to GitHub and create a Render Blueprint from the repository. Render reads [`render.yaml`](render.yaml).
2. When Render prompts for `MULTIPLAYER_FIREBASE_API_KEY`, enter the Web API key from Firebase Project settings. The multiplayer server uses Firebase Identity Toolkit to verify signed-in, verified accounts; clients cannot choose an arbitrary player UID.
3. In Firebase Authentication, add the Render `onrender.com` hostname (and any custom domain) to the authorized domains. Configure Google sign-in for the same Firebase project.
4. Deploy, then open `/api/health` on the Render URL. It should return `{ "ok": true, "rooms": 0 }`.

The Blueprint uses Render's free plan. The multiplayer client sends WebSocket pings, which keep a connected free service active; an idle service can still spin down after players disconnect, and Render can restart free services. A spin-down or restart loses in-memory rooms and ends active matches. Use a paid always-on instance for reliable matchmaking. Keep a single instance: room state currently lives in process memory and is not shared between replicas.

The host currently simulates the battle and streams state frames to the guest. This keeps both players on the same battle state without requiring a second game simulation service; the room coordinator still runs in the same Render process.

