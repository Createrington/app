import { describe, it, expect, vi, beforeEach } from "vitest";

const { entry, logAction, refreshPatterns } = vi.hoisted(() => ({
  entry: { find: vi.fn(), create: vi.fn(), update: vi.fn() },
  logAction: vi.fn(),
  refreshPatterns: vi.fn(),
}));

vi.mock("@/db", () => ({
  Q: { faq: { entry }, admin: { log: { action: { logAction } } } },
}));
vi.mock("@/services", () => ({
  Services: { FAQ_SERVICE: "discord.faqService" },
  getServiceSync: () => ({ refreshPatterns }),
}));
vi.mock("@/services/auth/admin-status/admin-status.service", () => ({
  adminStatusService: { isAdmin: vi.fn().mockResolvedValue(true) },
}));

import { faqRouter } from "@/trpc/routers/admin/faq";
import { adminContext } from "@/tests/helpers/trpc";

const caller = faqRouter.createCaller(adminContext());

const ENTRY = { title: "How to join", response: "Open a ticket" };

beforeEach(() => {
  vi.clearAllMocks();
  entry.find.mockResolvedValue({
    id: 1,
    matchMode: "regex",
    pattern: "how.*join",
    ...ENTRY,
  });
});

describe("admin.faq.create", () => {
  it("saves a regex entry and reloads the patterns", async () => {
    await caller.create({
      ...ENTRY,
      matchMode: "regex",
      pattern: "how.*(join|sign up)",
    });

    expect(entry.create).toHaveBeenCalledWith(
      expect.objectContaining({ pattern: "how.*(join|sign up)" }),
    );
    expect(refreshPatterns).toHaveBeenCalledTimes(1);
  });

  it("refuses a regex the matcher does not support", async () => {
    await expect(
      caller.create({ ...ENTRY, matchMode: "regex", pattern: "(?=how)join" }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("Invalid regex pattern"),
    });
    expect(entry.create).not.toHaveBeenCalled();
  });
});

describe("admin.faq.update", () => {
  it("refuses a regex the matcher does not support", async () => {
    await expect(
      caller.update({ id: 1, pattern: "(unclosed" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(entry.update).not.toHaveBeenCalled();
  });

  it("checks the stored pattern when only the mode switches to regex", async () => {
    entry.find.mockResolvedValue({
      id: 1,
      matchMode: "keywords",
      pattern: "(unclosed",
      ...ENTRY,
    });

    await expect(
      caller.update({ id: 1, matchMode: "regex" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(entry.update).not.toHaveBeenCalled();
  });
});
