import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WhitelistResync } from "@/features/admin/servers/components/whitelist-resync";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

describe("WhitelistResync", () => {
  it("resyncs after the admin confirms and says how many players are on it", async () => {
    const { user, backend } = renderWith(<WhitelistResync serverId={2} />, {
      answers: { "admin.servers.whitelist.resync": { count: 87 } },
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Resync" }));
    expect(
      screen.getByRole("alertdialog", { name: "Resync whitelist?" }),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.servers.whitelist.resync")).toEqual([]);
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Resync",
      }),
    );

    expect(
      await screen.findByText("Whitelist resynced (87 players)"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.servers.whitelist.resync")).toEqual([
      { serverId: 2 },
    ]);
  });

  it("does nothing when the admin backs out", async () => {
    const { user, backend } = renderWith(<WhitelistResync serverId={2} />, {
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Resync" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(backend.routes()).toEqual([]);
  });

  it("keeps the dialog open when the resync fails", async () => {
    const { user } = renderWith(<WhitelistResync serverId={2} />, {
      answers: {
        "admin.servers.whitelist.resync": fails(
          "SERVICE_UNAVAILABLE",
          "RCON unreachable",
        ),
      },
      user: ADMIN,
    });

    await user.click(screen.getByRole("button", { name: "Resync" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Resync",
      }),
    );

    expect(await screen.findByText("RCON unreachable")).toBeTruthy();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });
});
