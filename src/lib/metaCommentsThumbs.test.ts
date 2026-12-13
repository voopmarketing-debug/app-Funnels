import { afterEach, describe, expect, it, vi } from "vitest";
import { freshPostThumbnails } from "./metaComments";

function mockFetch(handler: (url: URL) => { status?: number; body: unknown }) {
  const fn = vi.fn(async (input: URL | string) => {
    const { status = 200, body } = handler(new URL(String(input)));
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("freshPostThumbnails", () => {
  it("asks Meta again for each saved post and uses the video thumbnail for videos", async () => {
    const fetchMock = mockFetch((url) => {
      const id = url.pathname.split("/").pop();
      if (id === "fb1") return { body: { full_picture: "https://cdn.example/fb1.jpg" } };
      if (id === "ig1") return { body: { media_type: "IMAGE", media_url: "https://cdn.example/ig1.jpg" } };
      if (id === "ig2") return { body: { media_type: "VIDEO", media_url: "https://cdn.example/video.mp4", thumbnail_url: "https://cdn.example/ig2.jpg" } };
      return { status: 400, body: { error: { message: "gone", code: 100 } } };
    });
    const found = await freshPostThumbnails({
      pageToken: "t",
      targets: [
        { id: "fb1", network: "facebook" },
        { id: "ig1", network: "instagram" },
        { id: "ig2", network: "instagram" },
        { id: "ig2", network: "instagram" },
        { id: "gone", network: "instagram" },
      ],
    });
    expect(found.get("fb1")).toBe("https://cdn.example/fb1.jpg");
    expect(found.get("ig1")).toBe("https://cdn.example/ig1.jpg");
    expect(found.get("ig2")).toBe("https://cdn.example/ig2.jpg");
    expect(found.has("gone")).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("ignores links that are not https", async () => {
    mockFetch(() => ({ body: { full_picture: "http://cdn.example/x.jpg" } }));
    const found = await freshPostThumbnails({ pageToken: "t", targets: [{ id: "fb1", network: "facebook" }] });
    expect(found.size).toBe(0);
  });
});
