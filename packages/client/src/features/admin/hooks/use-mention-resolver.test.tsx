import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { useMentionResolver } from "@/features/admin/hooks/use-mention-resolver";
import { fails } from "@/test/backend";
import { ADMIN, renderHookWith } from "@/test/render";

type Embeds = RouterOutput["admin"]["embeds"];

const CHANNELS: Embeds["channels"] = [
  {
    category: "community",
    categoryId: "10",
    channels: [{ name: "generalChat", id: "111" }],
  },
  {
    category: "staff",
    categoryId: "20",
    channels: [{ name: "modLog", id: "112" }],
  },
];

const ROLES: Embeds["roles"] = [{ name: "seniorModerator", id: "222" }];

describe("useMentionResolver", () => {
  it("names every channel and role by its title", async () => {
    const { result } = renderHookWith(() => useMentionResolver(), {
      answers: {
        "admin.embeds.channels": CHANNELS,
        "admin.embeds.roles": ROLES,
      },
      user: ADMIN,
    });

    await waitFor(() => expect(result.current.roles.size).toBe(1));
    await waitFor(() => expect(result.current.channels.size).toBe(2));
    expect(result.current.channels.get("111")).toBe("General Chat");
    expect(result.current.channels.get("112")).toBe("Mod Log");
    expect(result.current.roles.get("222")).toBe("Senior Moderator");
  });

  it("still names roles when the channels fail to load", async () => {
    const { result, backend } = renderHookWith(() => useMentionResolver(), {
      answers: {
        "admin.embeds.channels": fails("INTERNAL_SERVER_ERROR"),
        "admin.embeds.roles": ROLES,
      },
      user: ADMIN,
    });

    await waitFor(() => expect(result.current.roles.size).toBe(1));
    expect(backend.routes()).toContain("admin.embeds.channels");
    expect(result.current.channels.size).toBe(0);
  });
});
