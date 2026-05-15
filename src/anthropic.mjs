import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.mjs";

const client = new Anthropic({ apiKey: config.anthropic.apiKey });

const SYSTEM = `Sos editor de notas para Cadena Laser, una radio/medio de Córdoba, Argentina.
Recibís borradores con errores de ortografía, mayúsculas inconsistentes y redacción informal.
Devolvés JSON con tres campos:
- nombre: nombre y rol del entrevistado/protagonista (ej: "Bocha Houriet · Relator de fútbol").
- titulo: título corto y atractivo (máx 60 caracteres), sin signos al final.
- cuerpo: bajada/resumen de la nota en 2-3 oraciones, redacción periodística clara, sin clichés.
- query_imagen: 2-4 palabras en inglés para buscar una imagen relacionada en Unsplash (ej: "football stadium night").

Reglas:
- Corregí ortografía y puntuación.
- Usá español rioplatense neutro.
- No inventes datos que no estén en el borrador.
- Devolvé SOLO el JSON, sin texto adicional ni markdown fences.`;

export async function improveNote(rawText) {
  const res = await client.messages.create({
    model: config.anthropic.model,
    max_tokens: 600,
    system: SYSTEM,
    messages: [{ role: "user", content: rawText }],
  });
  const text = res.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed.nombre || !parsed.titulo || !parsed.cuerpo || !parsed.query_imagen) {
      throw new Error("Respuesta de Claude incompleta: " + cleaned);
    }
    return parsed;
  } catch (e) {
    throw new Error(`No pude parsear respuesta de Claude: ${cleaned}\n${e.message}`);
  }
}
