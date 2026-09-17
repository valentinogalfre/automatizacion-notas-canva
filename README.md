# Cadena Laser — Automatización de notas

Pipeline 100% automático: texto crudo → texto mejorado + imagen Unsplash → autofill en Brand Template de Canva → PNG descargado.

## Setup (una sola vez)

### 1. Instalar dependencias

```bash
cd /Users/galfredev/dev/projects/cadena-laser-automation
npm install
```

### 2. Crear la Brand Template en Canva

1. Abrí tu plantilla: <https://www.canva.com/design/DAHGfDrQMRU/edit>
2. Click en **Compartir** → **Más** → **Plantilla de marca** (requiere Canva Enterprise/Teams).
3. En el editor, click sobre cada elemento de texto y, en el menú de la derecha, expandí "Datos de plantilla" y nombrá los campos. Los nombres por defecto que espera el script son:
   - Texto del nombre/entrevistado → **`nombre`**
   - Título de la nota → **`titulo`**
   - Cuerpo/bajada → **`cuerpo`**
   - Imagen principal → **`imagen`**
4. Si querés usar otros nombres, editalos en `.env` (variables `CANVA_FIELD_*`).

### 3. Crear app en Canva Developers

1. Andá a <https://www.canva.com/developers/integrations/connect-api>.
2. Click **Create an integration**.
3. Configuración:
   - **Integration type**: `Public` o `Private` (Private alcanza si solo la usás vos).
   - **Redirect URLs**: agregá `http://127.0.0.1:8765/callback`.
   - **Scopes**: tildá `asset:read`, `asset:write`, `brandtemplate:meta:read`, `brandtemplate:content:read`, `design:meta:read`, `design:content:read`, `design:content:write`, `profile:read`.
4. Copiá el **Client ID** y **Client Secret** generados.

### 4. Conseguir Anthropic API key

<https://console.anthropic.com/settings/keys> → **Create Key**.

### 5. Conseguir Unsplash access key (gratis)

<https://unsplash.com/developers> → **New Application** → aceptá los términos → copiá el **Access Key**.

### 6. Configurar .env

```bash
cp .env.example .env
```

Editá `.env` y completá:
- `CANVA_CLIENT_ID` y `CANVA_CLIENT_SECRET` (paso 3)
- `ANTHROPIC_API_KEY` (paso 4)
- `UNSPLASH_ACCESS_KEY` (paso 5)
- `CANVA_BRAND_TEMPLATE_ID` lo dejás vacío por ahora.

### 7. Autorizar Canva (OAuth one-shot)

```bash
npm run auth
```

Se abre el navegador, autorizás. Los tokens se guardan en `~/.cadena-laser/tokens.json` (refresh token incluido — no vas a tener que volver a hacer esto).

### 8. Encontrar el ID de tu Brand Template

```bash
npm run templates
```

Te lista todas tus Brand Templates con su ID y los nombres de campos autofill que detectó. Copiá el ID a `CANVA_BRAND_TEMPLATE_ID` en `.env` y ajustá los `CANVA_FIELD_*` si los nombraste distinto.

## Uso

### Una nota suelta

```bash
npm run procesar -- "Nota a Bocha Houriet, relator. Hablamos sobre el clásico Talleres vs Belgrano del sábado"
```

### Múltiples notas desde archivo

Creá `notas.txt`:

```
Nota a Bocha Houriet relator de fútbol. Tema: cómo vive un clásico en su relato, se viene Talleres vs Belgrano el sábado
---
Nota a Juan Pérez DT. Tema: análisis del último partido y proyección de la próxima fecha
---
Nota a Marcos Gómez kinesiólogo. Tema: lesiones más comunes en el fútbol amateur
```

Luego:

```bash
npm run procesar -- --file notas.txt
```

### Salida

Los PNG se guardan en `output/YYYY-MM-DD/01-titulo-de-la-nota.png`.

## Estructura

```
src/
  config.mjs       # Lee .env y centraliza paths/scopes
  auth.mjs         # Carga/refresh de tokens guardados
  canva.mjs        # Asset upload, autofill, export (con polling)
  anthropic.mjs    # Mejora de texto vía Claude Haiku 4.5
  unsplash.mjs     # Búsqueda de imagen + trigger download (compliance)
  pipeline.mjs     # Orquestación end-to-end por nota
bin/
  auth.mjs         # OAuth PKCE one-shot
  templates.mjs    # Lista Brand Templates con sus campos autofill
  procesar.mjs     # CLI principal
output/            # Imágenes finales (gitignored)
```

## Fase 2 (pendiente)

Subir las imágenes generadas a Instagram + Facebook con descripción auto-generada. Se agregaría:
- `src/instagram.mjs` (Graph API)
- `src/facebook.mjs` (Graph API)
- Flag `--publicar` en `procesar.mjs`
- Setup de Meta Business + Long-lived token

## Flujo de trabajo

| Rama | Environment (GitHub) | Uso |
|---|---|---|
| `develop` (default) | `staging` | Integración: acá entran fixes y features, por PR o push directo. |
| `main` | `production` | Producción: solo recibe merges desde `develop`. |

CI (`.github/workflows/ci.yml`) corre en cada push a `develop`/`main` y en cada PR. Para reproducirlo local:

```bash
npm ci
for f in bin/*.mjs src/*.mjs; do node --check "$f"; done
```

**Promover a producción:** PR `develop → main` (o `git checkout main && git merge --ff-only develop && git push`).
