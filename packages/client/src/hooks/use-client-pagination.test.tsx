import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useClientPagination } from "@/hooks/use-client-pagination";
import { renderHookWith } from "@/test/render";

const MODS = Array.from({ length: 23 }, (_, i) => `mod-${i + 1}`);

describe("useClientPagination", () => {
  it("slices the rows into pages", () => {
    const retry = vi.fn();
    const { result } = renderHookWith(() =>
      useClientPagination(MODS, {
        perPage: 10,
        resetKey: "",
        loading: false,
        error: null,
        retry,
      }),
    );

    expect(result.current).toMatchObject({
      rows: MODS.slice(0, 10),
      page: 0,
      limit: 10,
      total: 23,
      totalPages: 3,
      loadingRows: 10,
      retry,
    });

    act(() => result.current.setPage(2));

    expect(result.current.rows).toEqual(["mod-21", "mod-22", "mod-23"]);
  });

  it("shows the last page when the list shrinks below the current one", () => {
    let rows = MODS;
    const { result, rerender } = renderHookWith(() =>
      useClientPagination(rows, {
        perPage: 10,
        resetKey: "",
        loading: false,
        error: null,
        retry: vi.fn(),
      }),
    );
    act(() => result.current.setPage(2));

    rows = MODS.slice(0, 15);
    rerender();

    expect(result.current.page).toBe(1);
    expect(result.current.rows).toEqual(MODS.slice(10, 15));
  });

  it("returns to the first page when the search changes", () => {
    let search = "";
    const { result, rerender } = renderHookWith(() =>
      useClientPagination(MODS, {
        perPage: 10,
        resetKey: search,
        loading: false,
        error: null,
        retry: vi.fn(),
      }),
    );
    act(() => result.current.setPage(1));

    search = "create";
    rerender();

    expect(result.current.page).toBe(0);
  });

  it("stays on page zero with nothing to show and passes loading and error through", () => {
    const { result } = renderHookWith(() =>
      useClientPagination([], {
        perPage: 10,
        resetKey: "",
        loading: true,
        error: "Could not load mods",
        retry: vi.fn(),
      }),
    );

    expect(result.current).toMatchObject({
      rows: [],
      page: 0,
      totalPages: 0,
      loading: true,
      error: "Could not load mods",
    });
  });
});
