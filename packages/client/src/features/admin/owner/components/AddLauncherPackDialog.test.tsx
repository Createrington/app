import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { AddLauncherPackDialog } from "@/features/admin/owner/components/AddLauncherPackDialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Packs = RouterOutput["owner"]["launcherPacks"];

const CANDIDATES: Packs["candidates"] = {
  modpacks: [
    {
      id: 4,
      name: "Rails 'n Sails",
      curseforgeProjectId: 123456,
      serverId: 1,
    },
    { id: 5, name: "Test Pack", curseforgeProjectId: null, serverId: 2 },
  ],
};

const CREATED: Packs["create"] = {
  id: 9,
  slug: "rails-n-sails",
  source: "curseforge",
  position: 3,
  enabled: true,
  createdAt: "2026-11-28T10:00:00.000Z",
};

function renderDialog(answers: Record<string, unknown> = {}) {
  const onClose = vi.fn();
  const onAdded = vi.fn();
  const rendered = renderWith(
    <AddLauncherPackDialog open onClose={onClose} onAdded={onAdded} />,
    {
      answers: {
        "owner.launcherPacks.candidates": CANDIDATES,
        ...answers,
      },
      user: ADMIN,
    },
  );
  return { ...rendered, onClose, onAdded };
}

function slug() {
  return screen.getByLabelText<HTMLInputElement>("Slug");
}

function offerButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Offer pack" });
}

async function pick(
  user: ReturnType<typeof renderDialog>["user"],
  name: RegExp,
) {
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Modpack" }).textContent).toBe(
      "Pick a modpack",
    ),
  );
  await user.click(screen.getByRole("combobox", { name: "Modpack" }));
  await user.click(await screen.findByRole("option", { name }));
}

describe("AddLauncherPackDialog", () => {
  it("suggests a slug from the modpack name and offers the pack", async () => {
    const { user, backend, onAdded, onClose } = renderDialog({
      "owner.launcherPacks.create": CREATED,
    });

    expect(offerButton().disabled).toBe(true);
    await pick(user, /^Rails 'n Sails$/);

    expect(slug().value).toBe("rails-n-sails");
    expect(
      screen.getByRole("combobox", { name: "Releases from" }).textContent,
    ).toBe("CurseForge");
    await user.click(offerButton());

    expect(
      await screen.findByText('Offering "rails-n-sails" to the launcher'),
    ).toBeTruthy();
    expect(backend.inputsOf("owner.launcherPacks.create")).toEqual([
      { slug: "rails-n-sails", modpackId: 4, source: "curseforge" },
    ]);
    expect(onAdded).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("uses the sandbox for a modpack without a CurseForge project", async () => {
    const { user } = renderDialog();

    await pick(user, /Test Pack/);

    expect(
      screen.getByRole("combobox", { name: "Releases from" }).textContent,
    ).toBe("Sandbox");
    await user.click(screen.getByRole("combobox", { name: "Releases from" }));
    expect(
      (await screen.findByRole("option", { name: "CurseForge" })).getAttribute(
        "aria-disabled",
      ),
    ).toBe("true");
  });

  it("keeps a slug the owner typed when the modpack changes", async () => {
    const { user } = renderDialog();

    await pick(user, /^Rails 'n Sails$/);
    await user.clear(slug());
    await user.type(slug(), "My-Pack");
    expect(slug().value).toBe("my-pack");

    await user.click(screen.getByRole("combobox", { name: "Modpack" }));
    await user.click(await screen.findByRole("option", { name: /Test Pack/ }));

    expect(slug().value).toBe("my-pack");
  });

  it("refuses a slug that breaks the rules or is reserved", async () => {
    const { user } = renderDialog();

    await pick(user, /^Rails 'n Sails$/);
    await user.clear(slug());
    await user.type(slug(), "bad--slug");
    expect(offerButton().disabled).toBe(true);

    await user.clear(slug());
    await user.type(slug(), "files");
    expect(offerButton().disabled).toBe(true);
  });

  it("says when every modpack is already offered", async () => {
    renderDialog({ "owner.launcherPacks.candidates": { modpacks: [] } });

    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Modpack" }).textContent,
      ).toBe("Every modpack is already offered"),
    );
  });

  it("stays open when the server refuses the pack", async () => {
    const { user, onClose } = renderDialog({
      "owner.launcherPacks.create": fails("CONFLICT", "Slug already used"),
    });

    await pick(user, /^Rails 'n Sails$/);
    await user.click(offerButton());

    expect(await screen.findByText("Slug already used")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
