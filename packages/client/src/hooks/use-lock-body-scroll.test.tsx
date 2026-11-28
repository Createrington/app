import { afterEach, describe, expect, it, vi } from "vitest";
import { useLockBodyScroll } from "@/hooks/use-lock-body-scroll";
import { renderHookWith } from "@/test/render";

describe("useLockBodyScroll", () => {
  afterEach(() => {
    document.body.removeAttribute("style");
    document.documentElement.removeAttribute("style");
    vi.restoreAllMocks();
  });

  it("does nothing while unlocked", () => {
    renderHookWith(() => useLockBodyScroll(false));

    expect(document.body.style.position).toBe("");
  });

  it("pins the page where it was scrolled and makes room for the scrollbar", () => {
    vi.spyOn(window, "scrollY", "get").mockReturnValue(640);
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(1024);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      1009,
    );

    renderHookWith(() => useLockBodyScroll(true));

    expect(document.body.style.position).toBe("fixed");
    expect(document.body.style.top).toBe("-640px");
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.body.style.paddingRight).toBe("15px");
    expect(document.documentElement.style.overscrollBehavior).toBe("none");
  });

  it("puts the page back and scrolls to where it was on unlock", () => {
    document.body.style.paddingRight = "4px";
    vi.spyOn(window, "scrollY", "get").mockReturnValue(300);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    let locked = true;
    const { rerender } = renderHookWith(() => useLockBodyScroll(locked));

    locked = false;
    rerender();

    expect(document.body.style.position).toBe("");
    expect(document.body.style.top).toBe("");
    expect(document.body.style.overflow).toBe("");
    expect(document.body.style.paddingRight).toBe("4px");
    expect(scrollTo).toHaveBeenCalledWith({
      left: 0,
      top: 300,
      behavior: "instant",
    });
  });
});
