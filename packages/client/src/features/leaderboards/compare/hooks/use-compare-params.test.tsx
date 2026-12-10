import { act } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { useCompareParams } from "@/features/leaderboards/compare/hooks/use-compare-params";
import { renderHookWith } from "@/test/render";

function renderAt(path: string) {
  return renderHookWith(
    () => ({ params: useCompareParams(), location: useLocation() }),
    { path },
  );
}

describe("useCompareParams", () => {
  it("treats a missing or empty side as nobody", () => {
    const { result } = renderAt("/leaderboards/compare?a=");

    expect(result.current.params.sides).toEqual([null, null]);
  });

  it("picks a player for either side", () => {
    const { result } = renderAt("/leaderboards/compare?a=Steve");

    act(() => result.current.params.pick(1, "Alex"));
    expect(result.current.params.sides).toEqual(["Steve", "Alex"]);

    act(() => result.current.params.pick(0, "Notch"));
    expect(result.current.params.sides).toEqual(["Notch", "Alex"]);
  });

  it("moves a lone player to the other side on a swap", () => {
    const { result } = renderAt("/leaderboards/compare?a=Steve&ref=x");

    act(() => result.current.params.swap());

    expect(result.current.location.search).toBe("?ref=x&b=Steve");
  });
});
