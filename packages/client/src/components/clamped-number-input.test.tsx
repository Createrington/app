import { useState } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClampedNumberInput } from "@/components/clamped-number-input";
import { renderWith } from "@/test/render";

function Controlled({
  initial = 5,
  integer,
  onValueChange,
}: {
  initial?: number;
  integer?: boolean;
  onValueChange: (value: number) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <ClampedNumberInput
      aria-label="Amount"
      value={value}
      min={1}
      max={10}
      integer={integer}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
    />
  );
}

function input(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("spinbutton", { name: "Amount" });
}

describe("ClampedNumberInput", () => {
  it("passes a value inside the range on as it is typed", async () => {
    const onValueChange = vi.fn();
    const { user } = renderWith(<Controlled onValueChange={onValueChange} />);

    await user.clear(input());
    await user.type(input(), "7");

    expect(onValueChange).toHaveBeenLastCalledWith(7);
  });

  it("holds a value outside the range until the field loses focus", async () => {
    const onValueChange = vi.fn();
    const { user } = renderWith(<Controlled onValueChange={onValueChange} />);

    await user.clear(input());
    await user.type(input(), "42");
    expect(onValueChange).not.toHaveBeenCalledWith(42);
    expect(input().value).toBe("42");

    await user.tab();

    expect(onValueChange).toHaveBeenLastCalledWith(10);
    expect(input().value).toBe("10");
  });

  it("raises a value below the range to the minimum on blur", async () => {
    const onValueChange = vi.fn();
    const { user } = renderWith(<Controlled onValueChange={onValueChange} />);

    await user.clear(input());
    await user.type(input(), "0");
    await user.tab();

    expect(onValueChange).toHaveBeenLastCalledWith(1);
    expect(input().value).toBe("1");
  });

  it("goes back to the last good value when the field is left empty", async () => {
    const onValueChange = vi.fn();
    const { user } = renderWith(
      <Controlled initial={4} onValueChange={onValueChange} />,
    );

    await user.clear(input());
    await user.tab();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe("4");
  });

  it("rounds to a whole number when it only takes integers", async () => {
    const onValueChange = vi.fn();
    const { user } = renderWith(
      <Controlled integer onValueChange={onValueChange} />,
    );

    await user.clear(input());
    await user.type(input(), "3.6");
    await user.tab();

    expect(onValueChange).toHaveBeenLastCalledWith(4);
    expect(input().value).toBe("4");
  });

  it("still runs the blur handler it was given", async () => {
    const onBlur = vi.fn();
    const { user } = renderWith(
      <ClampedNumberInput
        aria-label="Amount"
        value={3}
        min={1}
        max={10}
        onValueChange={vi.fn()}
        onBlur={onBlur}
      />,
    );

    await user.click(input());
    await user.tab();

    expect(onBlur).toHaveBeenCalledOnce();
  });
});
