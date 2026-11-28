import { Component, Suspense, type ReactNode } from "react";
import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { lazyNamed } from "@/lib/lazy";
import { renderWith } from "@/test/render";

const RELOADED_AT_KEY = "chunk_reloaded_at";

class Boundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    return this.state.error ? (
      <p>Crashed: {this.state.error.message}</p>
    ) : (
      this.props.children
    );
  }
}

function Page() {
  return <p>Page loaded</p>;
}

function renderLazy(loader: () => Promise<{ Page: typeof Page }>) {
  const Lazy = lazyNamed(loader, "Page");
  return renderWith(
    <Boundary>
      <Suspense fallback={<p>Loading page</p>}>
        <Lazy />
      </Suspense>
    </Boundary>,
  );
}

describe("lazyNamed", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the named export once the chunk loads", async () => {
    renderLazy(() => Promise.resolve({ Page }));

    expect(await screen.findByText("Page loaded")).toBeTruthy();
  });

  it("reloads the page once when a chunk fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const loader = vi.fn(() =>
      Promise.reject<{ Page: typeof Page }>(new Error("chunk missing")),
    );

    renderLazy(loader);

    await vi.waitFor(() =>
      expect(sessionStorage.getItem(RELOADED_AT_KEY)).not.toBeNull(),
    );
    expect(screen.getByText("Loading page")).toBeTruthy();
  });

  it("shows the error instead of reloading again within ten seconds", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reloadedAt = String(Date.now() - 2_000);
    sessionStorage.setItem(RELOADED_AT_KEY, reloadedAt);

    renderLazy(() => Promise.reject(new Error("chunk missing")));

    expect(await screen.findByText("Crashed: chunk missing")).toBeTruthy();
    expect(sessionStorage.getItem(RELOADED_AT_KEY)).toBe(reloadedAt);
  });

  it("reloads again when the last reload was long ago", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now() - 60_000));

    renderLazy(() => Promise.reject(new Error("chunk missing")));

    await vi.waitFor(() =>
      expect(Number(sessionStorage.getItem(RELOADED_AT_KEY))).toBeGreaterThan(
        Date.now() - 5_000,
      ),
    );
    expect(screen.getByText("Loading page")).toBeTruthy();
  });
});
