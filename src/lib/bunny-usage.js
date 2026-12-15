import { connection } from "next/server";
import { bunnyConfigured } from "@/lib/bunny";
import { estimateBandwidthGb } from "@/lib/usage-pricing";

// How much of this deployment's Bunny library is used this month, for the Usage page. It reads the library
// named by this deployment's own BUNNY_STREAM_* settings, so every customer sees only their own.
//
//   storage    exact: the size of every video file in the library (or of the given videos)
//   watchTime  exact: seconds watched since the 1st, from Bunny's statistics
//   bandwidth  an estimate from watch time (Bunny does not report it per library with this key)

const API = "https://video.bunnycdn.com";
const PAGE = 100;
const MAX_PAGES = 50; // 5,000 videos
const MAX_VIDEOS = 60; // a marketplace creator's own videos looked up one by one

const headers = () => ({ AccessKey: process.env.BUNNY_STREAM_API_KEY, accept: "application/json" });
const lib = () => `${API}/library/${process.env.BUNNY_STREAM_LIBRARY_ID}`;

async function get(url) {
  const res = await fetch(url, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Bunny ${res.status}`);
  return res.json();
}

const sum = (chart) => Object.values(chart ?? {}).reduce((a, b) => a + (Number(b) || 0), 0);

function monthRange(now = new Date()) {
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return { from, to: now };
}

const statsUrl = (range, videoId) => {
  const q = new URLSearchParams({ dateFrom: range.from.toISOString(), dateTo: range.to.toISOString(), ...(videoId ? { videoGuid: videoId } : {}) });
  return `${lib()}/statistics?${q}`;
};

async function everyVideo() {
  const items = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await get(`${lib()}/videos?${new URLSearchParams({ page: String(page), itemsPerPage: String(PAGE) })}`);
    items.push(...(res.items ?? []));
    if (items.length >= (res.totalItems ?? 0) || !res.items?.length) break;
  }
  return items;
}

// videoIds: null = the whole library (an academy, which owns it). A list = just those videos (a creator
// on the marketplace, where the library is shared).
// Returns { ok: true, storageBytes, videoCount, watchSeconds, bandwidthGb, month } or { ok: false, reason }.
export async function bunnyUsage({ videoIds = null, streamMbps }) {
  await connection();
  if (!bunnyConfigured()) return { ok: false, reason: "not-configured" };
  const range = monthRange();
  try {
    let videos;
    let watchSeconds;
    if (videoIds === null) {
      const [items, stats] = await Promise.all([everyVideo(), get(statsUrl(range))]);
      videos = items;
      watchSeconds = sum(stats.watchTimeChart);
    } else {
      const ids = [...new Set(videoIds)].slice(0, MAX_VIDEOS);
      const found = await Promise.all(
        ids.map(async (id) => {
          try {
            const [video, stats] = await Promise.all([get(`${lib()}/videos/${encodeURIComponent(id)}`), get(statsUrl(range, id))]);
            return { video, seconds: sum(stats.watchTimeChart) };
          } catch {
            return null; // a video deleted on Bunny
          }
        })
      );
      const ok = found.filter(Boolean);
      videos = ok.map((f) => f.video);
      watchSeconds = ok.reduce((a, f) => a + f.seconds, 0);
    }
    const storageBytes = videos.reduce((a, v) => a + (Number(v.storageSize) || 0), 0);
    return {
      ok: true,
      storageBytes,
      videoCount: videos.length,
      watchSeconds,
      bandwidthGb: estimateBandwidthGb(watchSeconds, streamMbps),
      month: range.from,
    };
  } catch (error) {
    console.error("Could not read Bunny usage", error.message);
    return { ok: false, reason: "unavailable" };
  }
}
