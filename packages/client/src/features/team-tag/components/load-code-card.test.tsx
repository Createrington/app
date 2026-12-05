import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LoadCodeCard } from "@/features/team-tag/components/load-code-card";
import { renderWith } from "@/test/render";

async function openCard() {
  const onLoad = vi.fn();
  const rendered = renderWith(<LoadCodeCard onLoad={onLoad} />);
  await rendered.user.click(
    screen.getByRole("button", { name: /Already have a code/ }),
  );
  return { ...rendered, onLoad };
}

function field() {
  return screen.getByRole("textbox", { name: "Design code" });
}

describe("LoadCodeCard", () => {
  it("stays folded until opened", async () => {
    const { user } = renderWith(<LoadCodeCard onLoad={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: /Already have a code/ });

    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("textbox")).toBeNull();
    await user.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(field()).toBeTruthy();
  });

  it("keeps Load off until something is pasted", async () => {
    const { user } = await openCard();
    const load = screen.getByRole("button", { name: "Load" });

    expect(load).toHaveProperty("disabled", true);
    await user.type(field(), "   ");
    expect(load).toHaveProperty("disabled", true);
    await user.type(field(), "x");
    expect(load).toHaveProperty("disabled", false);
  });

  it("loads a pasted code, folds up and confirms", async () => {
    const { user, onLoad } = await openCard();

    await user.type(field(), "CRP1:R:boom:B5302A:FFFFFF:lFF0000");
    await user.click(screen.getByRole("button", { name: "Load" }));

    expect(onLoad).toHaveBeenCalledWith({
      style: "riveted",
      tag: "BOOM",
      plate: 0xb5302a,
      letters: 0xffffff,
      plateFade: null,
      letterFade: 0xff0000,
    });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(await screen.findByText("Design loaded")).toBeTruthy();
  });

  it("explains why a code does not load", async () => {
    const { user, onLoad } = await openCard();

    await user.type(field(), "CRP1:R:BOOM:B5302A:nothex{Enter}");

    expect(
      screen.getByText("The letter colour nothex is not RRGGBB."),
    ).toBeTruthy();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(onLoad).not.toHaveBeenCalled();
  });

  it("clears the error once the code is edited", async () => {
    const { user } = await openCard();

    await user.type(field(), "nope{Enter}");
    expect(screen.getByText(/Not a plate design code/)).toBeTruthy();
    await user.type(field(), "!");

    expect(screen.queryByText(/Not a plate design code/)).toBeNull();
    expect(field().getAttribute("aria-invalid")).toBe("false");
  });
});
