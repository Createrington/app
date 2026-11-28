import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useMutationToast } from "@/hooks/use-mutation-toast";
import { renderHookWith } from "@/test/render";

describe("useMutationToast", () => {
  it("shows the success message and still runs the caller's onSuccess", async () => {
    const onSuccess = vi.fn(() => "chained");
    const { result } = renderHookWith(() =>
      useMutationToast<{ id: number }, string>({
        success: "Ban issued",
        onSuccess,
      }),
    );

    let returned: unknown;
    act(() => {
      returned = result.current.onSuccess({ id: 7 }, "Steve", undefined);
    });

    expect(await screen.findByText("Ban issued")).toBeTruthy();
    expect(onSuccess).toHaveBeenCalledWith({ id: 7 }, "Steve", undefined);
    expect(returned).toBe("chained");
  });

  it("builds the success message from the result, with a title", async () => {
    const { result } = renderHookWith(() =>
      useMutationToast<{ count: number }, string>({
        success: (data, name) => ({
          title: `Saved ${name}`,
          description: `${data.count} changes`,
        }),
      }),
    );

    act(() => void result.current.onSuccess({ count: 3 }, "Spawn", undefined));

    expect(await screen.findByText("Saved Spawn")).toBeTruthy();
    expect(screen.getByText("3 changes")).toBeTruthy();
  });

  it("shows the server's error message when no error copy is given", async () => {
    const onError = vi.fn();
    const { result } = renderHookWith(() => useMutationToast({ onError }));

    act(
      () =>
        void result.current.onError(
          { message: "Player is already banned" },
          "Steve",
          undefined,
        ),
    );

    expect(await screen.findByText("Player is already banned")).toBeTruthy();
    expect(onError).toHaveBeenCalledWith(
      { message: "Player is already banned" },
      "Steve",
      undefined,
    );
  });

  it("uses the given error copy, fixed or built from the error", async () => {
    const fixed = renderHookWith(() =>
      useMutationToast({ error: "Could not save" }),
    );
    act(
      () => void fixed.result.current.onError({ message: "x" }, 1, undefined),
    );
    expect(await screen.findByText("Could not save")).toBeTruthy();

    const built = renderHookWith(() =>
      useMutationToast<unknown, string>({
        error: (error, name) => `${name}: ${error.message}`,
      }),
    );
    act(
      () =>
        void built.result.current.onError(
          { message: "offline" },
          "Steve",
          undefined,
        ),
    );
    expect(await screen.findByText("Steve: offline")).toBeTruthy();
  });
});
