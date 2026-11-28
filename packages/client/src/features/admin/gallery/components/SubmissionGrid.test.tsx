import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { SubmissionGrid } from "@/features/admin/gallery/components/SubmissionGrid";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type GalleryList = RouterOutput["admin"]["gallery"]["list"];
type GalleryItem = GalleryList["items"][number];
type GalleryListInput = RouterInput["admin"]["gallery"]["list"];

const COUNTS = { pending: 0, approved: 1, rejected: 1, withdrawn: 0 };

const APPROVED: GalleryItem = {
  id: 3,
  status: "approved",
  caption: "Sky island at dusk",
  width: 1920,
  height: 1080,
  originalBytes: 2_048_000,
  originalContentType: "image/png",
  sourceChannelId: "500",
  sourceMessageId: "600",
  createdAt: "2026-11-20T10:00:00.000Z",
  reviewedAt: "2026-11-21T10:00:00.000Z",
  reviewedBy: "100000000000000002",
  rejectNote: null,
  rewardAmount: 250,
  announcementUrl: "https://discord.com/channels/1/2/3",
  author: {
    minecraftUuid: "11111111-1111-4111-8111-111111111111",
    minecraftUsername: "Steve",
    discordId: "100",
  },
  credits: [
    {
      minecraftUuid: "22222222-2222-4222-8222-222222222222",
      minecraftUsername: "Alex",
      discordId: null,
    },
  ],
  images: {
    full: "https://cdn.example/full.webp",
    thumb: "https://cdn.example/thumb.webp",
  },
  originalUrl: "/api/gallery/submissions/3/original",
};

const REJECTED: GalleryItem = {
  ...APPROVED,
  id: 4,
  status: "rejected",
  caption: null,
  rewardAmount: null,
  rejectNote: "Blurry",
  announcementUrl: null,
  credits: [],
  images: null,
  originalUrl: null,
};

function page(
  items: GalleryItem[],
  pageIndex = 0,
  totalPages = 1,
): GalleryList {
  return {
    items,
    pagination: {
      page: pageIndex,
      limit: 24,
      total: totalPages > 1 ? 30 : items.length,
      totalPages,
    },
    counts: COUNTS,
  };
}

describe("SubmissionGrid", () => {
  it("lists approved screenshots with their credits, reward and announcement", async () => {
    const { backend } = renderWith(<SubmissionGrid status="approved" />, {
      user: ADMIN,
      answers: { "admin.gallery.list": page([APPROVED]) },
    });

    expect(
      await screen.findByRole("img", { name: "Sky island at dusk" }),
    ).toBeTruthy();
    expect(screen.getByText("Also featuring Alex")).toBeTruthy();
    expect(screen.getByText("$250")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Announcement" }).getAttribute("href"),
    ).toBe("https://discord.com/channels/1/2/3");
    expect(screen.getByText(/^Reviewed /)).toBeTruthy();
    expect(backend.inputsOf("admin.gallery.list")).toEqual([
      { status: "approved", page: 0, limit: 24 },
    ]);
  });

  it("shows the reject note and offers no removal on rejected screenshots", async () => {
    renderWith(<SubmissionGrid status="rejected" />, {
      user: ADMIN,
      answers: { "admin.gallery.list": page([REJECTED]) },
    });

    expect(await screen.findByText("Note: Blurry")).toBeTruthy();
    expect(screen.getByText("No caption")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  });

  it("says what each empty tab is for", async () => {
    renderWith(<SubmissionGrid status="withdrawn" />, {
      user: ADMIN,
      answers: { "admin.gallery.list": page([]) },
    });

    expect(
      await screen.findByText(
        "Nothing withdrawn. Deleted posts and removed screenshots land here.",
      ),
    ).toBeTruthy();
  });

  it("removes an approved screenshot after the admin confirms", async () => {
    const { user, backend } = renderWith(<SubmissionGrid status="approved" />, {
      user: ADMIN,
      answers: {
        "admin.gallery.list": page([APPROVED]),
        "admin.gallery.delete": { ...APPROVED, status: "withdrawn" },
      },
    });

    await user.click(await screen.findByRole("button", { name: "Remove" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/The screenshot by Steve/)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(
      await screen.findByText("Screenshot removed from the gallery"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.gallery.delete")).toEqual([{ id: 3 }]);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("asks for the next page when the admin pages forward", async () => {
    const { user, backend } = renderWith(<SubmissionGrid status="approved" />, {
      user: ADMIN,
      answers: {
        "admin.gallery.list": (input: GalleryListInput) =>
          page([{ ...APPROVED, id: 10 + (input.page ?? 0) }], input.page, 2),
      },
    });

    await user.click(
      await screen.findByRole("link", { name: "Go to next page" }),
    );

    await waitFor(() =>
      expect(backend.inputsOf("admin.gallery.list")).toEqual([
        { status: "approved", page: 0, limit: 24 },
        { status: "approved", page: 1, limit: 24 },
      ]),
    );
  });

  it("falls back to the last page when the page it is on disappears", async () => {
    const { user, backend } = renderWith(<SubmissionGrid status="approved" />, {
      user: ADMIN,
      answers: {
        "admin.gallery.list": (input: GalleryListInput) =>
          input.page === 0 ? page([APPROVED], 0, 2) : page([], input.page, 1),
      },
    });

    await user.click(
      await screen.findByRole("link", { name: "Go to next page" }),
    );

    await waitFor(() =>
      expect(backend.inputsOf("admin.gallery.list")).toContainEqual({
        status: "approved",
        page: 1,
        limit: 24,
      }),
    );
    expect(
      await screen.findByRole("img", { name: "Sky island at dusk" }),
    ).toBeTruthy();
  });

  it("offers a retry when the list cannot be loaded", async () => {
    const { user, backend } = renderWith(<SubmissionGrid status="approved" />, {
      user: ADMIN,
      answers: {
        "admin.gallery.list": fails("INTERNAL_SERVER_ERROR", "Gallery is down"),
      },
    });

    expect(await screen.findByText("Gallery is down")).toBeTruthy();
    backend.answer("admin.gallery.list", page([APPROVED]));
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(
      await screen.findByRole("img", { name: "Sky island at dusk" }),
    ).toBeTruthy();
  });
});
