import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTableSort } from "@/hooks/use-table-sort";
import { renderHookWith } from "@/test/render";

type Field = "name" | "playtime";

describe("useTableSort", () => {
  it("starts on the given field, newest first by default", () => {
    const { result } = renderHookWith(() => useTableSort<Field>("playtime"));

    expect(result.current.order).toEqual({
      orderBy: "playtime",
      orderDirection: "desc",
    });
    expect(result.current.column("playtime").sorted).toBe("desc");
    expect(result.current.column("name").sorted).toBe(false);
  });

  it("flips the direction when the sorted column is clicked again", () => {
    const { result } = renderHookWith(() => useTableSort<Field>("playtime"));

    act(() => result.current.column("playtime").onSort());
    expect(result.current.order.orderDirection).toBe("asc");

    act(() => result.current.column("playtime").onSort());
    expect(result.current.order.orderDirection).toBe("desc");
  });

  it("sorts a newly clicked column in its own starting direction", () => {
    const { result } = renderHookWith(() =>
      useTableSort<Field>("playtime", {
        initialDirection: "asc",
        newFieldDirection: "desc",
      }),
    );
    expect(result.current.order.orderDirection).toBe("asc");

    act(() => result.current.column("name").onSort());

    expect(result.current.order).toEqual({
      orderBy: "name",
      orderDirection: "desc",
    });
    expect(result.current.column("playtime").sorted).toBe(false);
  });
});
