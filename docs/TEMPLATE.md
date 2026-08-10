# Template Marketplace Guide — Excalidraw (Self-hosted, with Collaboration)

> Copy-paste the text below into the **README / Guide** field when publishing the template
> (Project → Settings → Generate Template from Project → Publish). Adjust the screenshot
> placeholders and links before going live.

---

## Name suggestion

**Excalidraw — Self-hosted whiteboard with live collaboration**

## Short description (tagline)

Virtual whiteboard for hand-drawn-style diagrams. Fully self-hosted frontend + your own
real-time collaboration server (end-to-end encrypted). Deploy in one click.

## Category

Other (or Developer Tools)

## Full guide

### What is this?

[Excalidraw](https://excalidraw.com/) is the open-source virtual whiteboard for sketching
diagrams, architecture docs, and brainstorming with a hand-drawn feel (100k+ GitHub stars,
MIT license). No account required — just open the URL and draw.

This template deploys **two services**:

| Service | What it does |
| --- | --- |
| `excalidraw` | The Excalidraw web app (static SPA served by nginx). |
| `excalidraw-room` | Your own real-time collaboration relay (Socket.IO). Stateless, end-to-end encrypted. |

Everything is wired automatically using Railway reference variables. No databases, no
volumes, no secrets to manage.

### What's included

- Excalidraw frontend (official Docker image, pinned by digest — never `:latest`).
- A private collaboration server so live sessions do **not** route through
  `oss-collab.excalidraw.com`.
- End-to-end encrypted rooms: the session key lives in the URL `#hash` and never reaches
  the server.
- Healthchecks configured on both services.
- Auto TLS on Railway-provided domains.

### What's NOT included

- Server-side drawing persistence. Drawings are stored in the browser (localStorage /
  IndexedDB) or exported as `.excalidraw`, PNG or SVG. The room server is intentionally
  stateless.
- `excalidraw-backend` (server-side room history / file storage) — it would require Redis +
  S3, breaking the "zero config" and hobby-budget goals.

### Deploying

1. Click **Deploy**. Railway provisions the two services and generates public domains.
2. Wait for both deployments to finish (first deploy takes a couple of minutes).
3. Open the public URL of the **`excalidraw`** service.

No environment variables need to be set by the end user — all wiring is done with
reference variables.

### Post-deploy steps

1. Open the Excalidraw URL in two different browsers (or a normal + an incognito window so
   they don't share localStorage).
2. In one window: menu (hamburger) → **Live collaboration** → **Start live session**.
3. Copy the share link and open it in the second window.
4. Draw in one window — it should appear live in the other (live cursors, names, laser
   pointer with `K`).

> If live collaboration doesn't connect on the very first deploy, the public domain
> reference may have resolved empty. Click **Redeploy** on the `excalidraw` service — that's
> it.

### Estimated cost

| Resource | Estimate |
| --- | --- |
| `excalidraw` (nginx static SPA) | ~$1–2 / month |
| `excalidraw-room` (Socket.IO) | ~$2–3 / month |
| **Total** | **~$4–5 / month** |

Fits comfortably inside the **Hobby plan** ($5/month subscription includes $5 of usage
credits). Also covered by the 30-day Trial grant. The Free plan ($1/month credit) does not
cover two services.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Live collaboration" never connects | Redeploy `excalidraw`, then hard-refresh (Ctrl+Shift+R). DevTools → Network → filter `WS`: you should see a socket to **your** room domain, not `oss-collab.excalidraw.com` |
| `Uncaught TypeError ... 'generateKey'` | You're serving over HTTP. Use the HTTPS `https://...up.railway.app` URL (TLS is automatic) |
| Healthcheck failing | Frontend must listen on port 80 (`PORT=80`). The room listens on the auto-injected `PORT` |
| `${{excalidraw-room.RAILWAY_PUBLIC_DOMAIN}}` not resolving | The service must be named exactly `excalidraw-room` |
| Rooms reset after a redeploy | Expected: the relay is stateless. Clients reconnect automatically; drawings live in the browser |

### Updating the template version

Excalidraw publishes no semver tags (only `latest` and digests), so images are pinned by
digest. To update: inspect the latest digest of
`excalidraw/excalidraw` and `excalidraw/excalidraw-room` on Docker Hub, replace it in the
service image settings, and redeploy.

### Screenshots

- [ ] Add screenshot of the Excalidraw canvas in the `excalidraw` service.
- [ ] Add screenshot of two windows collaborating live.
- [ ] Add screenshot of DevTools showing the `WS` connection to the room domain.

### License

- Excalidraw: MIT — https://github.com/excalidraw/excalidraw
- excalidraw-room: MIT — https://github.com/excalidraw/excalidraw-room
- Template config: MIT
