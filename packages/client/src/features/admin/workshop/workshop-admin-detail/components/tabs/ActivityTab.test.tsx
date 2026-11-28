import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { ActivityTab } from "@/features/admin/workshop/workshop-admin-detail/components/tabs/ActivityTab";
import type { WorkshopEvent } from "@/features/admin/workshop/workshop-admin-detail/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Events = RouterOutput["admin"]["workshops"]["listEvents"];
type EventsInput = RouterInput["admin"]["workshops"]["listEvents"];

function event(
  id: number,
  name: string,
  extra: Partial<WorkshopEvent> = {},
): WorkshopEvent {
  return {
    id,
    workshopId: 7,
    workshopModId: id,
    curseforgeProjectId: 100 + id,
    eventType: "approved",
    actorDiscordId: ADMIN.discordId,
    fromStatus: "pending",
    toStatus: "approved",
    rejectReason: null,
    note: null,
    releaseVersion: null,
    createdAt: "2026-11-20T10:00:00.000Z",
    project: {
      name,
      slug: name.toLowerCase(),
      thumbnailUrl: null,
      classId: 6,
    },
    actor: { minecraftUsername: "Alex", minecraftUuid: ADMIN.minecraftUuid },
    modExists: true,
    ...extra,
  };
}

function page(items: WorkshopEvent[]): Events {
  return {
    items,
    pagination: { page: 0, limit: 25, total: items.length, totalPages: 1 },
  };
}

const EVENTS = [
  event(1, "Sodium"),
  event(2, "Optifine", {
    eventType: "rejected",
    fromStatus: "pending",
    toStatus: "rejected",
    rejectReason: "incompatible",
    note: "Breaks shaders",
  }),
  event(3, "Create", {
    eventType: "shipped",
    fromStatus: "next_update",
    toStatus: "in_pack",
    releaseVersion: "3.2.0",
    actorDiscordId: null,
    actor: null,
  }),
  event(4, "Old Mod", {
    eventType: "withdrawn",
    fromStatus: "pending",
    toStatus: null,
    modExists: false,
  }),
];

function renderTab(answer: unknown, search = "") {
  const onView = vi.fn();
  const rendered = renderWith(
    <ActivityTab
      workshopId={7}
      search={search}
      onSearchChange={vi.fn()}
      onView={onView}
    />,
    { user: ADMIN, answers: { "admin.workshops.listEvents": answer } },
  );
  return { ...rendered, onView };
}

function rowOf(name: string) {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

describe("ActivityTab", () => {
  it("describes each event with its move, context and actor", async () => {
    const { backend } = renderTab(page(EVENTS));

    await screen.findByText("Sodium");
    const sodium = rowOf("Sodium");
    expect(within(sodium).getByText("In review")).toBeTruthy();
    expect(within(sodium).getAllByText("Approved").length).toBeGreaterThan(0);
    expect(
      within(rowOf("Optifine")).getByText("Incompatible: Breaks shaders"),
    ).toBeTruthy();
    const create = rowOf("Create");
    expect(within(create).getByText("Release 3.2.0")).toBeTruthy();
    expect(within(create).getByText("Pack sync")).toBeTruthy();
    expect(
      within(rowOf("Old Mod")).getByText("Suggestion removed"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.listEvents")).toEqual([
      { workshopId: 7, page: 0, limit: 25 },
    ]);
  });

  it("opens the mod of an event, unless the mod is gone", async () => {
    const { user, onView } = renderTab(page(EVENTS));

    await user.click(await screen.findByText("Sodium"));
    await user.click(screen.getByText("Old Mod"));

    expect(onView.mock.calls).toEqual([[1]]);
    expect(
      within(rowOf("Old Mod")).queryAllByRole("button", { name: "View mod" }),
    ).toHaveLength(0);
  });

  it("filters by event type", async () => {
    const { user, backend } = renderTab((input: EventsInput) =>
      page(input.eventType === "shipped" ? [EVENTS[2]] : EVENTS),
    );
    await screen.findByText("Sodium");

    const trigger = screen
      .getAllByRole("combobox")
      .find((combobox) => combobox.textContent === "All events");
    if (!trigger) throw new Error("No event filter");
    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Shipped" }));

    await waitFor(() =>
      expect(backend.inputsOf("admin.workshops.listEvents")).toContainEqual({
        workshopId: 7,
        eventType: "shipped",
        page: 0,
        limit: 25,
      }),
    );
  });

  it("sends the trimmed search to the server", async () => {
    const { backend } = renderTab(page([]), "  sodium ");

    expect(
      await screen.findByText("No activity matches your filters"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.listEvents")).toContainEqual({
      workshopId: 7,
      search: "sodium",
      page: 0,
      limit: 25,
    });
  });

  it("says when nothing has happened yet", async () => {
    renderTab(page([]));

    expect(
      await screen.findByText("Nothing has happened in this workshop yet"),
    ).toBeTruthy();
  });

  it("shows why the activity could not be loaded", async () => {
    renderTab(fails("BAD_REQUEST", "Activity unavailable"));

    expect(await screen.findByText("Activity unavailable")).toBeTruthy();
  });
});
