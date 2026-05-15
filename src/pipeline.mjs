import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { autofillDesign, exportDesignPng, uploadAssetFromUrl } from "./canva.mjs";
import { improveNote } from "./anthropic.mjs";
import { searchImage } from "./unsplash.mjs";
import { config } from "./config.mjs";

function slug(s, max = 40) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max);
}

async function downloadTo(url, path) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download ${url} → ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(path, buf);
}

export async function processNote(rawText, { index = 1 } = {}) {
  if (!config.canva.brandTemplateId) {
    throw new Error("Falta CANVA_BRAND_TEMPLATE_ID en .env. Corré 'npm run templates' para listarlas.");
  }

  console.log(`\n━━ Nota ${index} ━━`);
  console.log("→ Mejorando texto con Claude…");
  const improved = await improveNote(rawText);
  console.log(`  título: ${improved.titulo}`);
  console.log(`  query imagen: ${improved.query_imagen}`);

  console.log("→ Buscando imagen en Unsplash…");
  const img = await searchImage(improved.query_imagen);
  console.log(`  ${img.credit}`);

  console.log("→ Subiendo imagen a Canva…");
  const asset = await uploadAssetFromUrl(img.url, `${slug(improved.titulo)}-${img.photoId}`);

  console.log("→ Autofill de la Brand Template…");
  const { designId, designUrl } = await autofillDesign({
    brandTemplateId: config.canva.brandTemplateId,
    assetId: asset.id,
    fields: improved,
  });
  console.log(`  diseño: ${designUrl}`);

  console.log("→ Exportando PNG…");
  const urls = await exportDesignPng(designId);

  const today = new Date().toISOString().slice(0, 10);
  const dir = join(config.paths.output, today);
  await mkdir(dir, { recursive: true });
  const baseName = `${String(index).padStart(2, "0")}-${slug(improved.titulo)}`;

  const savedPaths = [];
  for (let p = 0; p < urls.length; p++) {
    const fname = urls.length > 1 ? `${baseName}-p${p + 1}.png` : `${baseName}.png`;
    const dest = join(dir, fname);
    await downloadTo(urls[p], dest);
    savedPaths.push(dest);
    console.log(`  ✓ ${dest}`);
  }

  return { improved, designUrl, savedPaths, credit: img.credit };
}
