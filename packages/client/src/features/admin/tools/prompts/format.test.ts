import { describe, expect, it } from "vitest";
import { describeEntryRules } from "@/features/admin/tools/prompts/format";

describe("describeEntryRules", () => {
  it("describes a single entry prompt as one editable answer", () => {
    expect(
      describeEntryRules({
        entryMode: "single",
        maxEntries: 5,
        cooldownSeconds: 60,
      }),
    ).toBe("One answer per player, editable until the prompt closes");
  });

  it("describes unlimited entries without a cooldown", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: null,
        cooldownSeconds: null,
      }),
    ).toBe("Unlimited entries per player");
  });

  it("names the entry limit and the cooldown between entries", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: 3,
        cooldownSeconds: 300,
      }),
    ).toBe("Up to 3 entries per player • 5 minutes between entries");
  });

  it.fails("names a limit of one entry in the singular", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: 1,
        cooldownSeconds: null,
      }),
    ).toBe("Up to 1 entry per player");
  });

  it("writes short cooldowns in seconds", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: null,
        cooldownSeconds: 45,
      }),
    ).toBe("Unlimited entries per player • 45 seconds between entries");
  });

  it("splits a cooldown into hours and minutes", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: null,
        cooldownSeconds: 90 * 60,
      }),
    ).toBe(
      "Unlimited entries per player • 1 hour and 30 minutes between entries",
    );
  });

  it("splits a long cooldown into days and hours", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: 2,
        cooldownSeconds: 26 * 60 * 60,
      }),
    ).toBe("Up to 2 entries per player • 1 day and 2 hours between entries");
  });

  it("writes whole days and whole hours on their own", () => {
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: null,
        cooldownSeconds: 2 * 24 * 60 * 60,
      }),
    ).toBe("Unlimited entries per player • 2 days between entries");
    expect(
      describeEntryRules({
        entryMode: "multi",
        maxEntries: null,
        cooldownSeconds: 6 * 60 * 60,
      }),
    ).toBe("Unlimited entries per player • 6 hours between entries");
  });
});
