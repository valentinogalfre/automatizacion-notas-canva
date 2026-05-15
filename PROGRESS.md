# Estado del proyecto — Cadena Laser Automation

Última actualización: 2026-05-15

## Contexto general

Pipeline para automatizar la creación de notas visuales de la radio **Cadena Laser** (Córdoba, Argentina). La jefa pasa resúmenes mal redactados con o sin imagen; el objetivo es que cada nota se convierta en un PNG listo para publicar **sin intervención manual**.

Flujo end-to-end:
```
texto crudo → Claude Haiku 4.5 (corrige + estructura) → Unsplash (imagen) →
upload asset a Canva → autofill Brand Template → export PNG → descarga local
→ [FASE 2] publicar en Instagram + Facebook
```

## Decisión de arquitectura clave

Originalmente íbamos a usar el MCP oficial de Canva. **Descartado** porque ese MCP no expone las tools de autofill ni edición de Brand Templates. Pivot a **script Node.js propio** que llama directo a Canva Connect API. Da control total y permite 100% automatización.

## Estado: ¿qué está hecho?

### ✅ Código completo (Fase 1)

Repo: `/Users/galfredev/dev/projects/cadena-laser-automation/`

- `src/config.mjs` — Carga .env, define scopes, paths centralizados.
- `src/auth.mjs` — Lectura/refresh automático de tokens; persistencia en `~/.cadena-laser/tokens.json`.
- `src/canva.mjs` — Cliente Canva Connect API: asset upload (octet-stream + metadata header base64), autofill con polling de job, export PNG con polling.
- `src/anthropic.mjs` — Mejora de texto vía Claude Haiku 4.5; devuelve JSON `{nombre, titulo, cuerpo, query_imagen}`.
- `src/unsplash.mjs` — Búsqueda de imagen + dispara download trigger (cumplimiento API Unsplash).
- `src/pipeline.mjs` — Orquesta el flujo por nota, descarga PNG en `output/YYYY-MM-DD/`.
- `bin/auth.mjs` — OAuth PKCE one-shot con server local en `:8765`.
- `bin/templates.mjs` — Lista Brand Templates con sus campos autofill detectados.
- `bin/procesar.mjs` — CLI: acepta texto inline, `--file notas.txt` (separador `---`), o stdin.
- `README.md` — Setup completo paso a paso.

Todos los archivos pasan `node --check`. Deps instaladas (`@anthropic-ai/sdk` únicamente — el resto es Node 20+ nativo).

### ⏳ En curso (lado usuario, no código)

**Crear la Brand Template en Canva con campos autofill nombrados:**

1. ✅ Plantilla creada como Brand Template (URL: `https://www.canva.com/brand/brand-templates/EAHJHi5-m6k`).
2. ⏳ **EN ESTE PUNTO ABANDONAMOS LA SESIÓN**: el usuario estaba conectando los campos vía la app **Bulk Create** dentro del editor de la plantilla. Llegó al **paso 7** del flujo:
   - Apps → Bulk Create → Enter data manually → grilla con 4 columnas: `nombre`, `titulo`, `cuerpo`, `imagen` → Continue.
   - Falta: arrastrar cada columna desde el panel Bulk Create sobre el elemento correspondiente del canvas (o click derecho → "Connect data" → elegir columna).
   - Una vez los 4 elementos están conectados, **no generar diseños** — solo cerrar Bulk Create. Los data fields quedan persistidos en la plantilla y la Connect API los va a ver vía `GET /brand-templates/{id}/dataset`.

## Estado: ¿qué falta?

### 🔲 Setup pendiente (usuario, ~30 min)

