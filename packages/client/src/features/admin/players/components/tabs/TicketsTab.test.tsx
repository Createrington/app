import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { TicketsTab } from "@/features/admin/players/components/tabs/TicketsTab";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Tickets = RouterOutput["admin"]["players"]["tickets"]["list"];
type Ticket = Tickets["items"][number];

const UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const OPEN: Ticket = {
  id: 5,
  ticketNumber: 105,
  type: "general",
  creatorDiscordId: "100000000000000001",
  channelId: "900000000000000001",
  status: "open",
  createdAt: "2026-11-20T10:00:00.000Z",
  closedAt: null,
  closedByDiscordId: null,
  deletedAt: null,
  metadata: null,
};

const CLOSED: Ticket = {
  ...OPEN,
  id: 6,
  ticketNumber: 106,
  status: "closed",
  closedAt: "2026-11-21T10:00:00.000Z",
  metadata: { transcriptPath: "transcripts/106.html" },
};

function page(items: Ticket[], total = items.length): Tickets {
  return {
    items,
    pagination: {
      page: 0,
      limit: 10,
      total,
      totalPages: Math.ceil(total / 10),
    },
  };
}

function renderTab(answer: unknown) {
  return renderWith(<TicketsTab playerId={UUID} />, {
    answers: { "admin.players.tickets.list": answer },
    user: ADMIN,
  });
}

describe("TicketsTab", () => {
  it("shows a loading state first", async () => {
    const pending = deferred();
    renderTab(pending.promise);

    expect(
      await screen.findByRole("status", { name: "Loading tickets..." }),
    ).toBeTruthy();
    pending.resolve(page([]));
    await screen.findByText("No tickets found");
  });

  it("lists the tickets with their status and transcript", async () => {
    renderTab(page([OPEN, CLOSED]));

    expect(await screen.findByText("Ticket #105")).toBeTruthy();
    expect(screen.getByText("Ticket #106")).toBeTruthy();
    expect(screen.getByText("open")).toBeTruthy();
    expect(screen.getByText("closed")).toBeTruthy();
    expect(screen.getByText("Transcript: transcripts/106.html")).toBeTruthy();
    expect(screen.getByText("2 total")).toBeTruthy();
  });

  it("turns to the next page of tickets", async () => {
    const { user, backend } = renderTab(page([OPEN], 25));

    await screen.findByText("Ticket #105");
    await user.click(screen.getByRole("link", { name: "Go to next page" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.players.tickets.list")).toContainEqual({
        id: UUID,
        page: 1,
        limit: 10,
      }),
    );
  });

  it("offers a retry when the tickets fail to load", async () => {
    const { user, backend } = renderTab(fails("INTERNAL_SERVER_ERROR", "Oops"));

    expect(await screen.findByText("Oops")).toBeTruthy();
    backend.answer("admin.players.tickets.list", page([OPEN]));
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Ticket #105")).toBeTruthy();
  });
});
