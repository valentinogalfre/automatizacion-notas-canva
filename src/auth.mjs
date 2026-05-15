import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { config } from "./config.mjs";

async function readTokens() {
  try {
    const raw = await readFile(config.paths.tokens, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function saveTokens(tokens) {
  await mkdir(dirname(config.paths.tokens), { recursive: true });
  const payload = {
    ...tokens,
    obtained_at: Date.now(),
  };
  await writeFile(config.paths.tokens, JSON.stringify(payload, null, 2), { mode: 0o600 });
  return payload;
}

function isExpired(tokens) {
  if (!tokens?.expires_in || !tokens?.obtained_at) return true;
  const expiresAt = tokens.obtained_at + tokens.expires_in * 1000;
  return Date.now() > expiresAt - 60_000;
}

async function refresh(tokens) {
  const basic = Buffer.from(`${config.canva.clientId}:${config.canva.clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
  });
  const res = await fetch(`${config.canva.apiBase}/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Refresh token falló (${res.status}): ${text}. Corré 'npm run auth' de nuevo.`);
  }
  const fresh = await res.json();
  return saveTokens(fresh);
}

export async function getAccessToken() {
  const tokens = await readTokens();
  if (!tokens) {
    throw new Error("No hay tokens guardados. Corré 'npm run auth' primero.");
  }
  if (isExpired(tokens)) {
    const refreshed = await refresh(tokens);
    return refreshed.access_token;
  }
  return tokens.access_token;
}
