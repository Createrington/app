import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AdminWorkshopDetail } from "@/features/admin/workshop/workshop-admin-detail/admin-workshop-detail";
import type {
  AdminWorkshopMod,
  AttentionItem,
} from "@/features/admin/workshop/workshop-admin-detail/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Workshops = RouterOutput["admin"]["workshops"];
type ReviewInput = RouterInput["admin"]["workshops"]["reviewMod"];

const STAMP = "2026-11-01T12:00:00.000Z";

const WORKSHOP: Workshops["list"][number] = {
  id: 7,
  name: "Create Season",
  slug: "create-season",
  description: null,
  status: "open",
  gameVersion: "1.21.1",
  modLoaderType: 6,
  classId: 6,
  baseModpackProjectId: null,
  modpackId: 3,
  maxModsPerUser: 5,
  maxUpvotesPerUser: 5,
  discordForumChannelId: null,
  createdBy: ADMIN.discordId,
  createdAt: STAMP,
  updatedAt: STAMP,
  modCount: 3,
};

function row(
  id: number,
  status: AdminWorkshopMod["status"] = "pending",
): Workshops["reviewMod"] {
  return {
    id,
    workshopId: 7,
    curseforgeProjectId: 100 + id,
    submittedBy: "100000000000000001",
    status,
    note: null,
    reviewedBy: null,
    reviewedAt: null,
    rejectReason: null,
    rejectNote: null,
    fileId: null,
    fileName: null,
    fileReleaseType: null,
    fileChosen: false,
    required: false,
    discordThreadId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function mod(
  id: number,
  name: string,
  extra: Partial<AdminWorkshopMod> = {},
): AdminWorkshopMod {
  return {
    ...row(id),
    project: {
      id: 100 + id,
      classId: 6,
      name,
      slug: name.toLowerCase(),
      summary: null,
      thumbnailUrl: null,
      websiteUrl: null,
      primaryAuthor: null,
      downloadCount: 1000,
      dateReleased: STAMP,
      allowModDistribution: true,
      categories: [],
      environment: "both",
      environmentSource: "manual",
    },
    upvoteCount: 0,
    submitterName: "Steve",
    submitterUuid: null,
    discordThreadUrl: null,
    dependencies: [],
    liveInVersion: null,
    ...extra,
  };
}

const MODS = [
  mod(1, "Sodium"),
  mod(2, "Iris"),
  mod(3, "Optifine", {
    status: "rejected",
    rejectReason: "incompatible",
  }),
];

const ISSUE: AttentionItem = {
  type: "shipped_unreviewed",
  curseforgeProjectId: 102,
  name: "Iris",
  websiteUrl: null,
  workshopModId: 2,
};

function reviewed(input: ReviewInput): Workshops["reviewMod"] {
  return row(
    input.workshopModId,
    input.action === "reject" ? "rejected" : "approved",
  );
}

function renderPage(path: string, answers: Record<string, unknown> = {}) {
  return renderWith(<AdminWorkshopDetail />, {
    user: ADMIN,
    path,
    route: "/admin/tools/workshop/:slug",
    answers: {
      "admin.workshops.list": [WORKSHOP],
      "admin.workshops.listMods": MODS,
      "admin.workshops.listPackMods": [],
      "admin.workshops.attention": [ISSUE],
      ...answers,
    },
  });
}

function rowOf(name: string) {
  const row = screen.getByText(name).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

describe("AdminWorkshopDetail", () => {
  it("opens on the suggestions waiting for review", async () => {
    const { backend } = renderPage("/admin/tools/workshop/create-season");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Create Season" }),
    ).toBeTruthy();
    expect(await screen.findByText("In Review (2)")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Mods\s*2/ })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Issues\s*1/ })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Ruled Out\s*1/ })).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.listMods")).toEqual([
      { workshopId: 7 },
    ]);
  });

  it("opens the tab named in the url", async () => {
    renderPage("/admin/tools/workshop/create-season?tab=ruled-out");

    expect(await screen.findByText("Ruled Out (1)")).toBeTruthy();
    expect(within(rowOf("Optifine")).getByText("Incompatible")).toBeTruthy();
  });

  it("says when no workshop has the slug", async () => {
    renderPage("/admin/tools/workshop/nope");

    expect(await screen.findByText("Workshop not found")).toBeTruthy();
  });

  it("offers a retry when the workshops cannot be loaded", async () => {
    renderPage("/admin/tools/workshop/create-season", {
      "admin.workshops.list": fails("BAD_REQUEST", "Workshops unavailable"),
    });

    expect(await screen.findByText("Workshops unavailable")).toBeTruthy();
  });

  it("approves a suggestion after confirming the step", async () => {
    const { user, backend } = renderPage(
      "/admin/tools/workshop/create-season",
      {
        "admin.workshops.reviewMod": reviewed,
      },
    );

    await screen.findByText("Sodium");
    await user.click(
      within(rowOf("Sodium")).getByRole("button", { name: "Approve" }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: "Approve Sodium?",
    });
    await user.click(within(confirm).getByRole("button", { name: "Confirm" }));

    expect(await screen.findByText("Mod approved")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.reviewMod")).toEqual([
      { workshopModId: 1, action: "approve" },
    ]);
  });

  it("rejects a suggestion with a reason", async () => {
    const { user, backend } = renderPage(
      "/admin/tools/workshop/create-season",
      {
        "admin.workshops.reviewMod": reviewed,
      },
    );

    await screen.findByText("Iris");
    await user.click(
      within(rowOf("Iris")).getByRole("button", { name: "Reject" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Reject Iris?" });
    await user.click(within(dialog).getByRole("combobox", { name: "Reason" }));
    await user.click(
      await screen.findByRole("option", { name: "Not a good fit" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Reject" }));

    expect(await screen.findByText("Mod rejected")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.reviewMod")).toEqual([
      { workshopModId: 2, reason: "not_a_good_fit", action: "reject" },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("moves the workshop to the next status", async () => {
    const { user, backend } = renderPage(
      "/admin/tools/workshop/create-season",
      {
        "admin.workshops.update": { ...WORKSHOP, status: "closed" },
      },
    );

    await screen.findByText("Sodium");
    const trigger = screen
      .getAllByRole("combobox")
      .find((combobox) => combobox.textContent === "Open");
    if (!trigger) throw new Error("No status picker");
    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Closed" }));

    expect(await screen.findByText("Workshop updated")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.update")).toEqual([
      { workshopId: 7, patch: { status: "closed" } },
    ]);
  });

  it("switches to the issues tab", async () => {
    const { user } = renderPage("/admin/tools/workshop/create-season");

    await user.click(await screen.findByRole("tab", { name: /Issues/ }));

    expect(await screen.findByText("Issues (1)")).toBeTruthy();
    expect(
      within(rowOf("Iris")).getByText(/never finished review/),
    ).toBeTruthy();
  });

  it("jumps to a tab group with its number key", async () => {
    const { backend } = renderPage("/admin/tools/workshop/create-season", {
      "admin.modpacks.listReleases": [],
    });
    await screen.findByText("Sodium");

    fireEvent.keyDown(document.body, { key: "5" });

    expect(
      await screen.findByText("No published builds recorded yet"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.modpacks.listReleases")).toEqual([
      { modpackId: 3 },
    ]);
  });
});
