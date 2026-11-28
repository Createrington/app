import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CellDate, CellText } from "@/components/cell-text";
import { renderWith } from "@/test/render";

const HOUR_MS = 60 * 60 * 1000;

function clipped(element: HTMLElement) {
  Object.defineProperty(element, "scrollWidth", { value: 300 });
  Object.defineProperty(element, "clientWidth", { value: 120 });
}

describe("CellText", () => {
  it("copies the full value when it can be copied", async () => {
    const { user } = renderWith(
      <CellText
        value="8667ba71-b85a-4004-af54-457a9734eed7"
        display="8667ba71"
        copy
      />,
    );

    await user.click(screen.getByRole("button", { name: "8667ba71" }));

    expect(await navigator.clipboard.readText()).toBe(
      "8667ba71-b85a-4004-af54-457a9734eed7",
    );
    expect(await screen.findByText("Copied to clipboard")).toBeTruthy();
  });

  it("shows the full value on hover when it displays something shorter", async () => {
    const { user } = renderWith(
      <CellText
        value="8667ba71-b85a-4004-af54-457a9734eed7"
        display="8667ba71"
      />,
    );

    await user.hover(screen.getByText("8667ba71"));

    expect((await screen.findByRole("tooltip")).textContent).toBe(
      "8667ba71-b85a-4004-af54-457a9734eed7",
    );
  });

  it("shows the full value on hover when the text is cut off", async () => {
    const { user } = renderWith(
      <CellText value="A very long server description" />,
    );
    const text = screen.getByText("A very long server description");
    clipped(text);

    await user.hover(text);

    expect((await screen.findByRole("tooltip")).textContent).toBe(
      "A very long server description",
    );
  });
});

describe("CellDate", () => {
  it("renders nothing without a date", () => {
    const { container } = renderWith(<CellDate value={null} />);

    expect(container.textContent).toBe("");
  });

  it("shows how long ago it was when asked to", () => {
    renderWith(
      <CellDate
        value={new Date(Date.now() - 3 * HOUR_MS).toISOString()}
        relative
      />,
    );

    expect(screen.getByText("3h ago")).toBeTruthy();
  });

  it("shows the calendar date by default", () => {
    const date = new Date("2026-03-14T12:00:00.000Z");
    renderWith(<CellDate value={date.toISOString()} />);

    expect(screen.getByText(date.toLocaleDateString())).toBeTruthy();
  });
});
