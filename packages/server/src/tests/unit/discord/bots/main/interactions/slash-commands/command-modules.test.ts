import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.JWT_ACCESS_SECRET ??= "test-access-secret-".repeat(4);
});
import { isCommandModule } from "@/discord/bots/common/loaders/command-loader";
import {
  collectModuleFiles,
  importDefaultExport,
} from "@/discord/bots/common/loaders/module-files";

vi.mock("pg", async (importOriginal) => {
  const actual = await importOriginal<typeof import("pg")>();
  class Pool {
    query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    on = vi.fn();
    connect = vi.fn();
    end = vi.fn();
  }
  return { ...actual, default: { ...actual.default, Pool }, Pool };
});

const COMMANDS_PATH = path.resolve(
  import.meta.dirname,
  "../../../../../../../discord/bots/main/interactions/slash-commands",
);

const files = collectModuleFiles(COMMANDS_PATH, ".ts");

describe("slash command modules", () => {
  it("finds the command modules", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((file) => [path.relative(COMMANDS_PATH, file), file]))(
    "%s builds a command Discord accepts",
    async (_name, file) => {
      const command = await importDefaultExport(file);

      expect(isCommandModule(command)).toBe(true);
      if (isCommandModule(command)) {
        expect(() => command.data.toJSON()).not.toThrow();
      }
    },
  );
});
