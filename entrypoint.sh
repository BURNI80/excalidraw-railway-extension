#!/bin/sh
set -e

if [ -n "$VITE_APP_WS_SERVER_URL" ]; then
  echo "[excalidraw] Reemplazando URL de colaboracion hardcodeada con: $VITE_APP_WS_SERVER_URL"
  find /usr/share/nginx/html/assets -type f -name "*.js" \
    -exec sed -i "s|https://oss-collab\.excalidraw\.com|$VITE_APP_WS_SERVER_URL|g" {} +
else
  echo "[excalidraw] VITE_APP_WS_SERVER_URL vacio: se mantiene la URL por defecto"
fi

echo "[excalidraw] Arrancando nginx..."
exec nginx -g 'daemon off;'
