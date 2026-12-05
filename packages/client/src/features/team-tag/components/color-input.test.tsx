import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ColorInput } from "@/features/team-tag/components/color-input";
import { renderWith } from "@/test/render";

function renderInput(value = 0xd9a441) {
  const onChange = vi.fn();
  const rendered = renderWith(
    <ColorInput label="Plate" value={value} onChange={onChange}>
      <span>Plate</span>
    </ColorInput>,
  );
  return { ...rendered, onChange };
}

function hex() {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Plate hex" });
}

describe("ColorInput", () => {
  it("shows the colour as upper case hex", () => {
    renderInput(0x0a0b0c);

    expect(hex().value).toBe("0A0B0C");
  });

  it("sets the colour once six hex digits are typed", async () => {
    const { user, onChange } = renderInput();

    await user.clear(hex());
    await user.type(hex(), "ff00a");
    expect(onChange).not.toHaveBeenCalled();
    await user.type(hex(), "b");

    expect(onChange).toHaveBeenCalledExactlyOnceWith(0xff00ab);
  });

  it("ignores characters that are not hex", async () => {
    const { user } = renderInput();

    await user.clear(hex());
    await user.type(hex(), "#zz12");

    expect(hex().value).toBe("12");
  });

  it("goes back to the current colour when left half typed", async () => {
    const { user, onChange } = renderInput(0xd9a441);

    await user.clear(hex());
    await user.type(hex(), "12");
    await user.tab();

    expect(hex().value).toBe("D9A441");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("sets the colour from the swatch picker", () => {
    const { onChange } = renderInput();

    fireEvent.change(screen.getByLabelText("Plate colour"), {
      target: { value: "#2d5b8a" },
    });

    expect(onChange).toHaveBeenCalledWith(0x2d5b8a);
  });
});
