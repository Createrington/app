import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type {
  ComponentNode,
  ComponentTextDisplay,
} from "@createrington/shared/api/embed";
import type { RouterOutput } from "@/lib/trpc";
import { ComponentTreeEditor } from "@/features/admin/tools/embed-builder/components-v2/component-tree-editor";
import { ADMIN, renderWith } from "@/test/render";

const LOOKUPS = {
  "admin.embeds.channels":
    [] satisfies RouterOutput["admin"]["embeds"]["channels"],
  "admin.embeds.roles": [] satisfies RouterOutput["admin"]["embeds"]["roles"],
  "admin.embeds.colors": [] satisfies RouterOutput["admin"]["embeds"]["colors"],
};

const text = (content: string): ComponentTextDisplay => ({
  type: "text",
  content,
});

function renderTree(initial: ComponentNode[] = []) {
  const tree = { current: initial };
  function Harness() {
    const [components, setComponents] = useState(initial);
    tree.current = components;
    return (
      <ComponentTreeEditor components={components} onChange={setComponents} />
    );
  }
  return {
    ...renderWith(<Harness />, { answers: LOOKUPS, user: ADMIN }),
    tree,
  };
}

describe("ComponentTreeEditor", () => {
  it("starts empty and adds a component from the menu", async () => {
    const { user, tree } = renderTree();
    expect(
      screen.getByText("No components yet. Add one to get started."),
    ).toBeTruthy();
    expect(screen.getByText("0/40")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Add component" }));
    await user.click(await screen.findByRole("menuitem", { name: "Text" }));

    expect(tree.current).toEqual([{ type: "text", content: "" }]);
    expect(screen.getByText("1/40")).toBeTruthy();
  });

  it("edits the text of a text component", async () => {
    const { user, tree } = renderTree([text("")]);

    await user.type(
      screen.getByPlaceholderText("Markdown supported"),
      "Welcome",
    );

    expect(tree.current).toEqual([text("Welcome")]);
  });

  it("moves and removes top level components", async () => {
    const { user, tree } = renderTree([text("first"), text("second")]);
    const [firstUp] = screen.getAllByRole("button", { name: "Move up" });
    const [, secondDown] = screen.getAllByRole("button", { name: "Move down" });
    expect(firstUp).toHaveProperty("disabled", true);
    expect(secondDown).toHaveProperty("disabled", true);

    await user.click(screen.getAllByRole("button", { name: "Move down" })[0]);
    expect(tree.current).toEqual([text("second"), text("first")]);

    await user.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    expect(tree.current).toEqual([text("first")]);
  });

  it("counts nested components and adds children to a container", async () => {
    const { user, tree } = renderTree([
      { type: "container", spoiler: false, components: [text("inside")] },
    ]);
    expect(screen.getByText("2/40")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Add to container" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Separator" }),
    );

    expect(tree.current).toEqual([
      {
        type: "container",
        spoiler: false,
        components: [
          text("inside"),
          { type: "separator", divider: true, spacing: 1 },
        ],
      },
    ]);
    expect(screen.getByText("3/40")).toBeTruthy();
  });

  it("offers no container inside a container", async () => {
    const { user } = renderTree([
      { type: "container", spoiler: false, components: [] },
    ]);

    await user.click(screen.getByRole("button", { name: "Add to container" }));
    await screen.findByRole("menuitem", { name: "Text" });

    expect(screen.queryByRole("menuitem", { name: "Container" })).toBeNull();
  });

  it("stops adding once Discord's component limit is reached", () => {
    renderTree(Array.from({ length: 40 }, (_, i) => text(`line ${i}`)));

    expect(screen.getByText("40/40")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Add component" }),
    ).toHaveProperty("disabled", true);
  });

  it("only offers components that still fit under the limit", async () => {
    const { user } = renderTree(
      Array.from({ length: 39 }, (_, i) => text(`line ${i}`)),
    );

    await user.click(screen.getByRole("button", { name: "Add component" }));

    const container = await screen.findByRole("menuitem", {
      name: "Container",
    });
    expect(container.getAttribute("aria-disabled")).toBe("true");
    expect(
      screen
        .getByRole("menuitem", { name: "Text" })
        .getAttribute("aria-disabled"),
    ).toBeNull();
  });

  it("keeps at least one image in a gallery and adds more", async () => {
    const { user, tree } = renderTree([
      { type: "media_gallery", items: [{ url: "", spoiler: false }] },
    ]);
    expect(screen.getByRole("button", { name: "Remove image" })).toHaveProperty(
      "disabled",
      true,
    );

    await user.click(screen.getByRole("button", { name: "Add image" }));
    await user.type(
      screen.getAllByPlaceholderText("https://...")[1],
      "https://x.y/a.png",
    );

    expect(tree.current).toEqual([
      {
        type: "media_gallery",
        items: [
          { url: "", spoiler: false },
          { url: "https://x.y/a.png", spoiler: false },
        ],
      },
    ]);
  });

  it("adds buttons to a row up to Discord's five", async () => {
    const { user, tree } = renderTree([
      {
        type: "action_row",
        components: Array.from({ length: 4 }, () => ({
          type: "button" as const,
          label: "Go",
          url: "https://a.b",
        })),
      },
    ]);

    await user.click(screen.getByRole("button", { name: "Add button" }));

    expect(
      tree.current[0].type === "action_row" && tree.current[0].components,
    ).toHaveLength(5);
    expect(screen.queryByRole("button", { name: "Add button" })).toBeNull();
  });

  it("swaps a section's thumbnail for a button", async () => {
    const { user, tree } = renderTree([
      {
        type: "section",
        components: [text("Hi")],
        accessory: {
          type: "thumbnail",
          url: "https://x.y/t.png",
          spoiler: false,
        },
      },
    ]);

    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(await screen.findByRole("option", { name: "Button" }));

    expect(tree.current).toEqual([
      {
        type: "section",
        components: [text("Hi")],
        accessory: { type: "button", label: "Button", url: "" },
      },
    ]);
  });
});
