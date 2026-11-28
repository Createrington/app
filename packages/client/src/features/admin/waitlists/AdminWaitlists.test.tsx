import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AdminWaitlists } from "@/features/admin/waitlists/AdminWaitlists";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Waitlists = RouterOutput["admin"]["waitlists"];
type Entry = Waitlists["list"]["items"][number];
type ListInput = RouterInput["admin"]["waitlists"]["list"];

const QUEUED: Entry = {
  id: 7,
  discordId: "300000000000000001",
  discordUsername: "newbie",
  status: "queued",
  joinedMinecraft: false,
  createdAt: "2026-11-01T10:00:00.000Z",
  queuedAt: "2026-11-05T10:00:00.000Z",
  promotedAt: null,
  promotedBy: null,
  registeredAt: null,
  expiredAt: null,
  verifyChannelId: null,
  waitingMessageId: null,
  adminMessageId: null,
};

const REGISTERED: Entry = {
  ...QUEUED,
  id: 8,
  discordId: "300000000000000002",
  discordUsername: "veteran",
  status: "registered",
  joinedMinecraft: true,
  queuedAt: QUEUED.createdAt,
  promotedAt: "2026-11-06T10:00:00.000Z",
  registeredAt: "2026-11-07T10:00:00.000Z",
};

const STATS: Waitlists["stats"] = {
  total: 42,
  queued: 12,
  promoted: 3,
  registered: 25,
  expired: 2,
  joinedMinecraft: 20,
  signups: { today: 1, thisWeek: 6, thisMonth: 15 },
};

const SETTINGS: RouterOutput["admin"]["settings"]["get"] = {
  intakeMode: "auto",
  playerLimit: 100,
  playerCount: 80,
  reservedSlots: 0,
};

const BASE_INPUT: ListInput = {
  orderBy: "queuedAt",
  orderDirection: "desc",
  page: 0,
  limit: 10,
};

function page(items: Entry[]): Waitlists["list"] {
  return {
    items,
    pagination: {
      page: 0,
      limit: 10,
      total: items.length,
      totalPages: Math.ceil(items.length / 10),
    },
  };
}

function answers(list: unknown = page([QUEUED, REGISTERED])) {
  return {
    "admin.waitlists.stats": STATS,
    "admin.waitlists.list": list,
    "admin.settings.get": SETTINGS,
  };
}

function lastList(inputs: unknown[]) {
  return inputs[inputs.length - 1] as ListInput;
}

function rowOf(name: string) {
  return screen.getByText(name).closest("tr")!;
}

describe("AdminWaitlists", () => {
  it("shows the funnel stats and the entries", async () => {
    renderWith(<AdminWaitlists />, { answers: answers(), user: ADMIN });

    expect(await screen.findByText("42 entries total")).toBeTruthy();
    expect(screen.getByText("20 joined Minecraft")).toBeTruthy();
    expect(screen.getByText("1 today")).toBeTruthy();
    expect(await screen.findByText("newbie")).toBeTruthy();
    expect(within(rowOf("veteran")).getByText("Registered")).toBeTruthy();
    expect(within(rowOf("veteran")).getByText("In-Game")).toBeTruthy();
  });

  it("notes the first signup of an entry that queued again", async () => {
    renderWith(<AdminWaitlists />, { answers: answers(), user: ADMIN });

    await screen.findByText("newbie");
    expect(within(rowOf("newbie")).getByText("Signed up:")).toBeTruthy();
    expect(within(rowOf("veteran")).queryByText("Signed up:")).toBeNull();
    expect(within(rowOf("veteran")).getByText("Promoted:")).toBeTruthy();
  });

  it("says so when there are no entries", async () => {
    renderWith(<AdminWaitlists />, { answers: answers(page([])), user: ADMIN });

    expect(await screen.findByText("No waitlist entries found")).toBeTruthy();
  });

  it("searches by username, or by id when the search is a Discord id", async () => {
    const { user, backend } = renderWith(<AdminWaitlists />, {
      answers: answers(),
      user: ADMIN,
    });
    await screen.findByText("newbie");
    const search = screen.getByPlaceholderText(
      "Search by Discord username or ID...",
    );

    await user.type(search, "vet");
    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.waitlists.list"))).toEqual({
        ...BASE_INPUT,
        discordUsername: "vet",
      }),
    );

    await user.clear(search);
    await user.type(search, "300000000000000002");
    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.waitlists.list"))).toEqual({
        ...BASE_INPUT,
        discordId: "300000000000000002",
      }),
    );
  });

  it("filters by status", async () => {
    const { user, backend } = renderWith(<AdminWaitlists />, {
      answers: answers(),
      user: ADMIN,
    });
    await screen.findByText("newbie");

    await user.click(
      screen
        .getAllByRole("combobox")
        .find((box) => box.textContent === "All Statuses")!,
    );
    await user.click(await screen.findByRole("option", { name: "Expired" }));

    await waitFor(() =>
      expect(lastList(backend.inputsOf("admin.waitlists.list"))).toEqual({
        ...BASE_INPUT,
        status: "expired",
      }),
    );
  });

  it("offers promotion only for a queued entry", async () => {
    const { user } = renderWith(<AdminWaitlists />, {
      answers: answers(),
      user: ADMIN,
    });
    await screen.findByText("newbie");

    expect(
      within(rowOf("veteran")).queryByRole("button", { name: "Promote" }),
    ).toBeNull();
    await user.click(
      within(rowOf("newbie")).getByRole("button", { name: "Promote" }),
    );

    expect(
      screen.getByRole("alertdialog", { name: "Promote Waitlist Entry" }),
    ).toBeTruthy();
  });

  it("opens the delete dialog for the picked entry", async () => {
    const { user } = renderWith(<AdminWaitlists />, {
      answers: answers(),
      user: ADMIN,
    });
    await screen.findByText("newbie");

    await user.click(
      within(rowOf("veteran")).getByRole("button", { name: "Delete" }),
    );

    const dialog = screen.getByRole("dialog", {
      name: "Delete Waitlist Entry",
    });
    expect(within(dialog).getByText("#8")).toBeTruthy();
  });

  it("shows the error when the entries fail to load", async () => {
    renderWith(<AdminWaitlists />, {
      answers: answers(fails("INTERNAL_SERVER_ERROR", "Database is down")),
      user: ADMIN,
    });

    expect(await screen.findByText(/Database is down/)).toBeTruthy();
  });
});
