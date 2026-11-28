import { describe, expect, it } from "vitest";
import {
  changelogStats,
  classifyEntry,
  filterSections,
  packageNames,
  parseChangelog,
  rangeBump,
  shortPkg,
  versionBump,
  type ChangelogSection,
} from "@/features/admin/changelog/parse";

const RAW = [
  "# Changelog",
  "",
  "## v1.4.0 (2026-11-20)",
  "",
  "### @createrington/server (1.3.2 → 1.4.0)",
  "- Add launcher update size",
  "- Fix ban expiry",
  "",
  "### @createrington/client (1.2.0 -> 1.2.1)",
  "- [security] Tighten cookie scope",
  "",
  "## v1.3.1 (2026-11-10)",
  "",
  "### @createrington/server",
  "- Remove dead route",
  "stray line",
].join("\n");

describe("parseChangelog", () => {
  it("groups items under their release and package", () => {
    const sections = parseChangelog(RAW);

    expect(sections).toEqual([
      {
        version: "v1.4.0",
        date: "2026-11-20",
        entries: [
          {
            name: "@createrington/server",
            versionRange: "1.3.2 → 1.4.0",
            items: ["Add launcher update size", "Fix ban expiry"],
          },
          {
            name: "@createrington/client",
            versionRange: "1.2.0 -> 1.2.1",
            items: ["[security] Tighten cookie scope"],
          },
        ],
      },
      {
        version: "v1.3.1",
        date: "2026-11-10",
        entries: [
          {
            name: "@createrington/server",
            versionRange: "",
            items: ["Remove dead route"],
          },
        ],
      },
    ]);
  });

  it("ignores packages and items before the first release heading", () => {
    expect(parseChangelog("### pkg\n- orphan\n")).toEqual([]);
  });
});

describe("classifyEntry", () => {
  it("uses a known tag and strips it", () => {
    expect(classifyEntry("[Security] Rotate keys")).toEqual({
      kind: "security",
      text: "Rotate keys",
    });
  });

  it("falls back to the verb when the tag is unknown", () => {
    expect(classifyEntry("[misc] Fix the thing")).toEqual({
      kind: "fix",
      text: "Fix the thing",
    });
  });

  it.each([
    ["Add a page", "add"],
    ["Fixes a crash", "fix"],
    ["Drop old table", "remove"],
    ["Migrate to drizzle", "refactor"],
    ["Polish the header", "tweak"],
    ["Validate input", "security"],
    ["Bump version", "change"],
  ] as const)("reads %s as %s", (raw, kind) => {
    expect(classifyEntry(raw)).toEqual({ kind, text: raw });
  });
});

describe("rangeBump", () => {
  it.each([
    ["", "patch"],
    ["new", "new"],
    ["1.2.3 → 2.0.0", "major"],
    ["1.2.3 -> 1.3.0", "minor"],
    ["1.2.3 → 1.2.4", "patch"],
    ["something else", "patch"],
  ] as const)("reads %j as %s", (range, bump) => {
    expect(rangeBump(range)).toBe(bump);
  });
});

describe("versionBump", () => {
  it.each([
    ["v2.0.0", "major"],
    ["v1.4.0", "minor"],
    ["v1.4.2", "patch"],
    ["nonsense", "patch"],
  ] as const)("reads %s as %s", (version, bump) => {
    expect(versionBump(version)).toBe(bump);
  });
});

describe("shortPkg", () => {
  it("drops the scope of an own package", () => {
    expect(shortPkg("@createrington/server")).toBe("server");
  });

  it("lowercases any other name", () => {
    expect(shortPkg("Launcher")).toBe("launcher");
  });
});

describe("packageNames", () => {
  it("lists each package once in the order it first appears", () => {
    expect(packageNames(parseChangelog(RAW))).toEqual([
      "@createrington/server",
      "@createrington/client",
    ]);
  });
});

describe("filterSections", () => {
  const sections: ChangelogSection[] = parseChangelog(RAW);

  it("keeps everything with no filters", () => {
    expect(
      filterSections(sections, { packageName: "all", bump: "all", search: "" }),
    ).toEqual(sections);
  });

  it("keeps only the chosen package and drops releases without it", () => {
    const result = filterSections(sections, {
      packageName: "@createrington/client",
      bump: "all",
      search: "",
    });

    expect(result.map((s) => s.version)).toEqual(["v1.4.0"]);
    expect(result[0].entries.map((e) => e.name)).toEqual([
      "@createrington/client",
    ]);
  });

  it("matches items case-insensitively and drops empty packages", () => {
    const result = filterSections(sections, {
      packageName: "all",
      bump: "all",
      search: "BAN",
    });

    expect(result).toHaveLength(1);
    expect(result[0].entries).toEqual([
      {
        name: "@createrington/server",
        versionRange: "1.3.2 → 1.4.0",
        items: ["Fix ban expiry"],
      },
    ]);
  });

  it("ignores spaces around the search", () => {
    expect(
      filterSections(sections, {
        packageName: "all",
        bump: "all",
        search: "  ban ",
      }),
    ).toEqual(
      filterSections(sections, {
        packageName: "all",
        bump: "all",
        search: "ban",
      }),
    );
  });

  it("keeps only releases of the chosen bump", () => {
    expect(
      filterSections(sections, {
        packageName: "all",
        bump: "patch",
        search: "",
      }).map((s) => s.version),
    ).toEqual(["v1.3.1"]);
  });
});

describe("changelogStats", () => {
  it("counts items, additions, fixes and releases", () => {
    expect(changelogStats(parseChangelog(RAW))).toEqual({
      total: 4,
      adds: 1,
      fixes: 1,
      releases: 2,
    });
  });
});
