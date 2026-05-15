import { getAccessToken } from "./auth.mjs";
import { config } from "./config.mjs";

const SLEEP_MS = 1500;
const MAX_POLL = 60;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function authedFetch(path, init = {}) {
  const token = await getAccessToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(init.headers || {}),
  };
  const res = await fetch(`${config.canva.apiBase}${path}`, { ...init, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Canva ${init.method || "GET"} ${path} → ${res.status}: ${text}`);
  }
  return res.json();
}

export async function listBrandTemplates() {
  const data = await authedFetch("/brand-templates");
  return data.items || [];
}

export async function getBrandTemplateDataset(brandTemplateId) {
  return authedFetch(`/brand-templates/${brandTemplateId}/dataset`);
}

export async function uploadAssetFromUrl(imageUrl, name) {
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) throw new Error(`No pude descargar la imagen de Unsplash: ${imgRes.status}`);
  const buffer = Buffer.from(await imgRes.arrayBuffer());

  const truncated = name.slice(0, 50);
  const nameB64 = Buffer.from(truncated, "utf8").toString("base64");

  const token = await getAccessToken();
  const startRes = await fetch(`${config.canva.apiBase}/asset-uploads`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
      "Asset-Upload-Metadata": JSON.stringify({ name_base64: nameB64 }),
    },
    body: buffer,
  });
  if (!startRes.ok) {
    const text = await startRes.text();
    throw new Error(`Asset upload falló (${startRes.status}): ${text}`);
  }
  const { job } = await startRes.json();

  for (let i = 0; i < MAX_POLL; i++) {
    await sleep(SLEEP_MS);
    const status = await authedFetch(`/asset-uploads/${job.id}`);
    const j = status.job || status;
    if (j.status === "success" || j.status === "COMPLETED") {
      return j.asset || j.result?.asset;
    }
    if (j.status === "failed" || j.status === "FAILED") {
      throw new Error(`Asset upload job falló: ${JSON.stringify(j)}`);
    }
  }
  throw new Error("Asset upload no completó en el timeout");
}

export async function autofillDesign({ brandTemplateId, assetId, fields }) {
  const data = {
    [config.canva.fields.nombre]: { type: "text", text: fields.nombre },
    [config.canva.fields.titulo]: { type: "text", text: fields.titulo },
    [config.canva.fields.cuerpo]: { type: "text", text: fields.cuerpo },
    [config.canva.fields.imagen]: { type: "image", asset_id: assetId },
  };

  const start = await authedFetch("/autofills", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ brand_template_id: brandTemplateId, data }),
  });
  const jobId = start.job?.id || start.job_id;

  for (let i = 0; i < MAX_POLL; i++) {
    await sleep(SLEEP_MS);
    const status = await authedFetch(`/autofills/${jobId}`);
    const j = status.job;
    if (j.status === "success") {
      const url = j.result?.design?.url || "";
      const m = url.match(/design\/([^/]+)/);
      return { designId: m ? m[1] : j.result?.design?.id, designUrl: url };
    }
    if (j.status === "failed") {
      throw new Error(`Autofill job falló: ${JSON.stringify(j)}`);
    }
  }
  throw new Error("Autofill no completó en el timeout");
}

export async function exportDesignPng(designId) {
  const start = await authedFetch("/exports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      design_id: designId,
      format: { type: "png", export_quality: "regular" },
    }),
  });
  const jobId = start.job.id;

  for (let i = 0; i < MAX_POLL; i++) {
    await sleep(SLEEP_MS);
    const status = await authedFetch(`/exports/${jobId}`);
    const j = status.job;
    if (j.status === "success") return j.urls;
    if (j.status === "failed") throw new Error(`Export job falló: ${JSON.stringify(j)}`);
  }
  throw new Error("Export no completó en el timeout");
}
