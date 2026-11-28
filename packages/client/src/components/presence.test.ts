import { describe, expect, it } from "vitest";
import { PRESENCE_STYLES, presenceOf } from "@/components/presence";

describe("presenceOf", () => {
  it("is online for a running server", () => {
    expect(presenceOf({ online: true })).toBe("online");
  });

  it("is offline for a stopped server", () => {
    expect(presenceOf({ online: false, maintenance: null })).toBe("offline");
  });

  it("puts maintenance ahead of whether the server is up", () => {
    expect(presenceOf({ online: true, maintenance: true })).toBe("maintenance");
    expect(presenceOf({ online: false, maintenance: true })).toBe(
      "maintenance",
    );
  });
});

describe("PRESENCE_STYLES", () => {
  it("labels every presence for the badge", () => {
    expect(
      Object.fromEntries(
        Object.entries(PRESENCE_STYLES).map(([key, { label }]) => [key, label]),
      ),
    ).toEqual({
      online: "Online",
      maintenance: "Maintenance",
      offline: "Offline",
    });
  });
});
