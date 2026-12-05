import { describe, expect, it } from "vitest";
import {
  launcherPlatformDisplay,
  launcherPlatformLabel,
} from "@/features/admin/launcher-platforms";

describe("launcherPlatformLabel", () => {
  it("names the platforms the launcher ships for", () => {
    expect(launcherPlatformLabel("windows-x86_64")).toBe("Windows");
    expect(launcherPlatformLabel("linux-x86_64")).toBe("Linux");
  });

  it("shows an unknown platform by its raw name", () => {
    expect(launcherPlatformLabel("darwin-aarch64")).toBe("darwin-aarch64");
  });
});

describe("launcherPlatformDisplay", () => {
  it("has no icon for an unknown platform", () => {
    expect(launcherPlatformDisplay("darwin-aarch64")).toBeUndefined();
  });
});
