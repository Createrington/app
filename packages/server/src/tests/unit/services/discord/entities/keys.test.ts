import { describe, it, expect } from "vitest";
import {
  cleanChannelName,
  keyEntities,
  toCamelCase,
} from "@/services/discord/entities/keys";

describe("toCamelCase", () => {
  it.each([
    ["admin-chat", "adminChat"],
    ["Cogs & Steam", "cogsAndSteam"],
    ["📝┃chat", "chat"],
    ["Admin", "admin"],
  ])("turns %s into %s", (name, key) => {
    expect(toCamelCase(name)).toBe(key);
  });
});

describe("cleanChannelName", () => {
  it("strips the live count from a server stats channel", () => {
    expect(cleanChannelName("members: 150", "serverStats")).toBe("members");
  });

  it("leaves channels in other categories alone", () => {
    expect(cleanChannelName("rule-1", "info")).toBe("rule-1");
  });
});

describe("keyEntities", () => {
  it("maps each entity to its key", () => {
    expect(
      keyEntities("Role", [
        { id: "1", name: "Admin" },
        { id: "2", name: "Cogs & Steam" },
      ]),
    ).toEqual({ admin: "1", cogsAndSteam: "2" });
  });

  it("refuses two entities with the same key and names both", () => {
    expect(() =>
      keyEntities("Role", [
        { id: "1", name: "Admin" },
        { id: "2", name: "ADMIN 🛡" },
      ]),
    ).toThrow(
      'Role "ADMIN 🛡" (2) and "Admin" (1) both give the key "admin". Rename one of them in Discord.',
    );
  });

  it("refuses a name made only of emoji", () => {
    expect(() => keyEntities("Role", [{ id: "1", name: "🎉🎉" }])).toThrow(
      'gives the key ""',
    );
  });

  it("refuses a name that starts with a digit", () => {
    expect(() => keyEntities("Role", [{ id: "1", name: "1st place" }])).toThrow(
      'gives the key "1stPlace"',
    );
  });

  it("builds channel keys with the given key function", () => {
    expect(
      keyEntities("Channel", [{ id: "9", name: "bots: 2" }], (name) =>
        toCamelCase(cleanChannelName(name, "serverStats")),
      ),
    ).toEqual({ bots: "9" });
  });
});
