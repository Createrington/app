import { describe, expect, it } from "vitest";
import {
  isModTab,
  isStageTab,
  isWorkshopTabId,
  tabGroup,
} from "@/features/admin/workshop/workshop-admin-detail/tabs";

describe("isWorkshopTabId", () => {
  it("knows every mod and standalone tab", () => {
    expect(isWorkshopTabId("review")).toBe(true);
    expect(isWorkshopTabId("in-pack")).toBe(true);
    expect(isWorkshopTabId("releases")).toBe(true);
  });

  it("refuses an unknown or missing tab from the url", () => {
    expect(isWorkshopTabId("mods")).toBe(false);
    expect(isWorkshopTabId("bogus")).toBe(false);
    expect(isWorkshopTabId(null)).toBe(false);
  });
});

describe("tabGroup", () => {
  it("puts every mod tab under mods", () => {
    expect(tabGroup("review")).toBe("mods");
    expect(tabGroup("all")).toBe("mods");
    expect(isModTab("next-update")).toBe(true);
  });

  it("keeps standalone tabs as their own group", () => {
    expect(tabGroup("issues")).toBe("issues");
    expect(isModTab("activity")).toBe(false);
  });
});

describe("isStageTab", () => {
  it("treats the review stages as stage tabs, not the pack or all views", () => {
    expect(isStageTab("testing")).toBe(true);
    expect(isStageTab("ruled-out")).toBe(true);
    expect(isStageTab("in-pack")).toBe(false);
    expect(isStageTab("all")).toBe(false);
  });
});
