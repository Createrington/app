import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { OwnerLauncherReleases } from "@/features/admin/owner/owner-launcher-releases";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Releases = RouterOutput["owner"]["launcherReleases"];
type Release = Releases["list"]["items"][number];
type ListInput = RouterInput["owner"]["launcherReleases"]["list"];

const PENDING: Release = {
  id: 7,
  version: "1.5.0",
  platform: "windows-x86_64",
  url: "https://files.example/launcher-1.5.0.exe",
  notes: "New skin picker",
  status: "pending",
  required: false,
  pubDate: "2026-11-27T10:00:00.000Z",
  createdAt: "2026-11-27T10:00:00.000Z",
  releasedAt: null,
  withdrawnAt: null,
  prunedAt: null,
};

const LIVE: Release = {
  ...PENDING,
  id: 6,
  version: "1.4.0",
  notes: "Faster installs",
  status: "released",
  required: true,
  releasedAt: "2026-11-20T10:00:00.000Z",
};

const PRUNED: Release = {
  ...PENDING,
  id: 5,
  version: "1.3.0",
  notes: "Old build",
  status: "pruned",
  prunedAt: "2026-11-10T10:00:00.000Z",
};

const BUDGET: RouterOutput["owner"]["contentGateway"]["budget"]["get"] = {
  source: "redis",
  historyDays: 30,
  curseforge: {
    used: 0,
    limitPerMinute: 300,
    withheld: 0,
    resetsAt: "2026-11-28T12:01:00.000Z",
    heldUntil: null,
    pools: [],
    days: [],
  },
  modrinth: {
    used: 0,
    limitPerMinute: 300,
    withheld: 0,
    resetsAt: "2026-11-28T12:01:00.000Z",
    heldUntil: null,
    pools: [],
    days: [],
  },
};

function list(items: Release[], extra: Partial<Releases["list"]> = {}) {
  const value: Releases["list"] = {
    channel: "production",
    enabled: true,
    items,
    pagination: { page: 0, limit: 20, total: items.length, totalPages: 1 },
    ...extra,
  };
  return value;
}

function renderPage(answers: Record<string, unknown> = {}) {
  return renderWith(<OwnerLauncherReleases />, {
    answers: {
      "owner.launcherReleases.list": list([PENDING, LIVE, PRUNED]),
      "owner.contentGateway.budget.get": BUDGET,
      "owner.curseforgeCdn.get": { enabled: true },
      ...answers,
    },
    user: ADMIN,
  });
}

function rowOf(version: string) {
  return screen.getByText(version).closest("tr")!;
}

function lastList(inputs: unknown[]) {
  return inputs[inputs.length - 1] as ListInput;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OwnerLauncherReleases", () => {
  it("lists the releases of the channel with their state", async () => {
    renderPage();

    expect(
      await screen.findByText("Launcher releases (Production)"),
    ).toBeTruthy();
    expect(within(rowOf("1.5.0")).getByText("Pending")).toBeTruthy();
    expect(within(rowOf("1.4.0")).getByText("Released")).toBeTruthy();
    expect(within(rowOf("1.4.0")).getByText("Required")).toBeTruthy();
    expect(within(rowOf("1.3.0")).getByText("File removed")).toBeTruthy();
  });

  it("releases a pending build as a required update", async () => {
    const { user, backend } = renderPage({
      "owner.launcherReleases.release": {
        ...PENDING,
        status: "released",
        required: true,
      },
    });

    await screen.findByText("1.5.0");
    await user.click(
      within(rowOf("1.5.0")).getByRole("button", { name: "More actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Release" }));
    expect(
      screen.getByRole("alertdialog", {
        name: "Release 1.5.0 for Windows?",
      }),
    ).toBeTruthy();
    await user.click(screen.getByRole("checkbox", { name: "Required update" }));
    await user.click(screen.getByRole("button", { name: "Release" }));

    expect(
      await screen.findByText("Released 1.5.0 for Windows as required"),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.launcherReleases.release")).toEqual([
      { id: 7, required: true },
    ]);
  });

  it("only lets a pending build be released", async () => {
    const { user } = renderPage();

    await screen.findByText("1.4.0");
    await user.click(
      within(rowOf("1.4.0")).getByRole("button", { name: "More actions" }),
    );

    expect(
      (await screen.findByRole("menuitem", { name: "Release" })).getAttribute(
        "aria-disabled",
      ),
    ).toBe("true");
  });

  it("withdraws a released build", async () => {
    const { user, backend } = renderPage({
      "owner.launcherReleases.withdraw": { ...LIVE, status: "withdrawn" },
    });

    await screen.findByText("1.4.0");
    await user.click(
      within(rowOf("1.4.0")).getByRole("button", { name: "More actions" }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Withdraw" }));
    await user.click(screen.getByRole("button", { name: "Withdraw" }));

    expect(await screen.findByText("Withdrew 1.4.0 for Windows")).toBeTruthy();
    expect(backend.inputsOf("owner.launcherReleases.withdraw")).toEqual([
      { id: 6 },
    ]);
  });

  it("downloads a build in a new tab, but not one whose file was removed", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { user } = renderPage();

    await screen.findByText("1.5.0");
    await user.click(
      within(rowOf("1.5.0")).getByRole("button", { name: "Download" }),
    );

    expect(open).toHaveBeenCalledWith(
      PENDING.url,
      "_blank",
      "noopener,noreferrer",
    );
    expect(
      within(rowOf("1.3.0")).getByRole<HTMLButtonElement>("button", {
        name: "Download",
      }).disabled,
    ).toBe(true);
  });

  it("asks for the Linux releases on its tab", async () => {
    const { user, backend } = renderPage();

    await screen.findByText("1.5.0");
    backend.answer("owner.launcherReleases.list", list([]));
    await user.click(screen.getByRole("tab", { name: "Linux" }));

    expect(
      await screen.findByText("No Linux version has been published yet."),
    ).toBeTruthy();
    expect(lastList(backend.inputsOf("owner.launcherReleases.list"))).toEqual({
      platform: "linux-x86_64",
      page: 0,
      limit: 20,
    });
  });

  it("searches by version and says when nothing matches", async () => {
    const { user, backend } = renderPage();

    await screen.findByText("1.5.0");
    backend.answer("owner.launcherReleases.list", list([]));
    await user.type(
      screen.getByPlaceholderText("Search by version..."),
      " 9.9 ",
    );

    expect(
      await screen.findByText("No Windows version matches the filters."),
    ).toBeTruthy();
    await waitFor(() =>
      expect(lastList(backend.inputsOf("owner.launcherReleases.list"))).toEqual(
        {
          platform: "windows-x86_64",
          search: "9.9",
          page: 0,
          limit: 20,
        },
      ),
    );
  });

  it("says when publishing is switched off", async () => {
    renderPage({
      "owner.launcherReleases.list": list([PENDING], {
        enabled: false,
        channel: "staging",
      }),
    });

    expect(await screen.findByText("Launcher releases (Staging)")).toBeTruthy();
    expect(
      screen.getByText("Publishing is switched off on this environment."),
    ).toBeTruthy();
  });

  it("shows the error when the releases fail to load", async () => {
    renderPage({
      "owner.launcherReleases.list": fails(
        "SERVICE_UNAVAILABLE",
        "Launcher is not configured",
      ),
    });

    expect(
      await screen.findByText(
        "Failed to load launcher releases: Launcher is not configured",
      ),
    ).toBeTruthy();
  });
});
