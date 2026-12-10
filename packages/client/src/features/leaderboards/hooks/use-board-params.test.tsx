import { act } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { useBoardParams } from "@/features/leaderboards/hooks/use-board-params";
import { renderHookWith } from "@/test/render";

function renderAt(path: string) {
  return renderHookWith(
    () => ({ params: useBoardParams(), location: useLocation() }),
    { path },
  );
}

describe("useBoardParams", () => {
  it("falls back to records for an unknown board", () => {
    const { result } = renderAt("/leaderboards?board=crypto");

    expect(result.current.params.board).toBe("records");
  });

  it("ignores a stat on a board other than records", () => {
    const { result } = renderAt(
      "/leaderboards?board=balance&stat=mined/diamond_ore",
    );

    expect(result.current.params.board).toBe("balance");
    expect(result.current.params.stat).toBeNull();
  });

  it("drops the stat when switching to another board", () => {
    const { result } = renderAt("/leaderboards?stat=mined/diamond_ore&q=al");

    act(() => result.current.params.update({ board: "playtime" }));

    expect(result.current.location.search).toBe("?q=al&board=playtime");
  });

  it("keeps the default board out of the address", () => {
    const { result } = renderAt("/leaderboards?board=playtime");

    act(() => result.current.params.update({ board: "records" }));

    expect(result.current.location.search).toBe("");
  });

  it("writes and clears the search", () => {
    const { result } = renderAt("/leaderboards?board=balance");

    act(() => result.current.params.update({ search: "alex" }));
    expect(result.current.location.search).toBe("?board=balance&q=alex");

    act(() => result.current.params.update({ search: "" }));
    expect(result.current.location.search).toBe("?board=balance");
  });
});
