# RUNBOOK — Despliegue y publicación del template en Railway (dashboard)

Guía manual paso a paso para desplegar el stack de Excalidraw en Railway desde el
dashboard (sin usar el CLI) y publicarlo como template en el marketplace.

**Tiempo estimado:** ~20-30 minutos.

---

## Prerrequisitos

- Cuenta en [railway.com](https://railway.com) (**plan Free es suficiente** gracias al modo
  serverless, ver [Paso 2](#paso-2--crear-el-servicio-de-colaboración-excalidraw-room)).
- Acceso al dashboard.

## Datos de referencia (cópialos antes de empezar)

### Servicio 1 — `excalidraw` (frontend)

- **Imagen (Docker Image):**
  `excalidraw/excalidraw@sha256:f7ee194addd607bf831d2af0f0a34463dd4225e426cf35199ef0b12a803398e9`
- **Variables:**
  - `PORT=80`
  - `VITE_APP_WS_SERVER_URL=https://${{excalidraw-room.RAILWAY_PUBLIC_DOMAIN}}`
- **Start Command** (el prefijo `sh -c` es **obligatorio** en serverless: Railway no ejecuta
  el comando con un shell por defecto, pasa argv directamente):
  ```
  sh -c 'if [ -n "$VITE_APP_WS_SERVER_URL" ]; then sed -i "s|https://oss-collab\.excalidraw\.com|$VITE_APP_WS_SERVER_URL|g" /usr/share/nginx/html/assets/*.js; fi; exec nginx -g "daemon off;"'
  ```
- **Healthcheck Path:** `/`
- **App sleep (serverless):** activado (obligatorio en plan Free)
- **Public networking:** sí (generar dominio)

### Servicio 2 — `excalidraw-room` (colaboración)

- **Imagen (Docker Image):**
  `excalidraw/excalidraw-room@sha256:2fe999f9be4379e3ee282fc45d75d84a691a6383dde33544514cc395287c7a70`
- **Variables (opcional):**
  - `CORS_ORIGIN=https://${{excalidraw.RAILWAY_PUBLIC_DOMAIN}}` (restringe orígenes; si se
    deja vacío usa `*`)
- **Healthcheck Path:** `/`
- **App sleep (serverless):** activado (obligatorio en plan Free)
- **Public networking:** sí (generar dominio)
- **Puerto:** escucha en el `PORT` que Railway inyecta (no definir `PORT` manualmente)

---

## Paso 1 — Crear el proyecto

1. Dashboard → **New Project** → **Empty Project**.
2. Ponle nombre, por ejemplo `excalidraw-selfhosted`.

## Paso 2 — Crear el servicio de colaboración (`excalidraw-room`)

1. **Add Service** → **Docker Image**.
2. En el campo de imagen, pega:
   `excalidraw/excalidraw-room@sha256:2fe999f9be4379e3ee282fc45d75d84a691a6383dde33544514cc395287c7a70`
3. Press Enter → **Deploy**.
4. **Renombrar a `excalidraw-room`** (obligatorio: el nombre del servicio es el namespace
   usado por las variables de referencia). Click en el nombre del servicio en el canvas →
   renombrar (o Settings → General → Service Name).
5. **Settings → Healthcheck Path** → escribe `/` y guarda.
5b. **Settings → App sleep** → verifica que está activado. Si está desactivado, el deploy
    fallará en plan Free con *"Free plan deployments must be serverless"*.
6. **Variables:**
   - (Opcional) Añade `CORS_ORIGIN` con valor
     `https://${{excalidraw.RAILWAY_PUBLIC_DOMAIN}}`.
   - No añadas `PORT` manualmente: el room escucha en el puerto inyectado.
7. **Networking → Generate Domain** → se genera `excalidraw-room-production-xxxx.up.railway.app`.

## Paso 3 — Crear el servicio frontend (`excalidraw`)

1. **Add Service** → **Docker Image**.
2. Pega la imagen:
   `excalidraw/excalidraw@sha256:f7ee194addd607bf831d2af0f0a34463dd4225e426cf35199ef0b12a803398e9`
3. **Deploy**.
4. **Renombrar a `excalidraw`**.
5. **Settings → Start Command** → pega:
   ```
   sh -c 'if [ -n "$VITE_APP_WS_SERVER_URL" ]; then sed -i "s|https://oss-collab\.excalidraw\.com|$VITE_APP_WS_SERVER_URL|g" /usr/share/nginx/html/assets/*.js; fi; exec nginx -g "daemon off;"'
   ```
   > El prefijo `sh -c '...'` es imprescindible: el serverless de Railway no ejecuta el
   > comando a través de un shell por defecto. Sin él, el deploy falla en silencio
   > (el contenedor nunca arranca y no hay logs).
6. **Settings → Healthcheck Path** → `/`.
6b. **Settings → App sleep** → activado (obligatorio en plan Free).
7. **Variables:**
   - `PORT=80` (nginx escucha en 80; Railway debe saber qué puerto healthcheckear y rutear).
   - `VITE_APP_WS_SERVER_URL` → valor
     `https://${{excalidraw-room.RAILWAY_PUBLIC_DOMAIN}}`
     (el dashboard autocompleta con el menú de variables de servicio).
8. **Networking → Generate Domain** → se genera `excalidraw-production-xxxx.up.railway.app`.

## Paso 4 — Primer despliegue y estabilización

1. Espera a que **ambos** servicios terminen de desplegar (green).
2. Comprueba los logs de `excalidraw`: debe aparecer el arranque normal de nginx (el `sed`
   es silencioso si `VITE_APP_WS_SERVER_URL` está definida; no hay log propio).
3. Si en el primer despliegue la colaboración no conecta (posible carrera de la referencia de
   dominio), haz **Redeploy** del servicio `excalidraw`:
   - Click en `excalidraw` → **Deployments** → `...` → **Redeploy**.
4. Abre `https://excalidraw-production-xxxx.up.railway.app` → debe cargar Excalidraw.

## Paso 5 — Verificación end-to-end (OBLIGATORIA antes de publicar)

- [ ] `excalidraw` responde HTTP 200 en `/`.
- [ ] `excalidraw-room` responde HTTP 200 en `/` (debe devolver
      `Excalidraw collaboration server is up :)`). Pruébalo en el navegador o con:
      `curl https://excalidraw-room-production-xxxx.up.railway.app/`
- [ ] Abre el frontend en **dos** ventanas/navegadores (una en incógnito).
- [ ] Ventana A: hamburguesa → **Live collaboration** → **Start live session** → copia URL.
- [ ] Ventana B: abre la URL compartida.
- [ ] Dibuja en A → se ve al instante en B (cursores en vivo).
- [ ] DevTools en A → **Network** → filtro `WS`: hay un socket a tu dominio de room
      (`...up.railway.app`), **NO** a `oss-collab.excalidraw.com`.
- [ ] **Redeploy** de `excalidraw` (para confirmar que el parche es idempotente) y repite
      la prueba de colaboración.
- [ ] Captura pantallazos: canvas, colaboración en 2 ventanas, y el filtro `WS` de DevTools.

> Los screenshots se usarán en el README del template (ver `docs/TEMPLATE.md`).

## Paso 6 — Publicar como template

> **Alternativa automatizada (CLI/API):** la template también puede generarse y publicarse
> programáticamente (mismas mutaciones que usa el dashboard): `templateGenerate` (con el
> `projectId`) y `templatePublish` (con `category`, `description` y `readme`). Este repo hace
> exactamente eso; el flujo manual de abajo queda como referencia.

1. **Project → Settings** (icono engranaje arriba a la derecha del canvas).
2. Baja a **Generate Template from Project** → **Create Template**.
3. En el composer del template, revisa que quede la topología:
   - Servicio `excalidraw` (imagen pin, `PORT=80`, `VITE_APP_WS_SERVER_URL` como referencia,
     start command, healthcheck `/`, public networking activo).
   - Servicio `excalidraw-room` (imagen pin, `CORS_ORIGIN` referencia, healthcheck `/`,
     public networking activo).
   - Sin volúmenes, sin secretos generados (no hay credenciales).
4. Rellena **nombre**, **descripción**, **categoría** e **icono** (usa el texto de
   `docs/TEMPLATE.md`).
5. Pega el **README/guía** en el campo correspondiente (contenido de `docs/TEMPLATE.md`,
   añadiendo tus capturas).
6. **Create Template**.
7. Desde la página de templates del workspace: **Publish** al marketplace.

### Verificación post-publicación

- [ ] Desde una cuenta distinta (o incógnito), abre el enlace `railway.com/deploy/<id>`.
- [ ] Despliega el template en un proyecto nuevo.
- [ ] Repite el [Paso 5](#paso-5--verificación-end-to-end-obligatoria-antes-de-publicar) en el
      despliegue del template para confirmar "one-click".

## Paso 7 — (Opcional) Partners / verificacion

Si quieres el badge de proyecto open source verificado (mejor posicionamiento):

1. Solicita en [railway.com/partners](https://railway.com/partners) adjuntando este repo
   (una vez publicado) y los datos del template publicado.
2. Una vez publicado, responde dudas en el Template Queue
   ([station.railway.com/my-template-queue](https://station.railway.com/my-template-queue))
   para sumar el +10% extra de kickbacks.

---

## Checklist final

| Ítem | Estado |
| --- | --- |
| Proyecto Railway con 2 servicios desplegados | ☐ |
| Frontend y room responden 200 con dominio público | ☐ |
| Colaboración real en 2 ventanas (E2E) | ☐ |
| WS apunta a mi room (no a oss-collab.excalidraw.com) | ☐ |
| Redeploy idempotente (parche sed) | ☐ |
| Template publicado con README + capturas | ☐ |
| Enlace de despliegue público (`railway.com/deploy/<id>`) | ☐ |
| Coste estimado documentado (0$ en plan Free con serverless) | ☐ |
| Informe final al creador del brief | ☐ |
