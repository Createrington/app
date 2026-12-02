import { describe, it, expect, vi, beforeEach } from "vitest";

const { send, findAll, fields } = vi.hoisted(() => ({
  send: vi.fn(),
  findAll: vi.fn(),
  fields: [] as Array<{ name: string; value: string }>,
}));

vi.mock("@/db", () => ({
  Q: { player: { findAll } },
}));

vi.mock("@/discord/constants", () => ({
  Discord: {
    Messages: { send },
    Channels: { railsNSails: { NOTIFICATIONS: "notifications-1" } },
    Roles: { RAILSNSAILSNOTIFICATIONS: "role-crash" },
  },
}));

vi.mock("@/discord/embeds", () => {
  const embed = {
    title: () => embed,
    color: () => embed,
    field: (name: string, value: string) => {
      fields.push({ name, value });
      return embed;
    },
    footer: () => embed,
    timestamp: () => embed,
    build: () => ({}),
  };
  return { createEmbed: () => embed };
});

vi.mock("@/discord/embeds/colors", () => ({
  EmbedColors: { Warning: 0 },
}));

import { TrainsController } from "@/app/features/mod/trains/trains.controller";
import { TrainCrashBodySchema } from "@/app/features/mod/trains/trains.schemas";
import { fakeReq, fakeRes } from "@/tests/helpers/http";

describe("TrainsController.reportCrash", () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ id: "message-1" });
    findAll.mockReset().mockResolvedValue([]);
    fields.length = 0;
  });

  const report = (body: Record<string, unknown>) =>
    TrainsController.reportCrash(
      fakeReq(),
      fakeRes({ validated: { params: {}, query: {}, body } }),
    );

  const fieldValue = (name: string) =>
    fields.find((field) => field.name === name)?.value;

  it("pings the train-crash role it mentions", async () => {
    const res = fakeRes({
      validated: {
        params: {},
        query: {},
        body: { trainId: "train-1", trainName: "Express" },
      },
    });

    await TrainsController.reportCrash(fakeReq(), res);

    expect(send).toHaveBeenCalledOnce();
    const [message] = send.mock.calls[0];
    expect(message.content).toContain("<@&role-crash>");
    expect(message.allowedMentions).toEqual({ roles: ["role-crash"] });
  });

  it("escapes markdown in the train name so a masked link stays plain text", async () => {
    await report({
      trainId: "train-1",
      trainName: "[Claim reward](https://evil.example)",
    });

    expect(fieldValue("Train")).toBe("\\[Claim reward](https://evil.example)");
  });

  it("shows the train id when the name is only whitespace", async () => {
    const body = TrainCrashBodySchema.parse({
      trainId: "train-1",
      trainName: "   ",
    });

    await report(body);

    expect(fieldValue("Train")).toBe("train-1");
  });

  it("keeps a long passenger list inside the field limit and counts the rest", async () => {
    const passengers = Array.from({ length: 64 }, (_, index) => ({
      uuid: `00000000-0000-0000-0000-${String(index).padStart(12, "0")}`,
      isDriver: false,
    }));
    findAll.mockResolvedValue(
      passengers.map((passenger, index) => ({
        minecraftUuid: passenger.uuid,
        minecraftUsername: `rider_number_${index}`,
        discordId: `1234567890123456${String(index).padStart(2, "0")}`,
      })),
    );

    await report({ trainId: "train-1", trainName: "Express", passengers });

    const value = fieldValue("Passengers") ?? "";
    expect(value.length).toBeLessThanOrEqual(1024);
    expect(value).toMatch(/, and \d+ more$/);
    expect(value).toContain("rider\\_number\\_0 (<@123456789012345600>)");
  });
});
