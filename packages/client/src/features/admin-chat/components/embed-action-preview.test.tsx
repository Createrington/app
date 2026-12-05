import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmbedActionPreview } from "@/features/admin-chat/components/embed-action-preview";
import { renderWith } from "@/test/render";

function fields(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    name: `Field ${i + 1}`,
    value: `Value ${i + 1}`,
    inline: false,
  }));
}

describe("EmbedActionPreview", () => {
  it("shows the parts of the embed the assistant filled in", () => {
    renderWith(
      <EmbedActionPreview
        embed={{
          author: "Createrington",
          title: "Restart tonight",
          description: "At 22:00 CET",
          footer: "See you soon",
          fields: fields(2),
        }}
      />,
    );

    expect(screen.getByText("Createrington")).toBeTruthy();
    expect(screen.getByText("Restart tonight")).toBeTruthy();
    expect(screen.getByText("At 22:00 CET")).toBeTruthy();
    expect(screen.getByText("Field 2")).toBeTruthy();
    expect(screen.getByText("Value 2")).toBeTruthy();
    expect(screen.getByText("See you soon")).toBeTruthy();
  });

  it("shows six fields and counts the rest", () => {
    renderWith(
      <EmbedActionPreview embed={{ title: "Stats", fields: fields(9) }} />,
    );

    expect(screen.getByText("Field 6")).toBeTruthy();
    expect(screen.queryByText("Field 7")).toBeNull();
    expect(screen.getByText("+3 more")).toBeTruthy();
  });
});
