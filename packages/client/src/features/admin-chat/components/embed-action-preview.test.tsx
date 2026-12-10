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
  it("shows six fields and counts the rest", () => {
    renderWith(
      <EmbedActionPreview embed={{ title: "Stats", fields: fields(9) }} />,
    );

    expect(screen.getByText("Field 6")).toBeTruthy();
    expect(screen.queryByText("Field 7")).toBeNull();
    expect(screen.getByText("+3 more")).toBeTruthy();
  });
});
