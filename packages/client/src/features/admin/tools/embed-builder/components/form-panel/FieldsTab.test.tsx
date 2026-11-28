import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { EmbedField } from "@createrington/shared/api/embed";
import type { RouterOutput } from "@/lib/trpc";
import { FieldsTab } from "@/features/admin/tools/embed-builder/components/form-panel/FieldsTab";
import type { FocusTarget } from "@/features/admin/tools/embed-builder/focus";
import { DEFAULT_EMBED } from "@/features/admin/tools/embed-builder/payload";
import { ADMIN, renderWith } from "@/test/render";

const LOOKUPS = {
  "admin.embeds.channels":
    [] satisfies RouterOutput["admin"]["embeds"]["channels"],
  "admin.embeds.roles": [] satisfies RouterOutput["admin"]["embeds"]["roles"],
};

const field = (name: string, value = "v", inline = false): EmbedField => ({
  name,
  value,
  inline,
});

function renderFields(fields: EmbedField[] = []) {
  const embed = { current: { ...DEFAULT_EMBED, fields } };
  function Harness() {
    const [data, setData] = useState(embed.current);
    const [focused, setFocused] = useState<FocusTarget | null>(null);
    embed.current = data;
    return (
      <FieldsTab
        data={data}
        set={(updates) => setData((prev) => ({ ...prev, ...updates }))}
        focused={focused}
        setFocused={setFocused}
      />
    );
  }
  return {
    ...renderWith(<Harness />, { answers: LOOKUPS, user: ADMIN }),
    embed,
  };
}

function names() {
  return screen
    .getAllByPlaceholderText(/^Field \d+ name$/)
    .map((input) => (input as HTMLInputElement).value);
}

describe("FieldsTab", () => {
  it("adds the first field from the empty state and focuses its name", async () => {
    const { user, embed } = renderFields();
    expect(screen.getByText("No fields yet")).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Add your first field" }),
    );

    expect(embed.current.fields).toEqual([field("", "")]);
    expect(document.activeElement).toBe(
      screen.getByPlaceholderText("Field 1 name"),
    );
    expect(screen.getByText("1/25")).toBeTruthy();
  });

  it("edits a field's name, value and inline flag", async () => {
    const { user, embed } = renderFields([field("", "")]);

    await user.type(screen.getByPlaceholderText("Field 1 name"), "Players");
    await user.type(
      screen.getByPlaceholderText("Supports markdown and mentions"),
      "12 online",
    );
    await user.click(screen.getByRole("checkbox", { name: "Inline" }));

    expect(embed.current.fields).toEqual([field("Players", "12 online", true)]);
  });

  it("moves a field up and down", async () => {
    const { user } = renderFields([field("a"), field("b"), field("c")]);
    const ups = screen.getAllByRole("button", { name: "Move up" });
    const downs = screen.getAllByRole("button", { name: "Move down" });
    expect(ups[0]).toHaveProperty("disabled", true);
    expect(downs[2]).toHaveProperty("disabled", true);

    await user.click(downs[0]);
    expect(names()).toEqual(["b", "a", "c"]);

    await user.click(screen.getAllByRole("button", { name: "Move up" })[2]);
    expect(names()).toEqual(["b", "c", "a"]);
  });

  it("duplicates a field right below it", async () => {
    const { user, embed } = renderFields([field("a", "1"), field("b", "2")]);

    await user.click(screen.getAllByRole("button", { name: "Duplicate" })[0]);

    expect(embed.current.fields).toEqual([
      field("a", "1"),
      field("a", "1"),
      field("b", "2"),
    ]);
  });

  it("deletes a field", async () => {
    const { user, embed } = renderFields([field("a"), field("b")]);

    await user.click(screen.getAllByRole("button", { name: "Delete" })[0]);

    expect(embed.current.fields).toEqual([field("b")]);
    expect(names()).toEqual(["b"]);
  });

  it("stops adding and duplicating at Discord's 25 fields", () => {
    renderFields(Array.from({ length: 25 }, (_, i) => field(`f${i}`)));

    expect(screen.getByText("25/25")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add field" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(
      screen
        .getAllByRole("button", { name: "Duplicate" })
        .every((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
  });
});
