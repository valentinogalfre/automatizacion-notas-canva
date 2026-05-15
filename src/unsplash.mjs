import { config } from "./config.mjs";

export async function searchImage(query) {
  const url = new URL("https://api.unsplash.com/search/photos");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "5");
  url.searchParams.set("orientation", "landscape");
  url.searchParams.set("content_filter", "high");

  const res = await fetch(url, {
    headers: {
      Authorization: `Client-ID ${config.unsplash.accessKey}`,
      "Accept-Version": "v1",
    },
  });
  if (!res.ok) throw new Error(`Unsplash falló (${res.status}): ${await res.text()}`);
  const data = await res.json();
  if (!data.results?.length) throw new Error(`Sin resultados en Unsplash para "${query}"`);

  const pick = data.results[0];
  // Fire trigger download (Unsplash API guideline: notify when an image is used)
  if (pick.links?.download_location) {
    fetch(pick.links.download_location, {
      headers: { Authorization: `Client-ID ${config.unsplash.accessKey}` },
    }).catch(() => {});
  }
  return {
    url: pick.urls.full,
    credit: `Foto de ${pick.user.name} en Unsplash`,
    photoId: pick.id,
  };
}
