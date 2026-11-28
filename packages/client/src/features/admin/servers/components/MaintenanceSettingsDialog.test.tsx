import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { MaintenanceSettingsDialog } from "@/features/admin/servers/components/MaintenanceSettingsDialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Settings =
  RouterOutput["admin"]["servers"]["maintenance"]["settings"]["get"];
type PlayerPage = RouterOutput["public"]["players"]["list"];

const STEVE_UUID = "8667ba71-b85a-4004-af54-457a9734eed7";

const SETTINGS: Settings = {
  motd: null,
  message: "&cBack soon, {server}",
  presets: {
    motd: "&6{server} is under maintenance",
    message: "&cMaintenance, back in {eta}",
  },
  allowedPlayers: [
    {
      uuid: "ec561538-f3fd-461d-aff5-086b22154bce",
      username: "Alex",
      source: "admin",
      addedByDiscordId: null,
    },
    {
      uuid: STEVE_UUID,
      username: "Steve",
      source: "manual",
      addedByDiscordId: "100000000000000002",
    },
  ],
};

function renderDialog(answers: Record<string, unknown> = {}) {
  const onOpenChange = vi.fn();
  const rendered = renderWith(
    <MaintenanceSettingsDialog serverId={1} open onOpenChange={onOpenChange} />,
    {
      answers: {
        "admin.servers.maintenance.settings.get": SETTINGS,
        ...answers,
      },
      user: ADMIN,
    },
  );
  return { ...rendered, onOpenChange };
}

function motd() {
  return screen.getByLabelText<HTMLTextAreaElement>("Server list MOTD");
}

function kickMessage() {
  return screen.getByLabelText<HTMLTextAreaElement>("Kick message");
}

function saveButton() {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "Save messages",
  });
}

