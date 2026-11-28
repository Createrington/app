import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Sensitive } from "@/features/settings/components/Sensitive";
import { renderWith } from "@/test/render";

function decoyOf(button: HTMLElement) {
  return button.querySelector("[aria-hidden]")?.textContent ?? "";
}

describe("Sensitive", () => {
  it("toggles between hidden and revealed", async () => {
    const { user } = renderWith(
      <Sensitive value="203.0.113.7" label="IP address" />,
    );

    const button = screen.getByRole("button", { name: "Reveal IP address" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("title")).toBe("Click to reveal");

    await user.click(button);
    expect(button.getAttribute("aria-label")).toBe("Hide IP address");
    expect(button.getAttribute("aria-pressed")).toBe("true");

    await user.click(button);
    expect(button.getAttribute("aria-label")).toBe("Reveal IP address");
  });

  it("covers the value with a decoy of the same shape", () => {
    renderWith(<Sensitive value="203.0.113.7" label="IP address" />);

    const decoy = decoyOf(screen.getByRole("button"));
    expect(decoy).toHaveLength("203.0.113.7".length);
    expect(decoy).not.toBe("203.0.113.7");
    expect(decoy.replace(/[^.]/g, "")).toBe("...");
  });

  it("draws the same decoy for the same value", () => {
    const { unmount } = renderWith(<Sensitive value="10.0.0.1" />);
    const first = decoyOf(screen.getByRole("button"));
    unmount();

    renderWith(<Sensitive value="10.0.0.1" />);

    expect(decoyOf(screen.getByRole("button"))).toBe(first);
  });

  it("renders nothing for an empty value", () => {
    renderWith(<Sensitive value="   " />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});
