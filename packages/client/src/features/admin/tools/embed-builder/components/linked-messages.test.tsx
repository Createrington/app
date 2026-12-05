import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MessagePayload } from "@createrington/shared/api/embed";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { LinkedMessages } from "@/features/admin/tools/embed-builder/components/linked-messages";
import { DEFAULT_EMBED } from "@/features/admin/tools/embed-builder/payload";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Links = RouterOutput["admin"]["embeds"]["presets"]["links"]["list"];
type Channels = RouterOutput["admin"]["embeds"]["channels"];

const PAYLOAD: MessagePayload = {
  kind: "embed",
  embed: { ...DEFAULT_EMBED, title: "Rules" },
};

const LINKS: Links = {
  links: [
    {
      id: 1,
      presetId: 4,
      channelId: "c1",
      messageId: "900000000000000001",
      createdAt: "2026-11-01T10:00:00.000Z",
    },
    {
      id: 2,
      presetId: 4,
      channelId: "gone",
      messageId: "900000000000000002",
      createdAt: "2026-11-02T10:00:00.000Z",
    },
  ],
};

const CHANNELS: Channels = [
  {
    category: "information",
    categoryId: "cat1",
    channels: [{ name: "serverRules", id: "c1" }],
  },
];

function renderLinks(answers = {}, validateOrToast = () => true) {
  return renderWith(
    <LinkedMessages
      presetId={4}
      payload={PAYLOAD}
      bot="main"
      validateOrToast={validateOrToast}
    />,
    {
      answers: {
        "admin.embeds.presets.links.list": LINKS,
        "admin.embeds.channels": CHANNELS,
        ...answers,
      },
      user: ADMIN,
    },
  );
}

describe("LinkedMessages", () => {
  it("shows nothing while the preset has no linked messages", async () => {
    const { backend, container } = renderWith(
      <LinkedMessages
        presetId={4}
        payload={PAYLOAD}
        bot="main"
        validateOrToast={() => true}
      />,
      {
        answers: {
          "admin.embeds.presets.links.list": { links: [] },
          "admin.embeds.channels": CHANNELS,
        },
        user: ADMIN,
      },
    );

    await waitFor(() =>
      expect(backend.routes()).toContain("admin.embeds.presets.links.list"),
    );
    expect(container.textContent).toBe("");
  });

  it("lists each linked message with its channel when the channel is known", async () => {
    renderLinks();

    expect(await screen.findByText("Linked Messages (2)")).toBeTruthy();
    expect(await screen.findByText("#Server Rules")).toBeTruthy();
    expect(screen.getByText("900000000000000001")).toBeTruthy();
    expect(screen.getByText("900000000000000002")).toBeTruthy();
  });

  it("updates one linked message with the current message", async () => {
    const { backend, user } = renderLinks({
      "admin.embeds.presets.links.update": { messageId: "900000000000000001" },
    });
    await screen.findByText("Linked Messages (2)");

    await user.click(
      screen.getAllByRole("button", { name: "Update this message" })[0],
    );

    expect(await screen.findByText("Linked message updated")).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.links.update")).toEqual([
      {
        linkId: 1,
        bot: "main",
        ...PAYLOAD,
      } satisfies RouterInput["admin"]["embeds"]["presets"]["links"]["update"],
    ]);
  });

  it("does not update a linked message while the current one is invalid", async () => {
    const validate = vi.fn(() => false);
    const { backend, user } = renderLinks({}, validate);
    await screen.findByText("Linked Messages (2)");

    await user.click(
      screen.getAllByRole("button", { name: "Update this message" })[0],
    );

    expect(validate).toHaveBeenCalledOnce();
    expect(backend.inputsOf("admin.embeds.presets.links.update")).toEqual([]);
  });

  it("unlinks a message after confirming and reloads the list", async () => {
    let listed = 0;
    const { backend, user } = renderLinks({
      "admin.embeds.presets.links.list": () => {
        listed += 1;
        return listed === 1 ? LINKS : { links: LINKS.links.slice(1) };
      },
      "admin.embeds.presets.links.delete": undefined,
    });
    await screen.findByText("#Server Rules");

    await user.click(
      screen.getAllByRole("button", { name: "Unlink this message" })[0],
    );
    expect(await screen.findByText(/Currently linked in/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Unlink" }));

    expect(await screen.findByText("Message unlinked")).toBeTruthy();
    expect(backend.inputsOf("admin.embeds.presets.links.delete")).toEqual([
      { id: 1 },
    ]);
    expect(await screen.findByText("Linked Messages (1)")).toBeTruthy();
  });

  it("reports a linked message that could not be updated", async () => {
    const { user } = renderLinks({
      "admin.embeds.presets.links.update": fails(
        "NOT_FOUND",
        "Message no longer exists",
      ),
    });
    await screen.findByText("Linked Messages (2)");

    await user.click(
      screen.getAllByRole("button", { name: "Update this message" })[0],
    );

    expect(await screen.findByText("Message no longer exists")).toBeTruthy();
  });
});
