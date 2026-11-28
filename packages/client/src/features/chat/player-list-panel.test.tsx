import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { OnlinePlayer } from "@/contexts/player-data/types";
import { PlayerListPanel } from "@/features/chat/player-list-panel";
import { renderWith } from "@/test/render";

function player(
  username: string,
  serverId: number,
  minutesAgo: number,
): OnlinePlayer {
  return {
    uuid: `${username}-uuid`,
    username,
    serverId,
    sessionStart: new Date(Date.now() - minutesAgo * 60_000),
    sessionDuration: minutesAgo * 60,
  };
}

function renderPanel(players: OnlinePlayer[], open = true) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <SidebarProvider>
      <PlayerListPanel open={open} onClose={onClose} serverId={1} />
    </SidebarProvider>,
    { players },
  );
  return { ...rendered, onClose };
}

describe("PlayerListPanel", () => {
  it("lists the players on this server and how long they have played", () => {
    renderPanel([
      player("Steve", 1, 90),
      player("Alex", 1, 0),
      player("Notch", 2, 10),
    ]);

    expect(screen.getByText("Steve")).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(screen.queryByText("Notch")).toBeNull();
    expect(screen.getByText("Playing for < 1m")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
  });

  it("says when nobody is online", () => {
    renderPanel([]);

    expect(screen.getByText("No players online")).toBeTruthy();
  });

  it("closes from its close button", async () => {
    const { user, onClose } = renderPanel([]);

    await user.click(screen.getByRole("button", { name: "Close player list" }));

    expect(onClose).toHaveBeenCalled();
  });

  it("closes on Escape while open", async () => {
    const { user, onClose } = renderPanel([]);

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalled();
  });

  it("ignores Escape while closed", async () => {
    const { user, onClose } = renderPanel([], false);

    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });
});
