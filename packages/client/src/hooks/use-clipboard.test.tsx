import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useClipboard } from "@/hooks/use-clipboard";
import { renderHookWith } from "@/test/render";

function stubClipboard(clipboard: Partial<Clipboard>) {
  Object.defineProperty(navigator, "clipboard", {
    value: clipboard,
    configurable: true,
  });
}

class FakeClipboardItem {
  constructor(readonly items: Record<string, Blob>) {}
}

describe("useClipboard", () => {
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("copies text, says so and marks it copied for a moment", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard({ writeText });
    const { result } = renderHookWith(() => useClipboard());

    await act(async () => {
      expect(await result.current.copy("/tp Steve")).toBe(true);
    });

    expect(writeText).toHaveBeenCalledWith("/tp Steve");
    expect(result.current.copied).toBe(true);
    expect(await screen.findByText("Copied to clipboard")).toBeTruthy();
  });

  it("clears the copied mark after a second and a half", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubClipboard({ writeText: () => Promise.resolve() });
    const { result } = renderHookWith(() => useClipboard({ silent: true }));
    await act(() => result.current.copy("x"));

    act(() => {
      vi.advanceTimersByTime(1499);
    });
    expect(result.current.copied).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.copied).toBe(false);
  });

  it("copies an image blob as a clipboard item", async () => {
    vi.stubGlobal("ClipboardItem", FakeClipboardItem);
    const write = vi.fn((items: ClipboardItems) => {
      void items;
      return Promise.resolve();
    });
    stubClipboard({ write });
    const { result } = renderHookWith(() =>
      useClipboard({ success: "Image copied" }),
    );
    const image = new Blob(["png"], { type: "image/png" });

    await act(() => result.current.copy(image));

    const [[items]] = write.mock.calls;
    expect((items[0] as unknown as FakeClipboardItem).items).toEqual({
      "image/png": image,
    });
    expect(await screen.findByText("Image copied")).toBeTruthy();
  });

  it("reports a failed copy and leaves the copied mark off", async () => {
    stubClipboard({ writeText: () => Promise.reject(new Error("denied")) });
    const { result } = renderHookWith(() =>
      useClipboard({ error: "Copy blocked" }),
    );

    await act(async () => {
      expect(await result.current.copy("x")).toBe(false);
    });

    expect(result.current.copied).toBe(false);
    expect(await screen.findByText("Copy blocked")).toBeTruthy();
  });
});
