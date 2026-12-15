import { afterEach, describe, expect, it, vi } from "vitest";
import { youtubeLengthSeconds } from "@/lib/youtube-length";

afterEach(() => vi.unstubAllGlobals());

describe("youtubeLengthSeconds", () => {
  it("reads the length from the watch page", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => 'x{"lengthSeconds":"754","a":1}' })));
    expect(await youtubeLengthSeconds("jNQXAC9IVRw")).toBe(754);
  });

  it("returns null for a bad id without fetching, and when the page has no length or fails", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, text: async () => "<html></html>" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await youtubeLengthSeconds("../etc/passwd")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await youtubeLengthSeconds("jNQXAC9IVRw")).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await youtubeLengthSeconds("jNQXAC9IVRw")).toBeNull();
  });
});
