import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ReviewPanel } from "@/features/admin/gallery/components/ReviewPanel";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Detail = RouterOutput["admin"]["gallery"]["get"];
type Approved = RouterOutput["admin"]["gallery"]["approve"];
type Rejected = RouterOutput["admin"]["gallery"]["reject"];

const STEVE = {
  minecraftUuid: "11111111-1111-4111-8111-111111111111",
  minecraftUsername: "Steve",
  discordId: "100",
};

const ALEX = {
  minecraftUuid: "22222222-2222-4222-8222-222222222222",
  minecraftUsername: "Alex",
  discordId: null,
};

const ITEM: Rejected = {
  id: 7,
  status: "pending",
  caption: "Sky island at dusk",
  width: 1920,
  height: 1080,
  originalBytes: 2_048_000,
  originalContentType: "image/png",
  sourceChannelId: "500",
  sourceMessageId: "600",
  createdAt: "2026-11-27T10:00:00.000Z",
  reviewedAt: null,
  reviewedBy: null,
  rejectNote: null,
  rewardAmount: null,
  announcementUrl: null,
  author: STEVE,
  credits: [ALEX],
  images: null,
  originalUrl: null,
};

const DETAIL: Detail = {
  ...ITEM,
  reward: {
    defaultAmount: 250,
    weeklyCap: 3,
    weeklyUsed: 1,
    capReached: false,
  },
};

const REJECTED: Rejected = { ...ITEM, status: "rejected" };

function approved(rewardPaid: number, capReached = false): Approved {
  return {
    item: { ...ITEM, status: "approved" },
    rewardPaid,
    capReached,
    announced: true,
  };
}

function renderPanel(
  item: Detail = DETAIL,
  answers: Record<string, unknown> = {},
  props: Partial<Parameters<typeof ReviewPanel>[0]> = {},
) {
  const onDecided = vi.fn();
  const onPrev = vi.fn();
  const onNext = vi.fn();
  const rendered = renderWith(
    <ReviewPanel
      item={item}
      position={1}
      total={3}
      hasNext
      onPrev={onPrev}
      onNext={onNext}
      onDecided={onDecided}
      {...props}
    />,
    { user: ADMIN, answers },
  );
  return { ...rendered, onDecided, onPrev, onNext };
}

describe("ReviewPanel", () => {
  it("shows where the admin is in the queue and what the screenshot is", () => {
    renderPanel();

    expect(screen.getByText("Reviewing 1 of 3")).toBeTruthy();
    expect(screen.getByText("1920 x 1080")).toBeTruthy();
    expect(screen.getByLabelText("Caption")).toHaveProperty(
      "value",
      "Sky island at dusk",
    );
    expect(screen.getByLabelText("Reward")).toHaveProperty("value", "250");
    expect(
      screen.getByText(/1 of 3 weekly rewards used by this player/),
    ).toBeTruthy();
  });

  it("moves through the queue, but not back past the first one", async () => {
    const { user, onNext, onPrev } = renderPanel();

    expect(
      screen.getByRole("button", { name: "Previous submission" }),
    ).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: "Next submission" }));

    expect(onNext).toHaveBeenCalledOnce();
    expect(onPrev).not.toHaveBeenCalled();
  });

  it("approves with the edited caption, reward and credits", async () => {
    const { user, backend, onDecided } = renderPanel(DETAIL, {
      "admin.gallery.approve": approved(100),
    });

    const caption = screen.getByLabelText("Caption");
    await user.clear(caption);
    await user.type(caption, "  Floating farm  ");
    const reward = screen.getByLabelText("Reward");
    await user.clear(reward);
    await user.type(reward, "100");
    await user.click(
      screen.getByRole("button", { name: "Approve and publish" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText(/\$100 will be paid to Steve\./),
    ).toBeTruthy();
    await user.click(
      within(dialog).getByRole("button", { name: "Approve and publish" }),
    );

    expect(
      await screen.findByText("Approved. $100 paid to Steve"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.gallery.approve")).toEqual([
      {
        id: 7,
        caption: "Floating farm",
        rewardAmount: 100,
        creditPlayerUuids: [ALEX.minecraftUuid],
      },
    ]);
    expect(onDecided).toHaveBeenCalledOnce();
  });

  it("sends no caption when the field is cleared", async () => {
    const { user, backend } = renderPanel(DETAIL, {
      "admin.gallery.approve": approved(0),
    });

    await user.clear(screen.getByLabelText("Caption"));
    await user.click(
      screen.getByRole("button", { name: "Approve and publish" }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Approve and publish",
      }),
    );

    expect(await screen.findByText("Approved without a reward")).toBeTruthy();
    expect(backend.inputsOf("admin.gallery.approve")).toEqual([
      expect.objectContaining({ caption: null }),
    ]);
  });

  it("will not approve with a negative reward", async () => {
    const { user } = renderPanel();

    const reward = screen.getByLabelText("Reward");
    await user.clear(reward);
    await user.type(reward, "-5");

    expect(
      screen.getByRole("button", { name: "Approve and publish" }),
    ).toHaveProperty("disabled", true);
  });

  it("locks the reward at zero once the weekly cap is reached", async () => {
    const capped: Detail = {
      ...DETAIL,
      reward: { ...DETAIL.reward, weeklyUsed: 3, capReached: true },
    };
    const { user } = renderPanel(capped, {
      "admin.gallery.approve": approved(0, true),
    });

    const reward = screen.getByLabelText("Reward");
    expect(reward).toHaveProperty("value", "0");
    expect(reward).toHaveProperty("disabled", true);
    expect(screen.getByText(/Weekly cap reached: 3 of 3/)).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Approve and publish" }),
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Approve and publish",
      }),
    );

    expect(
      await screen.findByText(
        "Approved. The weekly cap is reached, so no reward was paid",
      ),
    ).toBeTruthy();
  });

  it("rejects with the trimmed note", async () => {
    const { user, backend, onDecided } = renderPanel(DETAIL, {
      "admin.gallery.reject": REJECTED,
    });

    await user.click(screen.getByRole("button", { name: "Reject" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.type(within(dialog).getByLabelText("Note"), "  Blurry  ");
    await user.click(within(dialog).getByRole("button", { name: "Reject" }));

    expect(await screen.findByText("Submission rejected")).toBeTruthy();
    expect(backend.inputsOf("admin.gallery.reject")).toEqual([
      { id: 7, note: "Blurry" },
    ]);
    expect(onDecided).toHaveBeenCalledOnce();
  });

  it("leaves out an empty reject note", async () => {
    const { user, backend } = renderPanel(DETAIL, {
      "admin.gallery.reject": REJECTED,
    });

    await user.click(screen.getByRole("button", { name: "Reject" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Reject",
      }),
    );

    await waitFor(() =>
      expect(backend.inputsOf("admin.gallery.reject")).toEqual([{ id: 7 }]),
    );
  });

  it("keeps the dialog open and shows the error when approving fails", async () => {
    const { user, onDecided } = renderPanel(DETAIL, {
      "admin.gallery.approve": fails("CONFLICT", "Already reviewed"),
    });

    await user.click(
      screen.getByRole("button", { name: "Approve and publish" }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Approve and publish" }),
    );

    expect(await screen.findByText("Already reviewed")).toBeTruthy();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(onDecided).not.toHaveBeenCalled();
  });
});
