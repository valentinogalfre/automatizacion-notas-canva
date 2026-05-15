#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { config } from "../src/config.mjs";
import { saveTokens } from "../src/auth.mjs";

const PORT = 8765;

function base64url(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const codeVerifier = base64url(randomBytes(48));
const codeChallenge = base64url(createHash("sha256").update(codeVerifier).digest());
const state = base64url(randomBytes(16));

const authUrl = new URL(config.canva.authBase);
authUrl.searchParams.set("client_id", config.canva.clientId);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("redirect_uri", config.canva.redirectUri);
authUrl.searchParams.set("scope", config.canva.scopes);
authUrl.searchParams.set("code_challenge", codeChallenge);
authUrl.searchParams.set("code_challenge_method", "S256");
authUrl.searchParams.set("state", state);

console.log("Abriendo navegador para autorizar Canva…");
console.log("Si no se abre solo, copiá esta URL:\n", authUrl.toString(), "\n");

const opener = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
execFile(opener, [authUrl.toString()], () => {});

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (url.pathname !== "/callback") {
    res.writeHead(404).end();
    return;
  }
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const err = url.searchParams.get("error");

  if (err || !code) {
    res.writeHead(400, { "Content-Type": "text/html" }).end(`<h1>Error: ${err || "sin code"}</h1>`);
    console.error("Auth falló:", err);
    process.exit(1);
  }
  if (returnedState !== state) {
    res.writeHead(400).end("state mismatch");
    process.exit(1);
  }

  try {
    const basic = Buffer.from(`${config.canva.clientId}:${config.canva.clientSecret}`).toString("base64");
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: codeVerifier,
      redirect_uri: config.canva.redirectUri,
    });
    const tokRes = await fetch(`${config.canva.apiBase}/oauth/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!tokRes.ok) {
      const t = await tokRes.text();
      res.writeHead(500).end(`Token exchange falló: ${t}`);
      console.error("Token exchange falló:", t);
      process.exit(1);
    }
    const tokens = await tokRes.json();
    await saveTokens(tokens);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(
      "<h1>✓ Listo</h1><p>Cerrá esta pestaña y volvé a la terminal.</p>"
    );
    console.log(`\n✓ Tokens guardados en ${config.paths.tokens}`);
    console.log(`  Access token expira en ${tokens.expires_in}s.`);
    console.log("  Refresh token guardado para renovaciones automáticas.\n");
    server.close();
    process.exit(0);
  } catch (e) {
    res.writeHead(500).end(String(e));
    console.error(e);
    process.exit(1);
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Esperando callback en http://127.0.0.1:${PORT}/callback…`);
});
