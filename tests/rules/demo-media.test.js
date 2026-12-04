import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";

// A pretend list of uploaded samples, so the test does not depend on what has really been uploaded.
vi.mock("@/lib/demo/sample-media.json", () => ({
  default: {
    videos: { intro: { id: "vid-1", durationSec: 90 } },
    files: { guide: { key: "demo-samples/guide.pdf", name: "guide.pdf", size: 10, mime: "application/pdf", bucket: "private" } },
  },
}));

// Records what would be sent to R2 instead of sending it.
const send = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...(await original()),
  S3Client: class {
    send = send;
  },
}));
vi.mock("next/server", async (original) => ({ ...(await original()), connection: async () => {} }));

import { isProtectedKey, isProtectedVideo, sampleFile, sampleVideo, withoutProtectedKeys } from "@/lib/demo/media";
import { deletePrivate, deletePublicUrls } from "@/lib/r2";
import { deleteVideo } from "@/lib/bunny";

const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));

beforeEach(() => {
  send.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  process.env.R2_PUBLIC_URL = "https://cdn.example.com";
  process.env.BUNNY_STREAM_LIBRARY_ID = "lib";
  process.env.BUNNY_STREAM_API_KEY = "key";
  process.env.BUNNY_STREAM_TOKEN_KEY = "token";
});
afterAll(() => db.$disconnect());

const sentKeys = () => send.mock.calls.flatMap(([command]) => command.input.Delete.Objects.map((o) => o.Key));

describe("protected sample media", () => {
  it("treats every key under demo-samples/ as protected", () => {
    expect(isProtectedKey("demo-samples/a.pdf")).toBe(true);
    expect(isProtectedKey("user/a.pdf")).toBe(false);
    expect(isProtectedKey(null)).toBe(false);
  });

  it("drops protected and empty keys from a list", () => {
    expect(withoutProtectedKeys(["demo-samples/a", "x/b", null])).toEqual(["x/b"]);
  });

  it("looks samples up by name", () => {
    expect(sampleVideo("intro")).toEqual({ id: "vid-1", durationSec: 90 });
    expect(sampleVideo("nope")).toBeNull();
    expect(sampleFile("guide").key).toBe("demo-samples/guide.pdf");
    expect(sampleFile("nope")).toBeNull();
    expect(isProtectedVideo("vid-1")).toBe(true);
    expect(isProtectedVideo("other")).toBe(false);
    expect(isProtectedVideo(null)).toBe(false);
  });

  it("never deletes a protected video on Bunny, but still deletes anyone else's", async () => {
    await deleteVideo("vid-1");
    expect(fetchMock).not.toHaveBeenCalled();
    await deleteVideo("someone-elses");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain("/videos/someone-elses");
  });

  it("never deletes protected private files on R2, but still deletes anyone else's", async () => {
    await deletePrivate(["demo-samples/guide.pdf"]);
    expect(send).not.toHaveBeenCalled();
    await deletePrivate(["demo-samples/guide.pdf", "lessons/a.pdf"]);
    expect(sentKeys()).toEqual(["lessons/a.pdf"]);
  });

  it("never deletes protected public files on R2, but still deletes anyone else's", async () => {
    await deletePublicUrls(["https://cdn.example.com/demo-samples/cover.png"]);
    expect(send).not.toHaveBeenCalled();
    await deletePublicUrls(["https://cdn.example.com/demo-samples/cover.png", "https://cdn.example.com/covers/a.png"]);
    expect(sentKeys()).toEqual(["covers/a.png"]);
  });
});