1. **Terminar Bulk Create** (pasos 7-9 del README): conectar los 4 data fields.
2. **App en Canva Developers** (<https://www.canva.com/developers/integrations/connect-api>):
   - Crear integración (Private alcanza si es solo para uso interno).
   - Redirect URL: `http://127.0.0.1:8765/callback`.
   - Scopes: `asset:read`, `asset:write`, `brandtemplate:meta:read`, `brandtemplate:content:read`, `design:meta:read`, `design:content:read`, `design:content:write`, `profile:read`.
   - Copiar Client ID + Secret.
3. **Anthropic API key**: <https://console.anthropic.com/settings/keys>.
4. **Unsplash Access Key** (gratis): <https://unsplash.com/developers>.
5. **Configurar `.env`** (`cp .env.example .env`).
6. `npm run auth` (one-shot OAuth).
7. `npm run templates` → copiar el ID a `CANVA_BRAND_TEMPLATE_ID`.
8. **Test inicial**: `npm run procesar -- "Nota a Bocha Houriet relator. Tema clásico Talleres vs Belgrano"`.

### 🔲 Refinamiento esperado (después del primer test)

- El prompt de `anthropic.mjs` probablemente necesite ajuste tras ver el primer output (tono, longitud, formato del nombre).
- Si la query de Unsplash devuelve imágenes off-topic, ajustar el prompt para que sugiera mejores keywords (probablemente forzando inglés + contexto deportivo cuando sea sport).
- Validar que el polling timeouts (`MAX_POLL = 60` * `SLEEP_MS = 1500ms` = 90s) sean suficientes para autofill y export — ajustar si Canva tarda más.
- Si los nombres de campos en la plantilla quedan distintos a `nombre`/`titulo`/`cuerpo`/`imagen`, mapearlos vía `CANVA_FIELD_*` en `.env`.

### 🔲 Fase 2 — Publicación automática en IG + FB

Pendiente al 100%. Plan:

- Crear `src/meta.mjs` con dos funciones: `publishToInstagram(imgPath, caption)` y `publishToFacebook(imgPath, caption)`.
- Endpoints clave (Meta Graph API v21+):
  - **IG**: `POST /{ig-user-id}/media` (crea container) → `POST /{ig-user-id}/media_publish` (publica). Requiere imagen accesible vía URL pública — opciones: subir a S3/Cloudinary temporal, o exponer `output/` vía ngrok/tunelado.
  - **FB**: `POST /{page-id}/photos` con `source=binary` + `message=caption`. Más directo, acepta binary upload.
- Agregar al pipeline un step opcional: si se pasa `--publicar`, después del export se llama a `publishToInstagram` + `publishToFacebook`.
- Caption: generarla con Claude (extender el prompt de `anthropic.mjs` para que devuelva también `caption_social` con hashtags + emojis acorde a Cadena Laser).
- **Setup que el user va a tener que hacer**:
  - Página de Facebook (probablemente ya existe la de Cadena Laser).
  - Convertir su Instagram en cuenta **Business** y vincularla a la Página.
  - App en <https://developers.facebook.com> con productos: Facebook Login + Instagram Graph API.
  - Permisos: `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`, `pages_manage_posts`.
  - Long-lived Page Access Token (60 días, auto-renovable).
  - **Si IG es personal/no Business**: hay que migrar (5 min en la app de IG → ajustes → cuenta → cambiar a Business).

### 🔲 Posibles mejoras futuras (no acordadas todavía)

- **Bot de Telegram** como interfaz: en vez de CLI, mandar las notas por Telegram y recibir los PNG listos.
- **Caché de imágenes**: si la misma temática se repite, reusar imagen ya descargada para no gastar quota de Unsplash (50 req/h en free tier).
- **Histórico/logs**: SQLite o JSON con cada nota procesada (texto original, mejorado, URL del diseño Canva, paths exportados, timestamp).
- **Modo "preview"**: que devuelva la URL del diseño en Canva **antes** de exportar, para que el user pueda revisar/ajustar manualmente si quiere.
- **Reintentos automáticos**: si Anthropic/Canva/Unsplash falla con error transitorio, retry con backoff.

## Decisiones tomadas (para no re-discutir)

- **Sin nano-banana / sin generación AI de imágenes**: usar Unsplash para no gastar plata.
- **Sin MCP de Canva**: el oficial no soporta autofill. Custom Canva Connect API client.
- **Node.js + ESM**, no Python. Mínimo de deps externas.
- **Tokens en `~/.cadena-laser/tokens.json`** (mode 0o600), no en el repo.
- **Modelo Claude**: Haiku 4.5 — cheap y rápido. Si la calidad del texto no alcanza, probar Sonnet 4.6.
- **Idioma del output**: español rioplatense neutro.
- **Imágenes**: 1080x1350 default (formato Instagram post 4:5). Si la Brand Template tiene otro tamaño, Canva exporta al tamaño del diseño automáticamente.

## Cómo retomar en la próxima sesión

1. Leer este archivo entero.
2. Preguntarle al user en qué paso del "Setup pendiente" quedó.
3. Si terminó el Bulk Create + tiene las credenciales, ir directo al primer test (`npm run procesar -- "..."`). Si falla, debug en vivo.
4. Una vez fase 1 validada (al menos una nota end-to-end exitosa), proponer arrancar fase 2 (IG/FB).

## Comandos útiles

```bash
cd /Users/galfredev/dev/projects/cadena-laser-automation
npm install
npm run auth          # OAuth one-shot
npm run templates     # Listar Brand Templates + ver campos
npm run procesar -- "texto de la nota"
npm run procesar -- --file notas.txt
```

## Estructura

```
cadena-laser-automation/
├── .env.example         # Template — copiar a .env
├── .gitignore
├── README.md            # Setup completo
├── PROGRESS.md          # Este archivo
├── package.json
├── src/
│   ├── config.mjs
│   ├── auth.mjs
│   ├── canva.mjs
│   ├── anthropic.mjs
│   ├── unsplash.mjs
│   └── pipeline.mjs
├── bin/
│   ├── auth.mjs         # npm run auth
│   ├── templates.mjs    # npm run templates
│   └── procesar.mjs     # npm run procesar
└── output/              # PNGs generados (gitignored)
```
