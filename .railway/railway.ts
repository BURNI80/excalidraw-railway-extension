import { defineRailway, image, project, service } from "railway/iac";

const APP_IMAGE =
  "excalidraw/excalidraw@sha256:f7ee194addd607bf831d2af0f0a34463dd4225e426cf35199ef0b12a803398e9";
const ROOM_IMAGE =
  "excalidraw/excalidraw-room@sha256:2fe999f9be4379e3ee282fc45d75d84a691a6383dde33544514cc395287c7a70";

const START_COMMAND = 'sh -c \'if [ -n "$VITE_APP_WS_SERVER_URL" ]; then sed -i "s|https://oss-collab\\.excalidraw\\.com|$VITE_APP_WS_SERVER_URL|g" /usr/share/nginx/html/assets/*.js; fi; exec nginx -g "daemon off;"\'';

export default defineRailway(() => {
  const room = service("excalidraw-room", {
    source: image(ROOM_IMAGE),
    start: "node dist/index.js",
    deploy: { sleepApplication: true },
    healthcheck: "/",
    healthcheckTimeout: 60,
    env: {
      CORS_ORIGIN: "https://${{excalidraw.RAILWAY_PUBLIC_DOMAIN}}",
    },
  });

  const app = service("excalidraw", {
    source: image(APP_IMAGE),
    start: START_COMMAND,
    deploy: { sleepApplication: true },
    healthcheck: "/",
    healthcheckTimeout: 60,
    env: {
      PORT: "80",
      VITE_APP_WS_SERVER_URL: "https://${{excalidraw-room.RAILWAY_PUBLIC_DOMAIN}}",
    },
  });

  return project("excalidraw-selfhosted", {
    resources: [room, app],
  });
});