describe("MaintenanceSettingsDialog", () => {
  it("starts from the stored message and the preset MOTD, with a preview", async () => {
    renderDialog();

    expect(
      (await screen.findByLabelText<HTMLTextAreaElement>("Server list MOTD"))
        .value,
    ).toBe("&6{server} is under maintenance");
    expect(kickMessage().value).toBe("&cBack soon, {server}");
    expect(
      screen.getByText("Rails 'n Sails is under maintenance"),
    ).toBeTruthy();
    expect(screen.getByText("Back soon, Rails 'n Sails")).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
  });

  it("saves a preset as null so it keeps following the preset", async () => {
    const { user, backend } = renderDialog({
      "admin.servers.maintenance.settings.update": { pushed: true },
    });

    await screen.findByLabelText("Server list MOTD");
    const resets = screen.getAllByRole("button", { name: "Reset to preset" });
    await user.click(resets[1]);
    expect(kickMessage().value).toBe("&cMaintenance, back in {eta}");
    await user.click(saveButton());

    expect(
      await screen.findByText(
        "Maintenance messages saved and pushed to the server",
      ),
    ).toBeTruthy();
    expect(
      backend.inputsOf("admin.servers.maintenance.settings.update"),
    ).toEqual([{ serverId: 1, motd: null, message: null }]);
  });

  it("saves an edited MOTD trimmed", async () => {
    const { user, backend } = renderDialog({
      "admin.servers.maintenance.settings.update": { pushed: false },
    });

    await screen.findByLabelText("Server list MOTD");
    await user.clear(motd());
    await user.type(motd(), "  &aBack at 6  ");
    await user.click(saveButton());

    expect(
      await screen.findByText(
        /the server is unreachable and will receive them/,
      ),
    ).toBeTruthy();
    expect(
      backend.inputsOf("admin.servers.maintenance.settings.update"),
    ).toEqual([
      { serverId: 1, motd: "&aBack at 6", message: "&cBack soon, {server}" },
    ]);
  });

  it("will not save an empty message", async () => {
    const { user } = renderDialog();

    await screen.findByLabelText("Server list MOTD");
    await user.clear(motd());

    expect(saveButton().disabled).toBe(true);
  });

  it("keeps admins on the allow list and removes a manual entry", async () => {
    const { user, backend } = renderDialog({
      "admin.servers.maintenance.allowedPlayers.delete": {
        username: "Steve",
        pushed: true,
      },
    });

    await screen.findByLabelText("Server list MOTD");
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove Alex" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Remove Steve" }));

    expect(
      await screen.findByText("Steve removed from the allow list"),
    ).toBeTruthy();
    expect(
      backend.inputsOf("admin.servers.maintenance.allowedPlayers.delete"),
    ).toEqual([{ serverId: 1, playerUuid: STEVE_UUID }]);
  });

  it("adds a searched player who is not allowed yet", async () => {
    const results: PlayerPage = {
      items: [
        {
          minecraftUuid: STEVE_UUID,
          minecraftUsername: "Steve",
          online: false,
          createdAt: "2026-01-01T10:00:00.000Z",
          currentServerId: null,
          lastSeen: "2026-11-27T10:00:00.000Z",
        },
        {
          minecraftUuid: "1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9",
          minecraftUsername: "Stevie",
          online: false,
          createdAt: "2026-01-01T10:00:00.000Z",
          currentServerId: null,
          lastSeen: "2026-11-27T10:00:00.000Z",
        },
      ],
      pagination: { page: 0, limit: 8, total: 2, totalPages: 1 },
    };
    const { user, backend } = renderDialog({
      "public.players.list": results,
      "admin.servers.maintenance.allowedPlayers.create": {
        username: "Stevie",
        pushed: false,
      },
    });

    await screen.findByLabelText("Server list MOTD");
    await user.type(
      screen.getByPlaceholderText("Add a player by Minecraft username"),
      "Stev",
    );
    await user.click(await screen.findByRole("button", { name: /Stevie/ }));

    expect(
      await screen.findByText(
        "Stevie added; the server is unreachable and will be synced when it's back",
      ),
    ).toBeTruthy();
    expect(
      backend.inputsOf("admin.servers.maintenance.allowedPlayers.create"),
    ).toEqual([
      { serverId: 1, playerUuid: "1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9" },
    ]);
    expect(backend.inputsOf("public.players.list")[0]).toEqual({
      minecraftUsername: "Stev",
      limit: 8,
      page: 0,
    });
  });

  it("says when the search finds nobody new", async () => {
    const { user } = renderDialog({
      "public.players.list": {
        items: [],
        pagination: { page: 0, limit: 8, total: 0, totalPages: 0 },
      },
    });

    await screen.findByLabelText("Server list MOTD");
    await user.type(
      screen.getByPlaceholderText("Add a player by Minecraft username"),
      "nobody",
    );

    expect(await screen.findByText("No matching players.")).toBeTruthy();
  });

  it("pushes the settings to the server and reports the changes", async () => {
    const { user, backend } = renderDialog({
      "admin.servers.maintenance.settings.push": {
        added: ["Steve"],
        removed: [],
      },
    });

    await screen.findByLabelText("Server list MOTD");
    await user.click(screen.getByRole("button", { name: "Push to server" }));

    expect(
      await screen.findByText(
        "Settings pushed to the server (+1 / -0 allowed players)",
      ),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.servers.maintenance.settings.push")).toEqual(
      [{ serverId: 1 }],
    );
  });

  it("reports a failed push", async () => {
    const { user } = renderDialog({
      "admin.servers.maintenance.settings.push": fails(
        "SERVICE_UNAVAILABLE",
        "Server offline",
      ),
    });

    await screen.findByLabelText("Server list MOTD");
    await user.click(screen.getByRole("button", { name: "Push to server" }));

    expect(await screen.findByText("Server offline")).toBeTruthy();
  });

  it("closes from the footer", async () => {
    const { user, onOpenChange } = renderDialog();

    await screen.findByLabelText("Server list MOTD");
    await user.click(screen.getAllByRole("button", { name: "Close" })[0]);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
