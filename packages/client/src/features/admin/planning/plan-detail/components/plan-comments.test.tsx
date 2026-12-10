import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlanComments } from "@/features/admin/planning/plan-detail/components/plan-comments";
import type { PlanningComment } from "@/features/admin/planning/types";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const COMMENTS: PlanningComment[] = [
  {
    id: 1,
    body: "Shops need **better** prices",
    sourceUrl: null,
    createdAt: "2026-11-20T10:00:00.000Z",
    author: {
      discordId: "100000000000000002",
      minecraftUuid: null,
      minecraftUsername: "Alex",
    },
  },
  {
    id: 2,
    body: "Summed up from the thread",
    sourceUrl: "https://discord.com/channels/1/2/3",
    createdAt: "2026-11-21T10:00:00.000Z",
    author: {
      discordId: "100000000000000009",
      minecraftUuid: null,
      minecraftUsername: null,
    },
  },
];

describe("PlanComments", () => {
  it("says when nobody has commented", () => {
    renderWith(<PlanComments itemId={5} comments={[]} />, { user: ADMIN });

    expect(screen.getByText("No comments yet.")).toBeTruthy();
  });

  it("shows each comment with its author and the discord source", () => {
    renderWith(<PlanComments itemId={5} comments={COMMENTS} />, {
      user: ADMIN,
    });

    expect(screen.getByText("Alex")).toBeTruthy();
    expect(screen.getByRole("strong").textContent).toBe("better");
    expect(screen.getByText("100000000000000009")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Summary of a Discord discussion" })
        .getAttribute("href"),
    ).toBe("https://discord.com/channels/1/2/3");
  });

  it("posts a comment and clears the box", async () => {
    const { user, backend } = renderWith(
      <PlanComments itemId={5} comments={[]} />,
      {
        user: ADMIN,
        answers: { "admin.planning.items.comments.create": undefined },
      },
    );

    const box = screen.getByRole("textbox", { name: "Add a comment" });
    await user.type(box, "Agreed");
    await user.click(screen.getByRole("button", { name: "Comment" }));

    await vi.waitFor(() => expect(box).toHaveProperty("value", ""));
    expect(backend.inputsOf("admin.planning.items.comments.create")).toEqual([
      { id: 5, body: "Agreed" },
    ]);
  });

  it("posts with ctrl and enter", async () => {
    const { user, backend } = renderWith(
      <PlanComments itemId={5} comments={[]} />,
      {
        user: ADMIN,
        answers: { "admin.planning.items.comments.create": undefined },
      },
    );

    await user.type(
      screen.getByRole("textbox", { name: "Add a comment" }),
      "Agreed{Control>}{Enter}{/Control}",
    );

    await vi.waitFor(() =>
      expect(backend.inputsOf("admin.planning.items.comments.create")).toEqual([
        { id: 5, body: "Agreed" },
      ]),
    );
  });

  it("will not post a blank comment", async () => {
    const { user, backend } = renderWith(
      <PlanComments itemId={5} comments={[]} />,
      {
        user: ADMIN,
      },
    );

    await user.type(
      screen.getByRole("textbox", { name: "Add a comment" }),
      "   {Control>}{Enter}{/Control}",
    );

    expect(screen.getByRole("button", { name: "Comment" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(backend.routes()).toEqual([]);
  });

  it("keeps the comment when posting fails", async () => {
    const { user } = renderWith(<PlanComments itemId={5} comments={[]} />, {
      user: ADMIN,
      answers: {
        "admin.planning.items.comments.create": fails(
          "NOT_FOUND",
          "Planning item not found",
        ),
      },
    });

    const box = screen.getByRole("textbox", { name: "Add a comment" });
    await user.type(box, "Agreed");
    await user.click(screen.getByRole("button", { name: "Comment" }));

    expect(await screen.findByText("Planning item not found")).toBeTruthy();
    expect(box).toHaveProperty("value", "Agreed");
  });
});
