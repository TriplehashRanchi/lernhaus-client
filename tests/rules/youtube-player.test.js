import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { buildYouTubePlayerPage } from "@/lib/youtube-player-page";

describe("the YouTube player page", () => {
  it("is made only for a real video id, with the site address put in safely", () => {
    expect(buildYouTubePlayerPage({ videoId: "jNQXAC9IVRw", origin: "https://example.test" })).toContain('ORIGIN="https://example.test"');
    for (const bad of ["", null, "short", "jNQXAC9IVRw\"></script>", "jNQXAC9IVRwx"]) expect(buildYouTubePlayerPage({ videoId: bad })).toBeNull();
    expect(buildYouTubePlayerPage({ videoId: "jNQXAC9IVRw", origin: "</script><script>alert(1)" })).not.toContain("</script><script>alert(1)");
  });

  it("keeps YouTube's own controls off and covers nothing", () => {
    const page = buildYouTubePlayerPage({ videoId: "jNQXAC9IVRw" });
    expect(page).toContain("controls: 0");
    expect(page).not.toMatch(/z-index/);
  });

  it("is the same file on the website and in the mobile app", () => {
    expect(fs.readFileSync("mobile/src/lib/youtubePlayerPage.js", "utf8")).toBe(fs.readFileSync("src/lib/youtube-player-page.js", "utf8"));
  });
});
