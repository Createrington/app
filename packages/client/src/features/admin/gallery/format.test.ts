import { describe, expect, it } from "vitest";
import { apiPath, formatDimensions } from "@/features/admin/gallery/format";

describe("formatDimensions", () => {
  it("joins the width and height", () => {
    expect(formatDimensions(1920, 1080)).toBe("1920 x 1080");
  });

  it("gives nothing when either side is missing or zero", () => {
    expect(formatDimensions(null, 1080)).toBeNull();
    expect(formatDimensions(1920, null)).toBeNull();
    expect(formatDimensions(0, 1080)).toBeNull();
  });
});

describe("apiPath", () => {
  it("drops the leading slash so the api client can prefix it", () => {
    expect(apiPath("/api/gallery/submissions/4/original")).toBe(
      "api/gallery/submissions/4/original",
    );
  });

  it("leaves a relative path alone", () => {
    expect(apiPath("api/gallery/x")).toBe("api/gallery/x");
  });
});
