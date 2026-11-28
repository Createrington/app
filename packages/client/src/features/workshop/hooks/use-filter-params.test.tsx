import { act, waitFor } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { useFilterParams } from "@/features/workshop/hooks/use-filter-params";
import { renderHookWith } from "@/test/render";

function track(path: string) {
  return renderHookWith(
    () => ({ ...useFilterParams(), location: useLocation() }),
    { path },
  );
}

describe("useFilterParams", () => {
  it("starts the search box from the address", () => {
    const { result } = track("/workshop/x?q=steam");

    expect(result.current.searchInput).toBe("steam");
    expect(result.current.query).toBe("steam");
  });

  it("writes the trimmed search to the address once typing settles", async () => {
    const { result } = track("/workshop/x");

    act(() => result.current.setSearchInput("  Steam Rails "));

    expect(result.current.query).toBe("");
    await waitFor(() =>
      expect(result.current.location.search).toBe("?q=Steam+Rails"),
    );
    expect(result.current.query).toBe("steam rails");
  });

  it("drops the search from the address when it is cleared", async () => {
    const { result } = track("/workshop/x?q=steam&sort=new");

    act(() => result.current.setSearchInput(""));

    await waitFor(() =>
      expect(result.current.location.search).toBe("?sort=new"),
    );
  });

  it("removes a filter set back to its default", () => {
    const { result } = track("/workshop/x?category=Magic");

    act(() => result.current.setParam("category", "all", "all"));

    expect(result.current.location.search).toBe("");
  });

  it("sets a filter and keeps the others", () => {
    const { result } = track("/workshop/x?category=Magic");

    act(() => result.current.setParam("sort", "votes", "top"));

    expect(result.current.searchParams.get("category")).toBe("Magic");
    expect(result.current.searchParams.get("sort")).toBe("votes");
  });

  it("leaves the history alone when the value does not change", () => {
    const { result } = track("/workshop/x?sort=new");
    const before = result.current.location.key;

    act(() => result.current.setParam("sort", "new", "top"));

    expect(result.current.location.key).toBe(before);
  });
});
