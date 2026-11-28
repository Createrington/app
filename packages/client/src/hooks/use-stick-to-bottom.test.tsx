import { useCallback } from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useStickToBottom } from "@/hooks/use-stick-to-bottom";
import { renderWith } from "@/test/render";

type Resize = (
  entries: { contentRect: { width: number; height: number } }[],
) => void;

interface FakeScroller {
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
  smoothTargets: number[];
}

const resizeCallbacks: Resize[] = [];

class FakeResizeObserver {
  constructor(callback: Resize) {
    resizeCallbacks.push(callback);
  }

  observe() {}

  unobserve() {}

  disconnect() {}
}

function makeScrollable(el: HTMLDivElement, scroller: FakeScroller) {
  Object.defineProperties(el, {
    scrollHeight: { get: () => scroller.scrollHeight },
    clientHeight: { get: () => scroller.clientHeight },
    scrollTop: {
      get: () => scroller.scrollTop,
      set: (value: number) => {
        scroller.scrollTop = Math.max(
          0,
          Math.min(value, scroller.scrollHeight - scroller.clientHeight),
        );
      },
    },
    scrollTo: {
      value: ({ top }: ScrollToOptions) =>
        void scroller.smoothTargets.push(top ?? 0),
    },
  });
}

let api: ReturnType<typeof useStickToBottom<HTMLDivElement>>;

function Feed({
  scroller,
  onReachBottom,
  onRender,
}: {
  scroller: FakeScroller;
  onReachBottom?: () => void;
  onRender: (stick: typeof api) => void;
}) {
  const stick = useStickToBottom<HTMLDivElement>({ onReachBottom });
  onRender(stick);
  const { ref } = stick;
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      if (el) makeScrollable(el, scroller);
      ref(el);
    },
    [ref, scroller],
  );
  return (
    <div ref={attach} data-testid="feed">
      {stick.pinnedToBottom ? "Pinned" : "Reading history"}
    </div>
  );
}

function setup(onReachBottom?: () => void) {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  const scroller: FakeScroller = {
    scrollHeight: 1000,
    clientHeight: 200,
    scrollTop: 0,
    smoothTargets: [],
  };
  renderWith(
    <Feed
      scroller={scroller}
      onReachBottom={onReachBottom}
      onRender={(stick) => {
        api = stick;
      }}
    />,
  );
  const feed = screen.getByTestId("feed");
  const scrollTo = (top: number) => {
    scroller.scrollTop = top;
    fireEvent.scroll(feed);
  };
  return { scroller, feed, scrollTo };
}

describe("useStickToBottom", () => {
  afterEach(() => {
    resizeCallbacks.length = 0;
    vi.unstubAllGlobals();
  });

  it("opens scrolled to the newest content", () => {
    const { scroller } = setup();

    expect(scroller.scrollTop).toBe(800);
    expect(screen.getByText("Pinned")).toBeTruthy();
    expect(api.isNearBottom()).toBe(true);
  });

  it("lets go when the reader scrolls up and calls back when they return", () => {
    const onReachBottom = vi.fn();
    const { scrollTo } = setup(onReachBottom);

    scrollTo(300);
    expect(screen.getByText("Reading history")).toBeTruthy();
    expect(api.isNearBottom()).toBe(false);
    expect(onReachBottom).not.toHaveBeenCalled();

    scrollTo(760);
    expect(screen.getByText("Pinned")).toBeTruthy();
    expect(onReachBottom).toHaveBeenCalledTimes(1);
  });

  it("follows new content only while the reader is near the bottom", () => {
    const { scroller, feed, scrollTo } = setup();
    scroller.scrollHeight = 1200;

    act(() => api.followNewContent());
    expect(scroller.smoothTargets).toEqual([1200]);

    fireEvent.wheel(feed);
    scrollTo(100);
    act(() => api.followNewContent());
    expect(scroller.smoothTargets).toEqual([1200]);
  });

  it("does not smooth scroll when already at the bottom", () => {
    const { scroller } = setup();

    act(() => api.scrollToBottom());

    expect(scroller.smoothTargets).toEqual([]);
  });

  it("jumps straight to the bottom when asked for an instant scroll", () => {
    const { scroller, scrollTo } = setup();
    scrollTo(100);

    act(() => api.scrollToBottom("instant"));

    expect(scroller.scrollTop).toBe(800);
    expect(scroller.smoothTargets).toEqual([]);
  });

  it("stays pinned through the frames of its own smooth scroll until the reader takes over", () => {
    const { scroller, feed, scrollTo } = setup();
    scrollTo(760);
    scroller.scrollHeight = 1400;
    act(() => api.followNewContent());

    scrollTo(900);
    expect(screen.getByText("Pinned")).toBeTruthy();

    fireEvent.wheel(feed);
    scrollTo(900);
    expect(screen.getByText("Reading history")).toBeTruthy();
  });

  it("keeps the newest line in view as content grows at the very bottom", () => {
    const { scroller, scrollTo } = setup();
    scroller.scrollHeight = 1100;

    act(() => api.keepAtBottom());
    expect(scroller.scrollTop).toBe(900);

    scrollTo(400);
    scroller.scrollHeight = 1300;
    act(() => api.keepAtBottom());
    expect(scroller.scrollTop).toBe(400);
  });

  it("re-pins after the box is resized while at the bottom", () => {
    const { scroller } = setup();
    const [onResize] = resizeCallbacks;
    act(() => onResize?.([{ contentRect: { width: 300, height: 200 } }]));

    scroller.clientHeight = 150;
    act(() => onResize?.([{ contentRect: { width: 300, height: 150 } }]));

    expect(scroller.scrollTop).toBe(850);
  });
});
