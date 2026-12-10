import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AssigneePicker } from "@/features/admin/planning/components/assignee-picker";
import { renderWith } from "@/test/render";

const ADMINS = {
  admins: [
    {
      discordId: "1",
      username: "alex",
      minecraftUsername: "Alex",
      minecraftUuid: null,
    },
    {
      discordId: "2",
      username: "steve",
      minecraftUsername: "Steve",
      minecraftUuid: null,
    },
  ],
};

describe("AssigneePicker", () => {
  it("says nobody is assigned before anyone is picked", async () => {
    renderWith(<AssigneePicker value={[]} onChange={vi.fn()} />, {
      answers: { "admin.planning.admins.list": ADMINS },
    });

    expect(screen.getByText("Nobody yet")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Assign" })).toHaveProperty(
        "disabled",
        false,
      ),
    );
  });

  it("adds an admin ticked in the list", async () => {
    const onChange = vi.fn();
    const { user } = renderWith(
      <AssigneePicker value={["1"]} onChange={onChange} />,
      { answers: { "admin.planning.admins.list": ADMINS } },
    );

    const assign = screen.getByRole("button", { name: "Assign" });
    await waitFor(() => expect(assign).toHaveProperty("disabled", false));
    await user.click(assign);
    const boxes = await screen.findAllByRole("checkbox");
    await user.click(boxes[1]);

    expect(onChange).toHaveBeenCalledWith(["1", "2"]);
  });
});
