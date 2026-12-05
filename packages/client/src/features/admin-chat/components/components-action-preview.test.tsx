import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ComponentNode } from "@createrington/shared/api/embed";
import { ComponentsActionPreview } from "@/features/admin-chat/components/components-action-preview";
import { renderWith } from "@/test/render";

const ANNOUNCEMENT: ComponentNode[] = [
  {
    type: "container",
    accentColor: 0xff8800,
    spoiler: false,
    components: [
      { type: "text", content: "Season 3 is live" },
      { type: "separator", divider: true, spacing: 1 },
      {
        type: "media_gallery",
        items: [
          { url: "https://cdn.createrington.com/a.png", spoiler: false },
          { url: "https://cdn.createrington.com/b.png", spoiler: false },
        ],
      },
      {
        type: "section",
        components: [{ type: "text", content: "Grab the new pack" }],
        accessory: {
          type: "button",
          label: "Download",
          url: "https://createrington.com/launcher",
          emoji: "<:pack:123456789012345678>",
        },
      },
      {
        type: "action_row",
        components: [
          {
            type: "button",
            label: "Rules",
            url: "https://createrington.com/rules",
          },
          {
            type: "button",
            label: "Map",
            url: "https://createrington.com/map",
          },
        ],
      },
    ],
  },
];

describe("ComponentsActionPreview", () => {
  it("sketches every part of the message, nested ones included", () => {
    renderWith(<ComponentsActionPreview components={ANNOUNCEMENT} />);

    expect(screen.getByText("Season 3 is live")).toBeTruthy();
    expect(screen.getByText(/2 images/)).toBeTruthy();
    expect(screen.getByText("Grab the new pack")).toBeTruthy();
    expect(screen.getByText("Download")).toBeTruthy();
    expect(screen.getByRole("img", { name: ":pack:" })).toBeTruthy();
    expect(screen.getByText("Rules")).toBeTruthy();
    expect(screen.getByText("Map")).toBeTruthy();
  });

  it("marks a section with a thumbnail instead of a button", () => {
    renderWith(
      <ComponentsActionPreview
        components={[
          {
            type: "section",
            components: [{ type: "text", content: "New spawn" }],
            accessory: {
              type: "thumbnail",
              url: "https://cdn.createrington.com/spawn.png",
              spoiler: false,
            },
          },
        ]}
      />,
    );

    expect(screen.getByText("New spawn")).toBeTruthy();
    expect(screen.getByText("🖼")).toBeTruthy();
  });

  it("says when there is nothing to show", () => {
    renderWith(<ComponentsActionPreview components={[]} />);

    expect(screen.getByText("No components")).toBeTruthy();
  });
});
