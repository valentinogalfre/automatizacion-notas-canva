#!/usr/bin/env node
import { getBrandTemplateDataset, listBrandTemplates } from "../src/canva.mjs";

const templates = await listBrandTemplates();
if (!templates.length) {
  console.log("No tenés Brand Templates publicadas en esta cuenta.");
  console.log("Creá una en Canva: abrí tu plantilla → Compartir → 'Plantilla de marca'.");
  process.exit(0);
}

console.log(`Encontré ${templates.length} Brand Template(s):\n`);
for (const t of templates) {
  console.log(`• ${t.title}`);
  console.log(`  ID: ${t.id}`);
  try {
    const ds = await getBrandTemplateDataset(t.id);
    const fields = ds.dataset || ds.dataFields || {};
    const keys = Object.keys(fields);
    if (keys.length) {
      console.log(`  Campos autofill:`);
      for (const k of keys) {
        const type = fields[k].type || "?";
        console.log(`    - ${k} (${type})`);
      }
    } else {
      console.log("  ⚠️  Sin campos autofill — agregalos en el editor de la plantilla.");
    }
  } catch (e) {
    console.log(`  ⚠️  No pude leer el dataset: ${e.message}`);
  }
  console.log();
}
console.log("Copiá el ID que querés usar a CANVA_BRAND_TEMPLATE_ID en .env.");
console.log("Y mapeá los nombres de campos a CANVA_FIELD_NOMBRE/TITULO/CUERPO/IMAGEN.");
