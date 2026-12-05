import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownField } from "@/features/admin/planning/components/markdown-field";
import { ADMIN, renderWith } from "@/test/render";

function Field({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <MarkdownField
      id="body"
      label="Description"
      value={value}
      onChange={setValue}
      rows={4}
      maxLength={100}
    />
  );
}

describe("MarkdownField", () => {
  it("previews what was written as markdown", async () => {
    const { user } = renderWith(<Field />, { user: ADMIN });

    await user.type(screen.getByLabelText("Description"), "## Shops");
    await user.click(screen.getByRole("tab", { name: "Preview" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "Shops" }),
    ).toBeTruthy();
  });

  it("says there is nothing to preview for blank text", async () => {
    const { user } = renderWith(<Field initial="   " />, { user: ADMIN });

    await user.click(screen.getByRole("tab", { name: "Preview" }));

    expect(await screen.findByText("Nothing to preview.")).toBeTruthy();
  });

  it("keeps the text when switching back to write", async () => {
    const { user } = renderWith(<Field initial="Draft text" />, {
      user: ADMIN,
    });

    await user.click(screen.getByRole("tab", { name: "Preview" }));
    await user.click(screen.getByRole("tab", { name: "Write" }));

    expect(await screen.findByLabelText("Description")).toHaveProperty(
      "value",
      "Draft text",
    );
  });
});
