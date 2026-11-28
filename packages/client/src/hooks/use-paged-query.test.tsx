import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePagedQuery, useResettablePage } from "@/hooks/use-paged-query";
import { trpc, type RouterInput, type RouterOutput } from "@/lib/trpc";
import { deferred, fails } from "@/test/backend";
import { renderHookWith } from "@/test/render";

type LogPage = RouterOutput["admin"]["logs"]["list"];
type LogInput = RouterInput["admin"]["logs"]["list"];
type LogEntry = LogPage["items"][number];

const ROUTE = "admin.logs.list";

function entry(id: number): LogEntry {
  return {
    id,
    adminDiscordId: "100000000000000002",
    adminUsername: "alex",
    actionType: "player_ban",
    description: `Action ${id}`,
    targetPlayerUuid: null,
    targetPlayerName: null,
    tableName: null,
    fieldName: null,
    oldValue: null,
    newValue: null,
    reason: null,
    serverId: null,
    performedAt: "2026-11-20T10:00:00.000Z",
    metadata: null,
  };
}

function pageOf(total: number) {
  return (input: unknown): LogPage => {
    const { page = 0, limit = 20 } = input as LogInput;
    const start = page * limit;
    const ids = Array.from(
      { length: Math.max(0, Math.min(limit, total - start)) },
      (_, i) => start + i + 1,
    );
    return {
      items: ids.map(entry),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  };
}

function usePagedLogs(filters: { search?: string }, limit?: number) {
  return usePagedQuery(
    filters,
    (input) => trpc.admin.logs.list.queryOptions(input),
    limit,
  );
}

describe("usePagedQuery", () => {
  it("loads the first page with the filters and the page size", async () => {
    const { result, backend } = renderHookWith(
      () => usePagedLogs({ search: "ban" }, 5),
      { answers: { [ROUTE]: pageOf(12) } },
    );

    expect(result.current.loading).toBe(true);
    expect(result.current.loadingRows).toBe(5);
    await waitFor(() => expect(result.current.rows).toHaveLength(5));

    expect(result.current).toMatchObject({
      page: 0,
      limit: 5,
      total: 12,
      totalPages: 3,
      loading: false,
      error: null,
    });
    expect(backend.inputsOf(ROUTE)).toEqual([
      { search: "ban", page: 0, limit: 5 },
    ]);
  });

  it("keeps the old rows on screen while the next page loads", async () => {
    const next = deferred<LogPage>();
    const { result, backend } = renderHookWith(() => usePagedLogs({}, 5), {
      answers: {
        [ROUTE]: (input: unknown) =>
          (input as LogInput).page === 0 ? pageOf(12)(input) : next.promise,
      },
    });
    await waitFor(() => expect(result.current.rows).toHaveLength(5));

    act(() => result.current.setPage(2));

    await waitFor(() => expect(backend.inputsOf(ROUTE)).toHaveLength(2));
    expect(result.current.loading).toBe(true);
    expect(result.current.loadingRows).toBe(2);
    expect(result.current.rows.map((row) => row.id)).toEqual([1, 2, 3, 4, 5]);

    next.resolve(pageOf(12)({ page: 2, limit: 5 }));
    await waitFor(() =>
      expect(result.current.rows.map((row) => row.id)).toEqual([11, 12]),
    );
    expect(result.current.page).toBe(2);
  });

  it("goes back to the first page when the filters change", async () => {
    let filters = { search: "ban" };
    const { result, rerender, backend } = renderHookWith(
      () => usePagedLogs(filters, 5),
      { answers: { [ROUTE]: pageOf(12) } },
    );
    await waitFor(() => expect(result.current.rows).toHaveLength(5));
    act(() => result.current.setPage(1));
    await waitFor(() => expect(result.current.rows[0]?.id).toBe(6));

    filters = { search: "kick" };
    rerender();

    expect(result.current.page).toBe(0);
    await waitFor(() =>
      expect(backend.inputsOf(ROUTE)).toContainEqual({
        search: "kick",
        page: 0,
        limit: 5,
      }),
    );
  });

  it("steps back to the last page when the list shrinks under it", async () => {
    let total = 12;
    const { result } = renderHookWith(() => usePagedLogs({}, 5), {
      answers: { [ROUTE]: (input: unknown) => pageOf(total)(input) },
    });
    await waitFor(() => expect(result.current.rows).toHaveLength(5));

    total = 4;
    act(() => result.current.setPage(2));

    await waitFor(() => expect(result.current.page).toBe(0));
    expect(result.current.rows.length).toBeGreaterThan(0);
  });

  it("reports the error and loads again on retry", async () => {
    let failing = true;
    const { result } = renderHookWith(() => usePagedLogs({}), {
      answers: {
        [ROUTE]: (input: unknown) =>
          failing ? fails("FORBIDDEN", "Admins only") : pageOf(3)(input),
      },
    });

    await waitFor(() => expect(result.current.error).toBe("Admins only"));
    expect(result.current.rows).toEqual([]);
    expect(result.current.total).toBe(0);

    failing = false;
    act(() => result.current.retry());

    await waitFor(() => expect(result.current.rows).toHaveLength(3));
    expect(result.current.error).toBeNull();
  });
});

describe("useResettablePage", () => {
  it("remembers the page until the reset key changes", () => {
    let key: unknown = { tab: "bans" };
    const { result, rerender } = renderHookWith(() => useResettablePage(key));

    act(() => result.current[1](3));
    expect(result.current[0]).toBe(3);

    key = { tab: "bans" };
    rerender();
    expect(result.current[0]).toBe(3);

    key = { tab: "kicks" };
    rerender();
    expect(result.current[0]).toBe(0);
  });
});
