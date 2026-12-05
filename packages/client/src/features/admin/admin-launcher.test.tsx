import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AdminLauncher } from "@/features/admin/admin-launcher";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type List = RouterOutput["admin"]["launcherReleases"]["list"];
type Release = List["releases"][number];

const LATEST: Release = {
  version: "1.5.0",
  notes: "",
  structuredNotes: {
    summary: "A faster launcher",
    changes: [
      { type: "added", title: "Skin picker", description: "Pick a skin" },
      { type: "polished", title: "Icons", description: "Sharper icons" },
    ],
  },
  releasedAt: "2026-11-27T10:00:00.000Z",
  downloads: [
    { platform: "windows-x86_64", url: "https://files.example/1.5.0.exe" },
    { platform: "linux-x86_64", url: "https://files.example/1.5.0.AppImage" },
  ],
};

const OLDER: Release = {
  version: "1.4.0",
  notes: "Plain notes\nsecond line",
  structuredNotes: null,
  releasedAt: "2026-10-01T10:00:00.000Z",
  downloads: [],
};

function renderPage(answer: unknown) {
  return renderWith(<AdminLauncher />, {
    answers: { "admin.launcherReleases.list": answer },
    user: ADMIN,
  });
}

describe("AdminLauncher", () => {
  it("shows a loading state while the versions load", async () => {
    const pending = deferred();
    renderPage(pending.promise);

    expect(
      await screen.findByRole("status", {
        name: "Loading launcher versions...",
      }),
    ).toBeTruthy();
    pending.resolve({ channel: "production", releases: [] });
    await screen.findByText("No launcher version has been released yet.");
  });

  it("shows the latest version with a download per platform and its notes", async () => {
    renderPage({ channel: "staging", releases: [LATEST, OLDER] });

    expect(await screen.findByText("1.5.0")).toBeTruthy();
    expect(screen.getByText("Staging")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Download for Windows" })
        .getAttribute("href"),
    ).toBe("https://files.example/1.5.0.exe");
    expect(
      screen.getByRole("link", { name: "Download for Linux" }),
    ).toBeTruthy();
    expect(screen.getByText("A faster launcher")).toBeTruthy();
    const added = screen.getByText("Skin picker").closest("li")!;
    expect(within(added).getByText("Added")).toBeTruthy();
    const unknown = screen.getByText("Icons").closest("li")!;
    expect(within(unknown).getByText("polished")).toBeTruthy();
  });

  it("opens an earlier version to read its plain notes", async () => {
    const { user } = renderPage({
      channel: "production",
      releases: [LATEST, OLDER],
    });

    await screen.findByText("1.5.0");
    const trigger = screen.getByRole("button", { name: /1\.4\.0/ });
    expect(within(trigger).getByText("No longer available")).toBeTruthy();
    await user.click(trigger);

    expect(
      screen.getByText(
        (_, node) =>
          node?.textContent === "Plain notes\nsecond line" &&
          node.tagName === "P",
      ),
    ).toBeTruthy();
  });

  it("says when a version has no notes and no downloads left", async () => {
    renderPage({
      channel: "production",
      releases: [{ ...OLDER, notes: "" }],
    });

    expect(await screen.findByText("No notes for this version.")).toBeTruthy();
    expect(screen.getByText("No longer available")).toBeTruthy();
  });

  it("shows the error when the versions fail to load", async () => {
    renderPage(fails("SERVICE_UNAVAILABLE", "Launcher is not configured"));

    expect(
      await screen.findByText(
        "Failed to load launcher versions: Launcher is not configured",
      ),
    ).toBeTruthy();
  });
});
