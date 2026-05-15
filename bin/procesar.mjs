#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { processNote } from "../src/pipeline.mjs";

function parseArgs(argv) {
  const args = { file: null, notes: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--file" || a === "-f") {
      args.file = argv[++i];
    } else if (a === "--help" || a === "-h") {
      args.help = true;
    } else {
      args.notes.push(a);
    }
  }
  return args;
}

function splitNotes(raw) {
  return raw
    .split(/^\s*---+\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}

const args = parseArgs(process.argv);

if (args.help) {
  console.log(`
Uso:
  npm run procesar -- "texto crudo de la nota"
  npm run procesar -- --file notas.txt   # múltiples notas separadas por una línea con "---"
  cat notas.txt | npm run procesar       # vía stdin

Las imágenes finales se descargan en ./output/YYYY-MM-DD/
`);
  process.exit(0);
}

let notes = [];
if (args.file) {
  const raw = await readFile(args.file, "utf8");
  notes = splitNotes(raw);
} else if (args.notes.length) {
  notes = args.notes;
} else if (!process.stdin.isTTY) {
  let stdin = "";
  for await (const chunk of process.stdin) stdin += chunk;
  notes = splitNotes(stdin);
}

if (!notes.length) {
  console.error("No recibí ninguna nota. Pasá el texto como argumento, --file o por stdin.");
  console.error("Corré con --help para ver ejemplos.");
  process.exit(1);
}

console.log(`Procesando ${notes.length} nota(s)…`);

const results = [];
for (let i = 0; i < notes.length; i++) {
  try {
    const r = await processNote(notes[i], { index: i + 1 });
    results.push({ ok: true, ...r });
  } catch (e) {
    console.error(`  ✗ Falló: ${e.message}`);
    results.push({ ok: false, error: e.message });
  }
}

const ok = results.filter((r) => r.ok).length;
console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`✓ ${ok}/${results.length} notas procesadas`);
for (const r of results) {
  if (r.ok) {
    for (const p of r.savedPaths) console.log(`  ${p}`);
  }
}
