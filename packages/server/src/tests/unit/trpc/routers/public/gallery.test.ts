import { describe, it, expect, vi, beforeEach } from "vitest";

const { submission } = vi.hoisted(() => ({
  submission: {
    findAll: vi.fn(),
    count: vi.fn(),
    credit: { where: () => ({ orderBy: () => ({ all: async () => [] }) }) },
  },
}));

vi.mock("@/db", () => ({
  Q: {
    gallery: { submission },
    player: {
      where: () => ({
        all: async () => [
          { minecraftUuid: "uuid-steve", minecraftUsername: "Steve" },
        ],
      }),
    },
  },
}));

vi.mock("@/services/feature-flag", () => ({
  featureFlagService: { isEnabled: vi.fn().mockResolvedValue(true) },
  FeatureFlags: { gallery: "gallery" },
}));

vi.mock("@/services/storage/object-storage.service", () => ({
  objectStorage: { publicUrl: (key: string) => `https://cdn.example/${key}` },
}));

vi.mock("@/trpc/middleware/rate-limit", async () => {
  const { middleware } =
    await vi.importActual<typeof import("@/trpc/trpc")>("@/trpc/trpc");
  return { createRateLimit: () => middleware(({ next }) => next()) };
});

import { publicGalleryRouter } from "@/trpc/routers/public/gallery";
import { testContext } from "@/tests/helpers/trpc";

const caller = publicGalleryRouter.createCaller(testContext());

const SUBMITTED = new Date("2026-11-20T12:00:00.000Z");
const APPROVED = new Date("2026-11-24T09:00:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
  submission.findAll.mockResolvedValue([
    {
      id: 7,
      caption: "Harbour at dusk",
      width: 1600,
      height: 900,
      fullKey: "gallery/7/full.webp",
      thumbKey: "gallery/7/thumb.webp",
      playerMinecraftUuid: "uuid-steve",
      createdAt: SUBMITTED,
      reviewedAt: APPROVED,
    },
  ]);
  submission.count.mockResolvedValue(1);
});

describe("public.gallery.list", () => {
  it("dates each screenshot by when the player submitted it", async () => {
    const { items } = await caller.list({ page: 0, limit: 24 });

    expect(items).toEqual([
      expect.objectContaining({ id: 7, submittedAt: SUBMITTED }),
    ]);
  });

  it("lists the newest submission first", async () => {
    await caller.list({ page: 0, limit: 24 });

    expect(submission.findAll).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ orderBy: "createdAt", orderDirection: "desc" }),
    );
  });
});
