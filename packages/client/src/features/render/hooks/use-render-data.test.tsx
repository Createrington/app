import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RenderTag } from "@createrington/shared/render";
import { useRenderData } from "@/features/render/hooks/use-render-data";
import { renderHookWith } from "@/test/render";

const TAG: RenderTag = { tagCode: "CRP1:R:RAIL:2D5B8A:FFE49A" };

function status(code: number) {
  return () => new Response(null, { status: code });
}

describe("useRenderData", () => {
  it("fetches the render payload with the page's params", async () => {
    const { result, backend } = renderHookWith(
      () => useRenderData("tag", ["design"]),
      {
        path: "/render/tag?design=CRP1:R:RAIL:2D5B8A:FFE49A&secret=x",
        answers: { "GET /api/render/tag": TAG },
      },
    );

    expect(result.current).toEqual({ data: null, unavailable: null });
    await waitFor(() => expect(result.current.data).toEqual(TAG));
    expect(result.current.unavailable).toBeNull();
    const query = backend.inputsOf("GET /api/render/tag")[0] as URLSearchParams;
    expect([...query.entries()]).toEqual([
      ["design", "CRP1:R:RAIL:2D5B8A:FFE49A"],
    ]);
  });

  it("fetches a page without params", async () => {
    const { result } = renderHookWith(() => useRenderData("records"), {
      path: "/render/records",
      answers: {
        "GET /api/render/records": { contestedKeys: 3, players: [] },
      },
    });

    await waitFor(() =>
      expect(result.current.data).toEqual({ contestedKeys: 3, players: [] }),
    );
  });

  it("rejects a render missing a param without asking the server", () => {
    const { result, backend } = renderHookWith(
      () => useRenderData("compare", ["player1", "player2"]),
      { path: "/render/compare?player1=Steve" },
    );

    expect(result.current).toEqual({ data: null, unavailable: "rejected" });
    expect(backend.routes()).toEqual([]);
  });

  it.each([401, 403])("treats a %i from the gate as rejected", async (code) => {
    const { result } = renderHookWith(() => useRenderData("records"), {
      path: "/render/records",
      answers: { "GET /api/render/records": status(code) },
    });

    await waitFor(() => expect(result.current.unavailable).toBe("rejected"));
    expect(result.current.data).toBeNull();
  });

  it.each([404, 500])("treats a %i as a failed render", async (code) => {
    const { result } = renderHookWith(() => useRenderData("records"), {
      path: "/render/records",
      answers: { "GET /api/render/records": status(code) },
    });

    await waitFor(() => expect(result.current.unavailable).toBe("failed"));
  });

  it("treats a body that is not JSON as a failed render", async () => {
    const { result } = renderHookWith(() => useRenderData("records"), {
      path: "/render/records",
      answers: {
        "GET /api/render/records": () =>
          new Response("<html>", { status: 200 }),
      },
    });

    await waitFor(() => expect(result.current.unavailable).toBe("failed"));
  });
});
