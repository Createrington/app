import { describe, expect, it } from "vitest";
import {
  categoryOptions,
  dependencyIsCovered,
  environmentTitle,
  formatDownloads,
  isHttpUrl,
  liveTitle,
  loaderName,
  MOD_STATUS_STYLES,
  modCredit,
  modInitials,
  projectCategories,
  projectKindLabel,
} from "@/features/workshop/format";

describe("loaderName", () => {
  it("names the known CurseForge loaders", () => {
    expect(loaderName(1)).toBe("Forge");
    expect(loaderName(6)).toBe("NeoForge");
  });

  it("falls back to the raw number for an unknown loader", () => {
    expect(loaderName(99)).toBe("Loader 99");
  });
});

describe("formatDownloads", () => {
  it("keeps small counts as they are", () => {
    expect(formatDownloads(0)).toBe("0");
    expect(formatDownloads(999)).toBe("999");
  });

  it("shortens thousands, millions and billions to one decimal", () => {
    expect(formatDownloads(1_000)).toBe("1.0K");
    expect(formatDownloads(12_345)).toBe("12.3K");
    expect(formatDownloads(2_500_000)).toBe("2.5M");
    expect(formatDownloads(3_100_000_000)).toBe("3.1B");
  });
});

describe("isHttpUrl", () => {
  it("accepts http and https links in any case", () => {
    expect(isHttpUrl("https://example.com")).toBe(true);
    expect(isHttpUrl("HTTP://example.com")).toBe(true);
  });

  it("refuses empty values and other schemes", () => {
    expect(isHttpUrl(null)).toBe(false);
    expect(isHttpUrl(undefined)).toBe(false);
    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("ftp://example.com")).toBe(false);
  });
});

describe("modInitials", () => {
  it("takes the first letter of the first two words", () => {
    expect(modInitials("create aeronautics")).toBe("CA");
    expect(modInitials("Just Enough Items")).toBe("JE");
  });

  it("skips punctuation at the start of a word", () => {
    expect(modInitials("(Create) Steam 'n' Rails")).toBe("CS");
  });

  it("gives a question mark when no letter is left", () => {
    expect(modInitials("!!! ???")).toBe("?");
    expect(modInitials("")).toBe("?");
  });
});

describe("projectCategories", () => {
  it("reads the category names from the CurseForge payload", () => {
    expect(
      projectCategories([{ name: "Technology" }, { name: "Storage" }]),
    ).toEqual(["Technology", "Storage"]);
  });

  it("drops entries without a name and anything that is not a list", () => {
    expect(projectCategories([{ id: 1 }, null, { name: "Magic" }])).toEqual([
      "Magic",
    ]);
    expect(projectCategories(null)).toEqual([]);
    expect(projectCategories({ name: "Magic" })).toEqual([]);
  });
});

describe("categoryOptions", () => {
  it("puts an all-categories option before the categories", () => {
    expect(categoryOptions(["Magic"])).toEqual([
      { value: "all", label: "All categories" },
      { value: "Magic", label: "Magic" },
    ]);
  });
});

describe("projectKindLabel", () => {
  it("says nothing for a mod and names any other class", () => {
    expect(projectKindLabel(6)).toBeNull();
    expect(projectKindLabel(12)).toBe("Resource pack");
    expect(projectKindLabel(1)).toBe("Class 1");
  });
});

describe("modCredit", () => {
  it("credits the submitter, or a player when the name is gone", () => {
    expect(modCredit("Steve")).toEqual({
      verb: "Suggested by",
      name: "Steve",
    });
    expect(modCredit(null).name).toBe("a player");
  });
});

describe("MOD_STATUS_STYLES", () => {
  it("gives every status a long and a table label", () => {
    expect(MOD_STATUS_STYLES.in_pack).toMatchObject({
      label: "In the pack",
      tableLabel: "In pack",
    });
    expect(MOD_STATUS_STYLES.rejected.tableLabel).toBe("Ruled out");
  });
});

describe("liveTitle", () => {
  it("names the version a mod in the pack went live in", () => {
    expect(liveTitle({ status: "in_pack", liveInVersion: "1.4.0" })).toBe(
      "Live since 1.4.0",
    );
  });

  it("gives nothing without a version or outside the pack", () => {
    expect(liveTitle({ status: "in_pack", liveInVersion: null })).toBe(
      undefined,
    );
    expect(liveTitle({ status: "testing", liveInVersion: "1.4.0" })).toBe(
      undefined,
    );
  });
});

describe("environmentTitle", () => {
  it("explains an unclassified mod whatever the source", () => {
    expect(environmentTitle("unspecified", "manual")).toBe(
      "Not classified yet, treated as Client & Server",
    );
  });

  it("names where a classification came from", () => {
    expect(environmentTitle("client", "manual")).toBe("Set manually");
    expect(environmentTitle("both", "manifest")).toBe(
      "From CurseForge, confirmed by the published pack",
    );
    expect(environmentTitle("server", "cf_flag")).toBe(
      "From CurseForge, author-assigned and unverified",
    );
    expect(environmentTitle("server", null)).toBe("Source unknown");
  });
});

describe("dependencyIsCovered", () => {
  it("counts a dependency in the pack or coming next update as covered", () => {
    expect(dependencyIsCovered("published")).toBe(true);
    expect(dependencyIsCovered("staged")).toBe(true);
    expect(dependencyIsCovered("in_review")).toBe(false);
    expect(dependencyIsCovered("missing")).toBe(false);
  });
});
