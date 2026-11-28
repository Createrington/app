import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AdminGallery } from "@/features/admin/gallery/AdminGallery";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Flags = RouterOutput["admin"]["features"]["list"];
type GalleryList = RouterOutput["admin"]["gallery"]["list"];
type GalleryItem = GalleryList["items"][number];
type Detail = RouterOutput["admin"]["gallery"]["get"];

function flags(enabled: boolean): Flags {
  return [
    {
      name: "gallery",
      enabled,
      description: null,
      createdAt: "2026-10-01T10:00:00.000Z",
      updatedAt: "2026-10-01T10:00:00.000Z",
    },
  ];
}

function item(id: number, caption: string): GalleryItem {
  return {
    id,
    status: "pending",
    caption,
    width: 1920,
    height: 1080,
    originalBytes: 2_048_000,
    originalContentType: "image/png",
    sourceChannelId: "500",
    sourceMessageId: String(600 + id),
    createdAt: "2026-11-27T10:00:00.000Z",
    reviewedAt: null,
    reviewedBy: null,
    rejectNote: null,
    rewardAmount: null,
    announcementUrl: null,
    author: {
      minecraftUuid: "11111111-1111-4111-8111-111111111111",
      minecraftUsername: "Steve",
      discordId: "100",
    },
    credits: [],
    images: null,
    originalUrl: null,
  };
}

const QUEUE = [item(1, "Sky island"), item(2, "Train station")];

function queue(items: GalleryItem[]): GalleryList {
  return {
    items,
    pagination: { page: 0, limit: 50, total: items.length, totalPages: 1 },
    counts: { pending: items.length, approved: 12, rejected: 3, withdrawn: 1 },
  };
}

function detail(input: RouterInput["admin"]["gallery"]["get"]): Detail {
  const found = QUEUE.find((entry) => entry.id === input.id) ?? QUEUE[0];
  return {
    ...found,
    reward: {
      defaultAmount: 250,
      weeklyCap: 3,
      weeklyUsed: 0,
      capReached: false,
    },
  };
}

describe("AdminGallery", () => {
  it("warns that intake is off and switches it on", async () => {
    const { user, backend } = renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(false),
        "admin.gallery.list": queue([]),
        "admin.features.set": flags(true)[0],
      },
    });

    expect(await screen.findByText(/Discord intake is off/)).toBeTruthy();
    const toggle = screen.getByRole("switch", { name: "Discord intake" });
    await waitFor(() => expect(toggle).toHaveProperty("disabled", false));
    await user.click(toggle);

    expect(await screen.findByText("Discord intake enabled")).toBeTruthy();
    expect(backend.inputsOf("admin.features.set")).toEqual([
      {
        name: "gallery",
        enabled: true,
        description:
          "Screenshot gallery intake from the gallery-submissions channel",
      },
    ]);
  });

  it("says the queue is clear when nothing waits for review", async () => {
    renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(true),
        "admin.gallery.list": queue([]),
      },
    });

    expect(await screen.findByText("All caught up")).toBeTruthy();
  });

  it("reviews the oldest submission first and steps to the next", async () => {
    const { user, backend } = renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(true),
        "admin.gallery.list": queue(QUEUE),
        "admin.gallery.get": detail,
      },
    });

    expect(await screen.findByText("Reviewing 1 of 2")).toBeTruthy();
    expect(screen.getByLabelText("Caption")).toHaveProperty(
      "value",
      "Sky island",
    );
    expect(screen.getByRole("tab", { name: /Approved\s*12/ })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Next submission" }));

    expect(await screen.findByText("Reviewing 2 of 2")).toBeTruthy();
    expect(screen.getByLabelText("Caption")).toHaveProperty(
      "value",
      "Train station",
    );
    expect(backend.inputsOf("admin.gallery.list")).toEqual([
      { status: "pending", page: 0, limit: 50 },
    ]);
    expect(backend.inputsOf("admin.gallery.get")).toEqual([
      { id: 1 },
      { id: 2 },
    ]);
  });

  it("shows why a submission could not be opened", async () => {
    renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(true),
        "admin.gallery.list": queue(QUEUE),
        "admin.gallery.get": fails("NOT_FOUND", "Gallery submission not found"),
      },
    });

    expect(
      await screen.findByText("Gallery submission not found"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("offers a retry when the queue cannot be loaded", async () => {
    renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(true),
        "admin.gallery.list": fails("INTERNAL_SERVER_ERROR", "Queue is down"),
      },
    });

    expect(await screen.findByText("Queue is down")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeTruthy();
  });

  it("opens the published screenshots on the approved tab", async () => {
    const { user, backend } = renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(true),
        "admin.gallery.list": queue([]),
      },
    });

    await user.click(await screen.findByRole("tab", { name: /Approved/ }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.gallery.list")).toContainEqual({
        status: "approved",
        page: 0,
        limit: 24,
      }),
    );
  });

  it("opens the reward settings", async () => {
    const { user } = renderWith(<AdminGallery />, {
      user: ADMIN,
      answers: {
        "admin.features.list": flags(true),
        "admin.gallery.list": queue([]),
        "admin.gallery.settings.get": { rewardAmount: 250, weeklyRewardCap: 3 },
      },
    });

    await user.click(screen.getByRole("button", { name: "Rewards" }));

    expect(await screen.findByLabelText("Reward amount")).toHaveProperty(
      "value",
      "250",
    );
  });
});
