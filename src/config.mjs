import { homedir } from "node:os";
import { join } from "node:path";

const required = (key) => {
  const v = process.env[key];
  if (!v) throw new Error(`Falta variable de entorno ${key}. Copiá .env.example a .env y completala.`);
  return v;
};

export const config = {
  canva: {
    clientId: required("CANVA_CLIENT_ID"),
    clientSecret: required("CANVA_CLIENT_SECRET"),
    brandTemplateId: process.env.CANVA_BRAND_TEMPLATE_ID || null,
    fields: {
      nombre: process.env.CANVA_FIELD_NOMBRE || "nombre",
      titulo: process.env.CANVA_FIELD_TITULO || "titulo",
      cuerpo: process.env.CANVA_FIELD_CUERPO || "cuerpo",
      imagen: process.env.CANVA_FIELD_IMAGEN || "imagen",
    },
    redirectUri: "http://127.0.0.1:8765/callback",
    apiBase: "https://api.canva.com/rest/v1",
    authBase: "https://www.canva.com/api/oauth/authorize",
    scopes: [
      "asset:read",
      "asset:write",
      "brandtemplate:meta:read",
      "brandtemplate:content:read",
      "design:meta:read",
      "design:content:read",
      "design:content:write",
      "profile:read",
    ].join(" "),
  },
  anthropic: {
    apiKey: required("ANTHROPIC_API_KEY"),
    model: "claude-haiku-4-5-20251001",
  },
  unsplash: {
    accessKey: required("UNSPLASH_ACCESS_KEY"),
  },
  paths: {
    tokens: join(homedir(), ".cadena-laser", "tokens.json"),
    output: join(process.cwd(), "output"),
  },
};
