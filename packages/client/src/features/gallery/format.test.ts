import { describe, expect, it } from "vitest";
import {
  altText,
  aspectRatio,
  creditName,
  type GalleryItem,
} from "@/features/gallery/format";

const SHOT: GalleryItem = {
  id: 1,
  caption: "Sunset over the docks",
  width: 1920,
  height: 1080,
  images: {
    full: "https://cdn.example/full.webp",
    thumb: "https://cdn.example/thumb.webp",
  },
  publishedAt: "2026-11-01T12:00:00.000Z",
  author: { minecraftUuid: "uuid-steve", minecraftUsername: "Steve" },
  credits: [],
};

describe("aspectRatio", () => {
  it("divides the width by the height", () => {
    expect(aspectRatio({ ...SHOT, width: 1000, height: 500 })).toBe(2);
  });

  it("falls back to widescreen when a dimension is missing", () => {
    expect(aspectRatio({ ...SHOT, width: null })).toBeCloseTo(16 / 9);
    expect(aspectRatio({ ...SHOT, height: 0 })).toBeCloseTo(16 / 9);
  });
});

describe("creditName", () => {
  it("names a player whose account is gone as an unknown player", () => {
    expect(creditName(SHOT.author)).toBe("Steve");
    expect(
      creditName({ minecraftUuid: "uuid-gone", minecraftUsername: null }),
    ).toBe("Unknown player");
  });
});

describe("altText", () => {
  it("joins the caption and the author", () => {
    expect(altText(SHOT)).toBe("Sunset over the docks, by Steve");
  });

  it("describes a screenshot without a caption by its author", () => {
    expect(altText({ ...SHOT, caption: null })).toBe("Screenshot by Steve");
  });
});
