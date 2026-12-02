import { describe, it, expect, vi } from "vitest";
import { ChannelType, Collection } from "discord.js";

interface FakeManager {
  fetch: () => Promise<void>;
  cache: unknown;
}

const { guild } = vi.hoisted(() => {
  const guild: { roles: FakeManager; channels: FakeManager } = {
    roles: { fetch: async () => {}, cache: null },
    channels: { fetch: async () => {}, cache: null },
  };
  return { guild };
});

vi.mock("@/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config")>();
  const { app } = actual.default;
  return {
    ...actual,
    default: {
      ...actual.default,
      app: {
        ...app,
        auth: {
          ...app.auth,
          accessToken: {
            ...app.auth.accessToken,
            secret: "test-access-secret",
          },
        },
      },
    },
  };
});
vi.mock("@/db", () => ({
  Q: { admin: { log: { action: { logAction: vi.fn() } } } },
}));
vi.mock("@/services/auth/admin-status/admin-status.service", () => ({
  adminStatusService: { isAdmin: vi.fn(async () => true) },
}));
vi.mock("@/services", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services")>()),
  getService: async () => ({ guilds: { fetch: async () => guild } }),
}));

import { TRPCError } from "@trpc/server";
import { adminRouter } from "@/trpc/routers/admin";
import { adminContext } from "@/tests/helpers/trpc";

function role(id: string, name: string, position: number) {
  return [id, { id, name, position, managed: false }] as const;
}

describe("admin.refetchDiscordEntities", () => {
  it("answers CONFLICT with the rename hint when two roles share a key", async () => {
    guild.roles.cache = new Collection([
      role("1", "new role", 2),
      role("2", "New Role", 1),
    ]);
    guild.channels.cache = new Collection([
      ["9", { id: "9", name: "Info", type: ChannelType.GuildCategory }],
    ]);

    const error = await adminRouter
      .createCaller(adminContext())
      .refetchDiscordEntities()
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(TRPCError);
    expect(error).toMatchObject({
      code: "CONFLICT",
      message:
        'Role "New Role" (2) and "new role" (1) both give the key "newRole". Rename one of them in Discord.',
    });
  });
});
