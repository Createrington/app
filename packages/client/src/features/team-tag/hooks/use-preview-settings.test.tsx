import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePreviewSettings } from "@/features/team-tag/hooks/use-preview-settings";
import { renderHookWith } from "@/test/render";

const STORAGE_KEY = "team-tag-preview";

describe("usePreviewSettings", () => {
  it("starts at GUI scale 3 at night with the first rank", () => {
    const { result } = renderHookWith(() => usePreviewSettings());

    expect(result.current.settings).toEqual({
      guiScale: "3",
      backdrop: "night",
      rank: 0,
    });
  });

  it("restores the saved settings", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ guiScale: "4", backdrop: "metro", rank: 8 }),
    );

    const { result } = renderHookWith(() => usePreviewSettings());

    expect(result.current.settings).toEqual({
      guiScale: "4",
      backdrop: "metro",
      rank: 8,
    });
  });

  it("replaces each saved value that is not an option on its own", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ guiScale: "7", backdrop: "metro", rank: 9 }),
    );

    const { result } = renderHookWith(() => usePreviewSettings());

    expect(result.current.settings).toEqual({
      guiScale: "3",
      backdrop: "metro",
      rank: 0,
    });
  });

  it("refuses a fractional or negative rank", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rank: 1.5 }));
    const fractional = renderHookWith(() => usePreviewSettings());
    expect(fractional.result.current.settings.rank).toBe(0);

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rank: -1 }));
    const negative = renderHookWith(() => usePreviewSettings());
    expect(negative.result.current.settings.rank).toBe(0);
  });

  it("saves a change", () => {
    const { result } = renderHookWith(() => usePreviewSettings());

    act(() => result.current.update({ backdrop: "sky" }));

    expect(result.current.settings.backdrop).toBe("sky");
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({
      guiScale: "3",
      backdrop: "sky",
      rank: 0,
    });
  });
});
