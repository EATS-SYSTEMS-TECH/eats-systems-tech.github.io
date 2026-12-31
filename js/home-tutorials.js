import * as config from "./host-api-config.js";
import { SITE_LANGUAGES } from "./site-languages.js";

// Match the full site code, including region or script. Do not infer it
// from a browser preference or from the language of a fallback video.
export function publishedEpisodes(catalog, language) {
  if (catalog?.language !== language || !Array.isArray(catalog.items) || catalog.items.length > 6) return;
  const episodes = new Map();
  const videos = new Set();
  for (const item of catalog.items) {
    if (item?.language !== language ||
        typeof item.episode !== "string" || !/^0[1-6]$/.test(item.episode) ||
        typeof item.videoId !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(item.videoId) ||
        typeof item.playlistId !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(item.playlistId) ||
        item.playlistId !== catalog.items[0].playlistId ||
        episodes.has(item.episode) || videos.has(item.videoId)) return;
    episodes.set(item.episode, item);
    videos.add(item.videoId);
  }
  return episodes;
}

async function refreshTutorials() {
  const section = document.getElementById("tutorial-videos");
  const language = document.documentElement.lang;
  if (!section?.dataset.playLabel || !SITE_LANGUAGES.some(({ code }) => code === language)) return;
  const response = await fetch(`${config.profileApiBaseUrl}/api/v1/tutorials/${language}`, {
    credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return;
  const episodes = publishedEpisodes(await response.json(), language);
  if (!episodes?.size || document.documentElement.lang !== language) return;
  for (const card of section.querySelectorAll("a.tutorial-card")) {
    const episode = card.querySelector(".tutorial-card__number")?.textContent.trim();
    const item = episodes.get(episode);
    if (!item) continue;
    const status = card.querySelector(".tutorial-card__status");
    const title = card.querySelector(".tutorial-card__title");
    if (!title || !status) continue;
    card.href = `https://www.youtube.com/watch?v=${item.videoId}&list=${item.playlistId}`;
    card.hreflang = language;
    card.setAttribute("aria-label", `${title.textContent} · ${section.dataset.playLabel}`);
    status.lang = language;
    status.textContent = `YouTube · ${language.toUpperCase()}`;
  }
}

// Every card is usable before the request, offline, and on older servers.
if (typeof document !== "undefined" && config.homeTutorialsEnabled === true) void refreshTutorials().catch(() => {});
