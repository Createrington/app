import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { AddModsDialog } from "@/features/admin/workshop/workshop-admin-detail/components/AddModsDialog";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Hit = RouterOutput["admin"]["workshops"]["searchProjects"][number];
type SearchInput = RouterInput["admin"]["workshops"]["searchProjects"];

function hit(id: number, name: string, extra: Partial<Hit> = {}): Hit {
  return {
    id,
    classId: 6,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    summary: null,
    websiteUrl: `https://www.curseforge.com/minecraft/mc-mods/${id}`,
    thumbnailUrl: null,
    primaryAuthor: null,
    downloadCount: 1000,
    inModpack: false,
    rejected: false,
    claimed: false,
    ...extra,
  };
}

const HITS = [
  hit(1, "Sodium"),
  hit(2, "Iris"),
  hit(3, "Lithium", { claimed: true }),
  hit(4, "Phosphor", { rejected: true }),
  hit(5, "Create", { inModpack: true }),
];

function renderDialog(answers: Record<string, unknown> = {}) {
  const onAdded = vi.fn();
  const onOpenChange = vi.fn();
  const rendered = renderWith(
    <AddModsDialog
      open
      onOpenChange={onOpenChange}
      workshopId={7}
      workshopClassId={6}
      onAdded={onAdded}
    />,
    {
      user: ADMIN,
      answers: { "admin.workshops.searchProjects": HITS, ...answers },
    },
  );
  return { ...rendered, onAdded, onOpenChange };
}

async function search(
  user: ReturnType<typeof renderDialog>["user"],
  text: string,
) {
  await user.type(screen.getByPlaceholderText("Search CurseForge..."), text);
}

describe("AddModsDialog", () => {
  it("blocks projects already in the workshop, ruled out or in the base pack", async () => {
    const { user, backend } = renderDialog();

    await search(user, "perf");

    expect(
      await screen.findByRole("button", { name: /Sodium/ }),
    ).toHaveProperty("disabled", false);
    expect(
      screen.getByRole("button", { name: /Lithium.*In workshop/ }),
    ).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: /Phosphor/ })).toHaveProperty(
      "disabled",
      true,
    );
    expect(
      screen.getByRole("button", { name: /Create.*In base pack/ }),
    ).toHaveProperty("disabled", true);
    expect(backend.inputsOf("admin.workshops.searchProjects")).toEqual([
      { workshopId: 7, query: "perf", classId: 6 },
    ]);
  });

  it("adds the picked projects as approved with the note", async () => {
    const { user, backend, onAdded, onOpenChange } = renderDialog({
      "admin.workshops.addMods": [{ id: 1 }, { id: 2 }],
    });

    await search(user, "perf");
    await user.click(await screen.findByRole("button", { name: /Sodium/ }));
    await user.click(screen.getByRole("button", { name: /Iris/ }));
    expect(
      screen.getByRole("button", { name: /Sodium.*Selected/ }),
    ).toHaveProperty("disabled", true);
    await user.type(
      screen.getByLabelText("Note (Optional)"),
      "  Performance pass for the season  ",
    );
    await user.click(screen.getByRole("button", { name: "Add 2 as Approved" }));

    expect(
      await screen.findByText("Added 2 projects as approved"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.addMods")).toEqual([
      {
        workshopId: 7,
        projectIds: [1, 2],
        note: "Performance pass for the season",
      },
    ]);
    expect(onAdded).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("drops a picked project with its remove button", async () => {
    const { user } = renderDialog();

    await search(user, "perf");
    await user.click(await screen.findByRole("button", { name: /Sodium/ }));
    await user.click(screen.getByRole("button", { name: "Remove Sodium" }));

    expect(
      screen.getByRole("button", { name: "Add as Approved" }),
    ).toHaveProperty("disabled", true);
  });

  it("wants a note of ten characters or none at all", async () => {
    const { user } = renderDialog();

    await search(user, "perf");
    await user.click(await screen.findByRole("button", { name: /Sodium/ }));
    await user.type(screen.getByLabelText("Note (Optional)"), "short");

    expect(
      screen.getByText("Give it at least 10 characters, or leave it empty."),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Add 1 as Approved" }),
    ).toHaveProperty("disabled", true);
  });

  it("searches resource packs when that type is picked", async () => {
    const { user, backend } = renderDialog({
      "admin.workshops.searchProjects": (input: SearchInput) =>
        input.classId === 12 ? [] : HITS,
    });

    const types = screen.getByRole("group", { name: "Project type" });
    await user.click(
      within(types).getByRole("button", { name: "Resource packs" }),
    );
    await search(user, "faithful");

    expect(
      await screen.findByText("No compatible resource packs found"),
    ).toBeTruthy();
    await waitFor(() =>
      expect(backend.inputsOf("admin.workshops.searchProjects")).toEqual([
        { workshopId: 7, query: "faithful", classId: 12 },
      ]),
    );
  });

  it("says when the search fails", async () => {
    const { user } = renderDialog({
      "admin.workshops.searchProjects": fails("BAD_REQUEST", "CurseForge down"),
    });

    await search(user, "perf");

    expect(
      await screen.findByText("Search failed. Try again in a moment."),
    ).toBeTruthy();
  });
});
