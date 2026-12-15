// The length of a YouTube video in seconds, read from its public watch page (the Data API would need a key).
// Returns null when it cannot be found: the lesson then simply shows no length. The id must be a real 11-character
// YouTube id, so nothing else can be fetched through this.
const ID = /^[A-Za-z0-9_-]{11}$/;

export async function youtubeLengthSeconds(videoId) {
  if (!ID.test(String(videoId ?? ""))) return null;
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: { "Accept-Language": "en-US,en;q=0.9", Cookie: "CONSENT=YES+1; SOCS=CAI", "User-Agent": "Mozilla/5.0 (compatible; lesson-length)" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m = /"lengthSeconds":"(\d{1,6})"/.exec(html);
    const seconds = m ? Number(m[1]) : 0;
    return seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
}
