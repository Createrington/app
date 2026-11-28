import { useState } from "react";
import { screen } from "@testing-library/react";
import { Link } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary, RouteErrorBoundary } from "@/components/error-boundary";
import { renderWith } from "@/test/render";

function Bomb({ armed }: { armed: boolean }) {
  if (armed) throw new Error("The map failed to draw");
  return <p>Map ready</p>;
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ErrorBoundary", () => {
  it("shows the error page with the message when a child crashes", () => {
    renderWith(
      <ErrorBoundary>
        <Bomb armed />
      </ErrorBoundary>,
    );

    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeTruthy();
    expect(screen.getByText("The map failed to draw")).toBeTruthy();
  });

  it("renders its children while nothing has crashed", () => {
    renderWith(
      <ErrorBoundary>
        <Bomb armed={false} />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Map ready")).toBeTruthy();
  });

  it("shows the fallback it was given after a crash", () => {
    renderWith(
      <ErrorBoundary fallback={<p>Map unavailable</p>}>
        <Bomb armed />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Map unavailable")).toBeTruthy();
  });

  it("renders nothing after a crash when the fallback is null", () => {
    const { container } = renderWith(
      <ErrorBoundary fallback={null}>
        <Bomb armed />
      </ErrorBoundary>,
    );

    expect(container.textContent).toBe("");
  });

  it("renders the children again after Try again", async () => {
    function Page() {
      const [armed, setArmed] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setArmed(false)}>
            Fix it
          </button>
          <ErrorBoundary onReset={onReset}>
            <Bomb armed={armed} />
          </ErrorBoundary>
        </>
      );
    }
    const onReset = vi.fn();
    const { user } = renderWith(<Page />);

    await user.click(screen.getByRole("button", { name: "Fix it" }));
    await user.click(screen.getByRole("button", { name: /Try again/ }));

    expect(screen.getByText("Map ready")).toBeTruthy();
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("resets by itself when the reset key changes", async () => {
    function Page() {
      const [key, setKey] = useState(1);
      return (
        <>
          <button type="button" onClick={() => setKey(2)}>
            Next
          </button>
          <ErrorBoundary resetKey={key}>
            <Bomb armed={key === 1} />
          </ErrorBoundary>
        </>
      );
    }
    const { user } = renderWith(<Page />);
    expect(screen.getByText("The map failed to draw")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Map ready")).toBeTruthy();
  });
});

describe("RouteErrorBoundary", () => {
  it("clears the error page after navigating somewhere else", async () => {
    let armed = true;
    function Crashing() {
      if (armed) throw new Error("The map failed to draw");
      return <p>Map ready</p>;
    }
    const { user } = renderWith(
      <>
        <Link to="/other">Other page</Link>
        <RouteErrorBoundary>
          <Crashing />
        </RouteErrorBoundary>
      </>,
      { path: "/map" },
    );
    expect(screen.getByText("The map failed to draw")).toBeTruthy();

    armed = false;
    await user.click(screen.getByRole("link", { name: "Other page" }));

    expect(screen.getByText("Map ready")).toBeTruthy();
  });
});
