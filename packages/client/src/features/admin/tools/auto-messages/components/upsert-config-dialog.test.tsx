import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UpsertConfigDialog } from "@/features/admin/tools/auto-messages/components/upsert-config-dialog";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Config = RouterOutput["admin"]["autoMessages"]["configs"]["list"][number];

const CHANNELS: RouterOutput["admin"]["autoMessages"]["channels"] = [
  {
    category: "community",
    categoryId: "900",
    channels: [
      { name: "general", id: "901" },
      { name: "tips", id: "902" },
    ],
  },
];

const CREATED = "2026-11-01T10:00:00.000Z";

const CONFIG: Config = {
  id: 1,
  channelId: "901",
  name: "Rails Tips",
  enabled: true,
  intervalMinutes: 90,
  rotationMode: "random",
  currentIndex: 0,
  createdAt: CREATED,
  updatedAt: CREATED,
  messageCount: 2,
};

const SAVED = {
  id: 1,
  channelId: "902",
  name: "Rails Tips",
  enabled: false,
  intervalMinutes: 60,
  rotationMode: "sequential",
  currentIndex: 0,
  createdAt: CREATED,
  updatedAt: CREATED,
} as const;

function renderDialog(config: Config | null, answers: Answers = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <UpsertConfigDialog
      open
      onClose={onClose}
      config={config}
      channels={CHANNELS}
    />,
    { user: ADMIN, answers },
  );
  return { ...rendered, onClose };
}

async function pickChannel(
  user: ReturnType<typeof renderDialog>["user"],
  name: string,
) {
  await user.click(screen.getByRole("combobox", { name: "Channel" }));
  await user.click(await screen.findByRole("option", { name }));
}

describe("UpsertConfigDialog", () => {
  it("creates a config with the defaults and the picked channel", async () => {
    const { user, backend, onClose } = renderDialog(null, {
      "admin.autoMessages.configs.create": SAVED,
    });

    await user.type(screen.getByLabelText("Name"), "  Rails Tips ");
    await pickChannel(user, "#tips");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("Config created")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.configs.create")).toEqual([
      {
        name: "Rails Tips",
        channelId: "902",
        intervalMinutes: 60,
        rotationMode: "sequential",
        enabled: false,
      },
    ] satisfies RouterInput["admin"]["autoMessages"]["configs"]["create"][]);
    expect(onClose).toHaveBeenCalled();
  });

  it("asks for a name and a channel", async () => {
    const { user, backend } = renderDialog(null);

    await user.type(screen.getByLabelText("Name"), "Rails Tips");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(
      await screen.findByText("Name and channel are required"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.configs.create")).toEqual([]);
  });

  it("blocks an interval outside one minute to seven days", async () => {
    const { user } = renderDialog(null);
    const interval = screen.getByLabelText("Interval (minutes)");

    await user.clear(interval);
    await user.type(interval, "10081");

    expect(
      screen.getByText("Enter a whole number of minutes from 1 to 10080"),
    ).toBeTruthy();
    expect(interval.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("button", { name: "Create" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("saves every changed field of an existing config", async () => {
    const { user, backend } = renderDialog(CONFIG, {
      "admin.autoMessages.configs.update": SAVED,
    });

    expect(screen.getByRole("combobox", { name: "Channel" }).textContent).toBe(
      "#general (community)",
    );
    await pickChannel(user, "#tips");
    const interval = screen.getByLabelText("Interval (minutes)");
    await user.clear(interval);
    await user.type(interval, "60");
    await user.click(screen.getByRole("tab", { name: "Sequential" }));
    await user.click(screen.getByRole("checkbox", { name: "Enabled" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Config updated")).toBeTruthy();
    expect(backend.inputsOf("admin.autoMessages.configs.update")).toEqual([
      {
        id: 1,
        name: "Rails Tips",
        channelId: "902",
        intervalMinutes: 60,
        rotationMode: "sequential",
        enabled: false,
      },
    ] satisfies RouterInput["admin"]["autoMessages"]["configs"]["update"][]);
  });

  it("stays open when the save fails", async () => {
    const { user, onClose } = renderDialog(CONFIG, {
      "admin.autoMessages.configs.update": fails(
        "NOT_FOUND",
        "Config not found",
      ),
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Config not found")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
