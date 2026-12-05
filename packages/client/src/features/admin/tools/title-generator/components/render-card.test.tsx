import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RenderCard } from "@/features/admin/tools/title-generator/components/render-card";
import {
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_RENDER,
} from "@/features/admin/tools/title-generator/engine/settings";
import type { RenderSettings } from "@/features/admin/tools/title-generator/engine/types";
import { renderWith } from "@/test/render";

function setup(render: Partial<RenderSettings> = {}) {
  const onChange = vi.fn();
  const rendered = renderWith(
    <RenderCard
      render={{ ...DEFAULT_RENDER, ...render }}
      onChange={onChange}
    />,
  );
  return { ...rendered, onChange };
}

describe("RenderCard", () => {
  it("switches between the tilted and flat views", async () => {
    const { user, onChange } = setup();

    expect(
      screen.getByText(
        "The classic Minecraft look, seen from below at an angle.",
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: "Flat" }));

    expect(onChange).toHaveBeenCalledWith({ view: "flat" });
  });

  it("picks a preset resolution", async () => {
    const { user, onChange } = setup();

    expect(
      screen.getByRole("tab", { name: "1K" }).getAttribute("aria-selected"),
    ).toBe("true");
    await user.click(screen.getByRole("tab", { name: "2K" }));

    expect(onChange).toHaveBeenCalledWith({ resolution: 2048 });
  });

  it("only offers 4K with antialiasing off", () => {
    setup();
    expect(screen.getByRole("tab", { name: "4K" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("offers 4K once antialiasing is off", () => {
    setup({ antialias: false });
    expect(screen.getByRole("tab", { name: "4K" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("caps the resolution when antialiasing is turned back on", async () => {
    const { user, onChange } = setup({ antialias: false, resolution: 4096 });

    await user.click(screen.getByRole("switch", { name: "Antialiasing" }));

    expect(onChange).toHaveBeenCalledWith({
      antialias: true,
      resolution: 2048,
    });
  });

  it("keeps the resolution when antialiasing is turned off", async () => {
    const { user, onChange } = setup({ resolution: 2048 });

    await user.click(screen.getByRole("switch", { name: "Antialiasing" }));

    expect(onChange).toHaveBeenCalledWith({
      antialias: false,
      resolution: 2048,
    });
  });

  it("asks for a custom resolution when Custom is picked", async () => {
    const { user, onChange } = setup();
    expect(screen.queryByLabelText("Custom resolution")).toBeNull();

    await user.click(screen.getByRole("tab", { name: "Custom" }));
    const input = screen.getByLabelText("Custom resolution");
    await user.clear(input);
    await user.type(input, "1500");

    expect(onChange).toHaveBeenLastCalledWith({ resolution: 1500 });
  });

  it("opens on Custom for a resolution that is not a preset", () => {
    setup({ resolution: 1500 });

    expect(
      screen.getByRole("tab", { name: "Custom" }).getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      screen.getByLabelText<HTMLInputElement>("Custom resolution").value,
    ).toBe("1500");
  });

  it("sets the camera distance as a percentage of the default", async () => {
    const { user, onChange } = setup();

    const distance = screen.getByRole("spinbutton", { name: "Distance" });
    await user.clear(distance);
    await user.type(distance, "150");

    expect(onChange.mock.lastCall?.[0].cameraDistance).toBeCloseTo(
      DEFAULT_CAMERA_DISTANCE * 1.5,
    );
  });

  it("resets the camera distance once it has moved", async () => {
    const { user, onChange } = setup({ cameraDistance: 2 });

    await user.click(
      screen.getByRole("button", { name: "Reset camera distance" }),
    );

    expect(onChange).toHaveBeenCalledWith({
      cameraDistance: DEFAULT_CAMERA_DISTANCE,
    });
  });

  it("hides the camera in the flat view", () => {
    setup({ view: "flat" });

    expect(screen.queryByRole("spinbutton", { name: "Distance" })).toBeNull();
  });
});
