# Excalidraw self-hosted para Railway — con colaboración en tiempo real

> **Soporte de colaboración incluido:** este template trae su propio servidor de
> colaboración en vivo (`excalidraw-room`), 100% self-hosted y cifrado de extremo a extremo.
> No depende de los servidores públicos de Excalidraw (`oss-collab.excalidraw.com`).

Template de **Railway** para auto-hospedar [Excalidraw](https://excalidraw.com/), la pizarra
colaborativa de dibujo/diagramas con estilo "hand-drawn" (120k+ estrellas en GitHub, MIT).

Este template despliega **dos servicios**:

- **`excalidraw`** — el frontend (SPA estática servida por nginx).
- **`excalidraw-room`** — el servidor de colaboración en tiempo real (relé WebSocket/Socket.IO).

**Despliegue en un clic:** entra en `https://railway.com/deploy/eKwhgo` (o usa el botón de
"Deploy to Railway" del marketplace), sin configurar nada a mano: las variables de entorno,
el comando de arranque y los healthchecks ya vienen cableados.

> **Estado de publicación:** la template está generada en el workspace
> (`excalidraw-selfhosted`, código `eKwhgo`). La publicación al marketplace requiere que la
> cuenta esté habilitada por el equipo de Railway (si al publicar ves
> *"blocked from publishing templates"*, contacta con ellos en
> [station.railway.com](https://station.railway.com)).

---

## Índice

- [Qué es y qué incluye](#qué-es-y-qué-incluye)
- [Arquitectura](#arquitectura)
- [¿Cómo funciona la colaboración?](#cómo-funciona-la-colaboración)
- [Coste estimado](#coste-estimado)
- [Despliegue en Railway (resumen)](#despliegue-en-railway-resumen)
- [Despliegue local con Docker Compose](#despliegue-local-con-docker-compose)
- [Pasos post-despliegue](#pasos-post-despliegue)
- [Actualización de versiones](#actualización-de-versiones)
- [Seguridad](#seguridad)
- [Troubleshooting](#troubleshooting)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Licencia](#licencia)

---

## Qué es y qué incluye

**Excalidraw** es una pizarra virtual para bocetos, diagramas de arquitectura de software,
brainstorming visual y documentación técnica. Sin registro, sin instalación: se abre en el
navegador y se comparte por URL.

Este proyecto NO toca el código de Excalidraw: usa las **imágenes oficiales** de Docker
upstream, por lo que no hay que mantener un fork.

**Qué incluye el template:**

- [x] Frontend Excalidraw actual (imagen oficial, fijada por digest).
- [x] Servidor de colaboración `excalidraw-room` propio (relé Socket.IO, stateless).
- [x] Colaboración en tiempo real con cifrado de extremo a extremo (la clave vive en el
      `#hash` de la URL, el servidor solo reenvía datos cifrados).
- [x] Healthchecks en ambos servicios.
- [x] Cero configuración manual post-despliegue: todo se resuelve con variables de referencia.

**Qué NO incluye (a propósito):**

- No hay base de datos ni volúmenes. Los dibujos se guardan en el navegador
  (localStorage/IndexedDB) o se exportan a archivo (`.excalidraw`, PNG, SVG). El servidor de
  colaboración es stateless por diseño.
- No incluye `excalidraw-backend` (persistencia de salas en servidor + almacenamiento de
  archivos). Añadirlo requeriría Redis + almacenamiento S3, rompe el "cero configuración" y
  el objetivo de que quepa en el plan Hobby.

---

## Arquitectura

```
        Usuario A (navegador)                 Usuario B (navegador)
                │                                     │
                │  HTTPS / wss                       │
                ▼                                     ▼
  ┌─────────────────────────┐      ┌──────────────────────────┐
  │   excalidraw (nginx)    │      │   excalidraw-room        │
  │   SPA estática :80      │◄────►│   Socket.IO relé :PORT   │
  └─────────────────────────┘      └──────────────────────────┘
    * Parchea el bundle al        * Reenvía datos cifrados
      arrancar (sed) con la URL     entre clientes de la sala
      pública del room               (no almacena nada)
```

- **`excalidraw`** sirve el SPA. Al arrancar, un comando `sed` reemplaza en los assets la URL
  de colaboración hardcodeada por upstream (`https://oss-collab.excalidraw.com`) con la URL
  pública del servicio `excalidraw-room` (via `VITE_APP_WS_SERVER_URL`).
- **`excalidraw-room`** escucha en el puerto `PORT` que Railway inyecta, devuelve HTTP 200 en
  `/` (sirve de healthcheck) y permite cualquier origen CORS por defecto
  (o restringido a tu frontend con `CORS_ORIGIN`).

No hay redes privadas de por medio: el navegador conecta directo por `wss://` a la URL
pública del room. Es el único modo válido (el room debe ser accesible por el cliente).

---

## ¿Cómo funciona la colaboración?

Excalidraw compila la URL del servidor de colaboración en el bundle (variable de build
`VITE_APP_WS_SERVER_URL`). La imagen oficial viene con `https://oss-collab.excalidraw.com`
hardcodeada. Por eso no basta con poner una variable de entorno en runtime.

Solución (probada y documentada por la comunidad, 2026): un **parche `sed`** en el comando de
arranque del contenedor que reemplaza esa cadena por la URL de TU `excalidraw-room`.

> **Importante (serverless):** Railway no ejecuta el comando de arranque a través de un shell
> por defecto — lo pasa como argv. Por eso el comando va envuelto en `sh -c '...'`. Sin el
> wrapper, el deploy falla en silencio (el contenedor nunca arranca y no hay logs).

```sh
sh -c 'if [ -n "$VITE_APP_WS_SERVER_URL" ]; then sed -i "s|https://oss-collab\.excalidraw\.com|$VITE_APP_WS_SERVER_URL|g" /usr/share/nginx/html/assets/*.js; fi; exec nginx -g "daemon off;"'
```

**Privacidad:** la clave de la sala viaja en el fragmento `#room=...,key=...` de la URL, que
el navegador nunca envía al servidor. El relé solo reenvía paquetes cifrados; ni siquiera tu
propio `excalidraw-room` puede leer el contenido del dibujo.

---

## Coste estimado

| Recurso | Estimación |
| --- | --- |
| `excalidraw` (nginx, SPA estática, serverless) | ~$0–1 / mes |
| `excalidraw-room` (node + Socket.IO, serverless) | ~$0–1 / mes |
| Egress | ~$0.1 / mes (mínimo) |
| **Total (serverless)** | **~$0–2 / mes** |

Tarifas Railway (2026): RAM $10/GB/mes, CPU $20/vCPU/mes, egress $0.05/GB.

- **Plan Free ($1/mes de crédito):** el stack completo **cabe** gracias al modo **serverless**
  (App sleep). Los servicios se duermen tras ~10 min de inactividad y despiertan con la
  siguiente petición (el primer load tras un idle tarda unos segundos extra; una sesión de
  colaboración activa mantiene el room despierto). Este es el escenario por defecto del template.
- **Plan Hobby ($5/mes con $5 de crédito):** margen amplio si hay uso intenso.

El consumo real depende del uso (número de salas activas, tamaño de los dibujos, etc.).

---

## Despliegue en Railway

### Opción A — One-click (template publicado)

1. Entra en la URL pública del template (`railway.com/deploy/eKwhgo`) y pulsa **Deploy**.
2. Railway provisiona los dos servicios, genera los dominios públicos y aplica la
   configuración completa (variables de referencia, comando de arranque, healthchecks).
3. Abre la URL pública del servicio **`excalidraw`** y ¡listo!

### Opción B — Manual (dashboard)

El detalle paso a paso (con valores exactos y checklist de verificación) está en
[`docs/RUNBOOK.md`](docs/RUNBOOK.md). Resumen rápido:

1. Nuevo proyecto → **Empty Project**.
2. **Add Service → Docker Image** → `excalidraw/excalidraw-room@sha256:2fe999f9be4379e3ee282fc45d75d84a691a6383dde33544514cc395287c7a70`
   → renombrar a `excalidraw-room` → generar dominio público.
3. **Add Service → Docker Image** → `excalidraw/excalidraw@sha256:f7ee194addd607bf831d2af0f0a34463dd4225e426cf35199ef0b12a803398e9`
   → renombrar a `excalidraw` → generar dominio público.
4. En `excalidraw`, añadir variables:
   - `PORT=80`
   - `VITE_APP_WS_SERVER_URL=https://${{excalidraw-room.RAILWAY_PUBLIC_DOMAIN}}`
5. En `excalidraw`, pegar el [Start Command](#cómo-funciona-la-colaboración) en
   **Settings → Start Command**.
6. Healthcheck `/` en ambos servicios (**Settings → Healthcheck Path**).
7. **App sleep activado** en ambos servicios (obligatorio en plan Free; si está desactivado,
   el deploy falla con *"Free plan deployments must be serverless"*).
8. Esperar a que ambos desplieguen. Abrir la URL del frontend y probar la colaboración
   (ver [Pasos post-despliegue](#pasos-post-despliegue)).

> Si tras el primer despliegue la colaboración no conecta (la referencia de dominio pudo
> quedar vacía en el primer arranque), haz un **Redeploy** del servicio `excalidraw`.

### Opción C — Infraestructura como código (IaC)

La configuración completa del proyecto está declarada en [`.railway/railway.ts`](.railway/railway.ts)
y se aplica con el CLI de Railway:

```sh
npm install
railway config apply --yes   # crea/actualiza los servicios con toda la config
```

Es la fuente de verdad del template: variable de referencia, imagen fijada por digest,
comando de arranque con `sh -c`, `sleepApplication: true` (serverless) y healthchecks.

---

## Despliegue local con Docker Compose

Útil para probar el mismo stack antes de tocar Railway.

```sh
cp .env.example .env
docker compose up -d --build
```

- Frontend: http://localhost:8080
- Room: http://localhost:8081 (para debug de WebSocket)

Requisito: Docker con Compose V2.

---

## Pasos post-despliegue

1. Abre `https://<tu-excalidraw>.up.railway.app` en dos navegadores/ventanas (usa una en
   incógnito para que haya localStorage distinto).
2. En una, menú (hamburguesa) → **Live collaboration** → **Start live session**.
3. Copia la URL compartida y ábrela en la otra ventana.
4. Dibuja en una ventana y verifica que aparece al instante en la otra (cursores en vivo,
   caras con nombre, laser pointer con `K`).
5. Verificación avanzada: DevTools → Network → filtro `WS`. Debe haber una conexión abierta a
   tu dominio de room (`...up.railway.app`), **no** a `oss-collab.excalidraw.com`.

Si quieres tu propio dominio (opcional):

1. **Settings → Networking → Generate Domain** para custom domain en cada servicio.
2. Apunta el DNS y espera el certificado TLS.

---

## Actualización de versiones

Excalidraw **no publica tags semver** en Docker Hub (solo `latest` y digests). Para
mantenerte reproducible, este template fija la imagen **por digest**:

| Servicio | Imagen fijada (digest) | Build |
| --- | --- | --- |
| Frontend | `excalidraw/excalidraw@sha256:f7ee194addd607bf831d2af0f0a34463dd4225e426cf35199ef0b12a803398e9` | 2026-05-06 |
| Room | `excalidraw/excalidraw-room@sha256:2fe999f9be4379e3ee282fc45d75d84a691a6383dde33544514cc395287c7a70` | 2023-12-15 |

Para actualizar:

1. Consulta los digests actuales:
   ```sh
   docker buildx imagetools inspect excalidraw/excalidraw:latest --format '{{.Manifest.Digest}}'
   docker buildx imagetools inspect excalidraw/excalidraw-room:latest --format '{{.Manifest.Digest}}'
   ```
   (o navega a hub.docker.com/r/excalidraw/excalidraw → Tags).
2. Sustituye el digest en las variables/servicios de Railway y en el `docker-compose.yml`.
3. **Redeploy.** El comando de arranque vuelve a aplicar el parche `sed` sobre los assets
   nuevos, así que la actualización es limpia.

> Nota: la imagen `excalidraw-room` lleva estable desde dic 2023 (node 12-alpine). Es un
> relé minúsculo y estable; no necesita actualizaciones frecuentes.

---

## Seguridad

- **Cifrado de extremo a extremo** por defecto en las salas (la clave está en el hash de la
  URL y nunca viaja al servidor).
- El template no genera ni almacena secretos: no hay credenciales que rotar.
- **CORS del room:** por defecto `*` (cualquier origen puede conectarse al relé; el contenido
  está cifrado igualmente). Si quieres restringir, define en `excalidraw-room`:
  `CORS_ORIGIN=https://${{excalidraw.RAILWAY_PUBLIC_DOMAIN}}`.
- Railway emite TLS automático (`*.up.railway.app`) — requisito para que el navegador use
  `wss://` y la colaboración funcione.
- Todo lo demás (guardar escena, librerías de iconos) usa los endpoints públicos de
  Excalidraw; si necesitas aislarlo por completo, plantéate añadir autenticación/proxy por
  delante (fuera del alcance de este template).

---

## Troubleshooting

| Problema | Causa probable | Solución |
| --- | --- | --- |
| "Live collaboration" no conecta (spinner infinito) | La referencia de dominio quedó vacía en el primer deploy, o el navegador cacheó el bundle viejo | 1) **Redeploy** de `excalidraw`. 2) Hard refresh (Ctrl+Shift+R). 3) DevTools → Network → filtro `WS`: debe verse tu dominio de room, no `oss-collab.excalidraw.com` |
| Error `Uncaught TypeError ... 'generateKey'` | El frontend se está sirviendo por HTTP (no HTTPS) | Usa la URL HTTPS de Railway (`https://...up.railway.app`) |
| Deploy falla con *"Free plan deployments must be serverless"* | Un servicio tiene **App sleep** desactivado | Activa App sleep (serverless) en ambos servicios y redeploy |
| Deploy falla en silencio (el contenedor nunca arranca, sin logs) | El **Start Command** no empieza con `sh -c '...'` | El serverless ejecuta el comando como argv, no con un shell. Envuélvelo en `sh -c '...'` (ver [¿Cómo funciona la colaboración?](#cómo-funciona-la-colaboración)) |
| El healthcheck de un servicio falla | Puerto incorrecto | Frontend: debe escuchar en 80 (`PORT=80`). Room: escucha en el `PORT` inyectado automáticamente (no fijar `PORT` salvo que uses target ports) |
| La referencia `${{excalidraw-room.RAILWAY_PUBLIC_DOMAIN}}` no se resuelve | El nombre del servicio no coincide | Renombra el servicio exactamente a `excalidraw-room` (el nombre del servicio es el namespace de la referencia) |
| Tras redeploy el room pierde las salas activas | El room es stateless (por diseño) | Los clientes se reconectan automáticamente. Los dibujos no se pierden: viven en el navegador |
| Los datos "guardados" no aparecen | El guardado en la nube usa `json.excalidraw.com` (endpoint público de Excalidraw) | Exporta/importa `.excalidraw` o guarda en el navegador |

---

## Limitaciones conocidas

- **Colaboración:** la URL de los datos (`json.excalidraw.com`), la librería de iconos
  (`libraries.excalidraw.com`) y la IA (`oss-ai.excalidraw.com`) siguen apuntando a los
  servicios públicos de Excalidraw, igual que en la imagen oficial. Solo el canal de
  colaboración en vivo está completamente self-hosted.
- **Persistencia client-side:** no hay historial ni backup en servidor; depende de cada
  navegador.
- **Serverless (plan Free):** los servicios duermen tras ~10 min de inactividad. El primer
  acceso tras el idle tarda unos segundos de cold start. Una sesión de colaboración activa
  mantiene el room despierto mientras haya tráfico WebSocket.
- **Escala:** un solo room maneja la colaboración en memoria. Para alta concurrencia habría
  que escalar horizontalmente (fuera de alcance).

---

## Licencia

- **Excalidraw**: MIT (https://github.com/excalidraw/excalidraw).
- **excalidraw-room**: MIT (https://github.com/excalidraw/excalidraw-room).
- Este repositorio: MIT. No redistribuye código de Excalidraw; solo configuración e imágenes
  oficiales upstream.
