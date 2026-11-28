import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { ModDetailDialog } from "@/features/workshop/workshop-detail/components/ModDetailDialog";
import { fails } from "@/test/backend";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

type Detail = RouterOutput["user"]["workshops"]["getMod"];
type AdminDetail = RouterOutput["admin"]["workshops"]["getMod"];

const STAMP = "2026-11-01T12:00:00.000Z";

const PROJECT: Detail["project"] = {
  id: 101,
  categories: [{ name: "Transport", slug: "transport" }],
  summary: "Adds trains",
  name: "Steam Rails",
  createdAt: STAMP,
  environment: "both",
  slug: "steam-rails",
  updatedAt: STAMP,
  thumbnailUrl: null,
  screenshots: [{ title: "A station", url: "https://cdn.example/a.png" }],
  classId: 6,
  websiteUrl: "https://www.curseforge.com/minecraft/mc-mods/steam-rails",
  primaryAuthor: "Railways Team",
  downloadCount: 1_234,
  dateModified: null,
  dateReleased: STAMP,
  allowModDistribution: true,
  isAvailable: true,
  environmentSource: "manual",
  refreshedAt: STAMP,
};

const MOD: Detail["mod"] = {
  status: "pending",
  id: 2,
  note: "Trains everywhere",
  createdAt: STAMP,
  required: false,
  updatedAt: STAMP,
  fileName: null,
  curseforgeProjectId: 101,
  rejectNote: null,
  fileId: null,
  fileReleaseType: null,
  liveInVersion: null,
  workshopId: 7,
  rejectReason: null,
  fileChosen: false,
  submitterName: null,
  submitterUuid: null,
  discordThreadUrl: "https://discord.com/channels/1/2",
  dependencies: [
    {
      name: "Create",
      slug: "create",
      thumbnailUrl: null,
      curseforgeProjectId: 201,
      relationType: 3,
      coverage: "published",
      requiredByCount: 1,
    },
    {
      name: null,
      slug: null,
      thumbnailUrl: null,
      curseforgeProjectId: 202,
      relationType: 2,
      coverage: "missing",
      requiredByCount: 1,
    },
  ],
  submittedByMe: false,
};

const DETAIL: Detail = { project: PROJECT, mod: MOD, upvoteCount: 7 };

describe("ModDetailDialog", () => {
  it("stays shut and asks for nothing without a mod", () => {
    const { backend } = renderWith(
      <ModDetailDialog workshopModId={null} onOpenChange={vi.fn()} />,
      { user: PLAYER },
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(backend.routes()).toEqual([]);
  });

  it("shows the project, the stats and the submitter's note", async () => {
    const { backend } = renderWith(
      <ModDetailDialog workshopModId={2} onOpenChange={vi.fn()} />,
      { user: PLAYER, answers: { "user.workshops.getMod": DETAIL } },
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("heading", { name: "Steam Rails" }),
    ).toBeTruthy();
    expect(
      within(dialog).getByText("by Railways Team · Adds trains"),
    ).toBeTruthy();
    expect(within(dialog).getByText("In review")).toBeTruthy();
    expect(within(dialog).getByText("Transport")).toBeTruthy();
    expect(within(dialog).getByText("1.2K")).toBeTruthy();
    expect(within(dialog).getByText("7")).toBeTruthy();
    expect(within(dialog).getByText("Trains everywhere")).toBeTruthy();
    expect(within(dialog).getByText("a player")).toBeTruthy();
    expect(backend.inputsOf("user.workshops.getMod")).toEqual([
      { workshopModId: 2 },
    ]);
  });

  it("lists dependencies with whether they are required and covered", async () => {
    renderWith(<ModDetailDialog workshopModId={2} onOpenChange={vi.fn()} />, {
      user: PLAYER,
      answers: { "user.workshops.getMod": DETAIL },
    });

    const create = (await screen.findByText("Create")).parentElement!;
    expect(within(create).getByText("Required")).toBeTruthy();
    expect(within(create).getByText("In the pack")).toBeTruthy();
    const unnamed = screen.getByText("Project #202").parentElement!;
    expect(within(unnamed).getByText("Optional")).toBeTruthy();
  });

  it("links the screenshot, CurseForge and the Discord thread", async () => {
    renderWith(<ModDetailDialog workshopModId={2} onOpenChange={vi.fn()} />, {
      user: PLAYER,
      answers: { "user.workshops.getMod": DETAIL },
    });

    expect(
      (await screen.findByRole("img", { name: "A station" })).getAttribute(
        "src",
      ),
    ).toBe("https://cdn.example/a.png");
    expect(
      screen
        .getByRole("link", { name: "View on CurseForge" })
        .getAttribute("href"),
    ).toBe(PROJECT.websiteUrl);
    expect(
      screen
        .getByRole("link", { name: "View on Discord" })
        .getAttribute("href"),
    ).toBe(MOD.discordThreadUrl);
  });

  it("drops screenshots that are not web links", async () => {
    renderWith(<ModDetailDialog workshopModId={2} onOpenChange={vi.fn()} />, {
      user: PLAYER,
      answers: {
        "user.workshops.getMod": {
          ...DETAIL,
          project: {
            ...PROJECT,
            screenshots: [{ title: "Bad", url: "javascript:alert(1)" }],
          },
        },
      },
    });

    await screen.findByRole("heading", { name: "Steam Rails" });
    expect(screen.queryByRole("img", { name: "Bad" })).toBeNull();
  });

  it("offers a retry when the mod cannot be loaded", async () => {
    const { user, backend } = renderWith(
      <ModDetailDialog workshopModId={2} onOpenChange={vi.fn()} />,
      {
        user: PLAYER,
        answers: { "user.workshops.getMod": fails("NOT_FOUND", "Mod is gone") },
      },
    );
    expect(await screen.findByText("Mod is gone")).toBeTruthy();

    backend.answer("user.workshops.getMod", DETAIL);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(
      await screen.findByRole("heading", { name: "Steam Rails" }),
    ).toBeTruthy();
  });

  it("closes on Escape", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWith(
      <ModDetailDialog workshopModId={2} onOpenChange={onOpenChange} />,
      { user: PLAYER, answers: { "user.workshops.getMod": DETAIL } },
    );
    await screen.findByRole("heading", { name: "Steam Rails" });

    await user.keyboard("{Escape}");

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("shows admins who reviewed a ruled-out mod and why", async () => {
    const adminDetail: AdminDetail = {
      ...DETAIL,
      mod: {
        ...MOD,
        status: "rejected",
        rejectReason: "not_a_good_fit",
        rejectNote: "Too heavy for the server",
        reviewedBy: ADMIN.discordId,
        reviewedAt: STAMP,
        reviewerName: "Alex",
        submittedBy: PLAYER.discordId,
        discordThreadId: null,
      },
    };
    const { backend } = renderWith(
      <ModDetailDialog admin workshopModId={2} onOpenChange={vi.fn()} />,
      { user: ADMIN, answers: { "admin.workshops.getMod": adminDetail } },
    );

    expect(await screen.findByText("Not a good fit")).toBeTruthy();
    expect(screen.getByText("Too heavy for the server")).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(backend.routes()).not.toContain("user.workshops.getMod");
  });
});
