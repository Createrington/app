import { describe, expect, it } from "vitest";
import {
  modpackFormError,
  workshopFormError,
} from "@/features/admin/workshop/validation";

const VALID = {
  maxMods: "3",
  maxUpvotes: "5",
  basePackId: "",
  forumChannelId: "",
};

describe("workshopFormError", () => {
  it("accepts a form with sensible limits and no optional ids", () => {
    expect(workshopFormError(VALID)).toBeNull();
  });

  it("requires a slug of lowercase letters, numbers and hyphens when one is asked for", () => {
    expect(workshopFormError({ ...VALID, slug: "  " })).toBe(
      "Slug is required",
    );
    expect(workshopFormError({ ...VALID, slug: "Create Season" })).toBe(
      "Slug may only contain lowercase letters, numbers, and hyphens",
    );
    expect(
      workshopFormError({ ...VALID, slug: " create-season-2 " }),
    ).toBeNull();
  });

  it("keeps suggestions per player between 1 and 25", () => {
    const error = "Suggestions per player must be between 1 and 25";
    expect(workshopFormError({ ...VALID, maxMods: "0" })).toBe(error);
    expect(workshopFormError({ ...VALID, maxMods: "26" })).toBe(error);
    expect(workshopFormError({ ...VALID, maxMods: "2.5" })).toBe(error);
    expect(workshopFormError({ ...VALID, maxMods: "25" })).toBeNull();
  });

  it("keeps upvotes per player between 1 and 100", () => {
    const error = "Upvotes per player must be between 1 and 100";
    expect(workshopFormError({ ...VALID, maxUpvotes: "0" })).toBe(error);
    expect(workshopFormError({ ...VALID, maxUpvotes: "101" })).toBe(error);
    expect(workshopFormError({ ...VALID, maxUpvotes: "100" })).toBeNull();
  });

  it("wants a positive whole base modpack id when one is given", () => {
    const error = "Base modpack ID must be a positive number";
    expect(workshopFormError({ ...VALID, basePackId: "-4" })).toBe(error);
    expect(workshopFormError({ ...VALID, basePackId: "abc" })).toBe(error);
    expect(workshopFormError({ ...VALID, basePackId: " 1234 " })).toBeNull();
  });

  it("checks the published modpack id the same way as the modpack form", () => {
    expect(workshopFormError({ ...VALID, publishedPackId: "0" })).toBe(
      "Published modpack project ID must be a positive number",
    );
  });

  it("wants a discord snowflake for the forum channel", () => {
    expect(workshopFormError({ ...VALID, forumChannelId: "12345" })).toBe(
      "Discord forum channel ID must be a 17-20 digit number",
    );
    expect(
      workshopFormError({ ...VALID, forumChannelId: "123456789012345678" }),
    ).toBeNull();
  });

  it("reports the first problem in form order", () => {
    expect(
      workshopFormError({
        ...VALID,
        slug: "",
        maxMods: "0",
        forumChannelId: "1",
      }),
    ).toBe("Slug is required");
  });
});

describe("modpackFormError", () => {
  it("accepts empty optional fields", () => {
    expect(modpackFormError("")).toBeNull();
    expect(modpackFormError("  ", "", "")).toBeNull();
  });

  it("wants a positive whole project id", () => {
    expect(modpackFormError("1.5")).toBe(
      "Published modpack project ID must be a positive number",
    );
    expect(modpackFormError("925200")).toBeNull();
  });

  it("wants http links for the title image and icon", () => {
    expect(modpackFormError("", "ftp://cdn.example/title.png")).toBe(
      "Title image URL must start with http:// or https://",
    );
    expect(modpackFormError("", "", "cdn.example/icon.png")).toBe(
      "Icon URL must start with http:// or https://",
    );
    expect(
      modpackFormError(
        "",
        "https://cdn.example/title.png",
        "http://cdn.example/icon.png",
      ),
    ).toBeNull();
  });
});
