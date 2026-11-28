import { screen } from "@testing-library/react";
import { Inbox } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import {
  EmptyState,
  ErrorState,
  LoadingScreen,
  LoadingState,
} from "@/components/query-states";
import { renderWith } from "@/test/render";

describe("LoadingState", () => {
  it("announces what is loading", () => {
    renderWith(<LoadingState text="Loading players..." />);

    expect(
      screen.getByRole("status", { name: "Loading players..." }),
    ).toBeTruthy();
  });
});

describe("LoadingScreen", () => {
  it("announces the default text with its subtext", () => {
    renderWith(<LoadingScreen subtext="Hold on a moment" />);

    expect(screen.getByRole("status", { name: "Loading..." })).toBeTruthy();
    expect(screen.getByText("Hold on a moment")).toBeTruthy();
  });
});

describe("ErrorState", () => {
  it("shows the message and retries when asked", async () => {
    const onRetry = vi.fn();
    const { user } = renderWith(
      <ErrorState message="Could not load players" onRetry={onRetry} />,
    );

    expect(screen.getByText("Could not load players")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("EmptyState", () => {
  it("shows the message, the hint and the extra content", () => {
    renderWith(
      <EmptyState icon={Inbox} message="No tickets" hint="Nothing to do">
        <button type="button">Create one</button>
      </EmptyState>,
    );

    expect(screen.getByText("No tickets")).toBeTruthy();
    expect(screen.getByText("Nothing to do")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create one" })).toBeTruthy();
  });
});
