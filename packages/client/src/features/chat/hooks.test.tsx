import { useRef } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAutoResize } from "@/features/chat/hooks";
import { renderWith } from "@/test/render";

function GrowingBox({
  value,
  contentHeight,
}: {
  value: string;
  contentHeight: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useAutoResize(ref, value, 3);
  return (
    <textarea
      ref={(element) => {
        ref.current = element;
        if (element) {
          Object.defineProperty(element, "scrollHeight", {
            configurable: true,
            get: () => contentHeight,
          });
        }
      }}
      value={value}
      readOnly
      style={{ lineHeight: "20px", paddingTop: "8px", paddingBottom: "8px" }}
    />
  );
}

describe("useAutoResize", () => {
  it("grows the box to fit what is written", () => {
    renderWith(<GrowingBox value="two\nlines" contentHeight={56} />);

    const box = screen.getByRole("textbox");
    expect(box.style.height).toBe("56px");
    expect(box.style.overflow).toBe("hidden");
  });

  it("stops growing at the row limit and scrolls instead", () => {
    renderWith(<GrowingBox value={"line\n".repeat(10)} contentHeight={216} />);

    const box = screen.getByRole("textbox");
    expect(box.style.height).toBe("76px");
    expect(box.style.overflow).toBe("auto");
  });
});
