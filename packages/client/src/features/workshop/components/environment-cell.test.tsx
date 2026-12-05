import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  EnvironmentCell,
  type EnvironmentDisplay,
} from "@/features/workshop/components/environment-cell";
import { renderWith } from "@/test/render";

describe("EnvironmentCell", () => {
  it("shows the environment and where it came from", () => {
    renderWith(
      <EnvironmentCell
        projectId={1}
        environment="client"
        source="cf_flag"
        display={new Map()}
        onSetEnvironment={vi.fn()}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Client" });
    expect(trigger.getAttribute("title")).toBe(
      "From CurseForge, author-assigned and unverified",
    );
  });

  it("shows a pending change as set by hand", () => {
    const display: EnvironmentDisplay = new Map([[1, "server"]]);
    renderWith(
      <EnvironmentCell
        projectId={1}
        environment="client"
        source="cf_flag"
        display={display}
        onSetEnvironment={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Server" }).getAttribute("title"),
    ).toBe("Set manually");
  });

  it("sets a new environment from the menu and keeps the current one off", async () => {
    const onSetEnvironment = vi.fn();
    const { user } = renderWith(
      <EnvironmentCell
        projectId={7}
        environment="client"
        source="manual"
        display={new Map()}
        onSetEnvironment={onSetEnvironment}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Client" }));
    const current = await screen.findByRole("menuitem", { name: "Client" });
    expect(current.getAttribute("aria-disabled")).toBe("true");
    await user.click(screen.getByRole("menuitem", { name: "Client & Server" }));

    expect(onSetEnvironment).toHaveBeenCalledWith(7, "both");
  });
});
