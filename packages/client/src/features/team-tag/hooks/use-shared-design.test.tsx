import { screen, waitFor } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { PlateDesign } from "@createrington/shared/team-tag";
import {
  shareLink,
  useSharedDesign,
} from "@/features/team-tag/hooks/use-shared-design";
import { renderWith } from "@/test/render";

function Page({ load }: { load: (design: PlateDesign) => void }) {
  useSharedDesign(load);
  return <output>{useLocation().search}</output>;
}

function renderAt(path: string) {
  const load = vi.fn();
  const rendered = renderWith(<Page load={load} />, { path });
  return { ...rendered, load };
}

function search() {
  return screen.getByRole("status").textContent;
}

describe("shareLink", () => {
  it("points back at this page with the code as the design param", () => {
    expect(shareLink("CRP1:R:RAIL:2D5B8A:FFE49A")).toBe(
      `${window.location.origin}${window.location.pathname}?design=CRP1:R:RAIL:2D5B8A:FFE49A`,
    );
  });
});

describe("useSharedDesign", () => {
  it("loads the design from the link and clears it from the address", async () => {
    const { load } = renderAt(
      "/team-tag?design=CRP1:R:RAIL:2D5B8A:FFE49A&ref=discord",
    );

    expect(await screen.findByText("Design loaded")).toBeTruthy();
    expect(load).toHaveBeenCalledExactlyOnceWith({
      style: "riveted",
      tag: "RAIL",
      plate: 0x2d5b8a,
      letters: 0xffe49a,
      plateFade: null,
      letterFade: null,
    });
    await waitFor(() => expect(search()).toBe("?ref=discord"));
  });

  it("explains a broken link without loading anything", async () => {
    const { load } = renderAt("/team-tag?design=CRP1:R:TOOLONG:2D5B8A:FFE49A");

    expect(
      await screen.findByText("This link has no valid design"),
    ).toBeTruthy();
    expect(
      screen.getByText("Tags are exactly 4 letters or digits."),
    ).toBeTruthy();
    expect(load).not.toHaveBeenCalled();
    await waitFor(() => expect(search()).toBe(""));
  });

  it("does nothing without a design in the link", async () => {
    const { load } = renderAt("/team-tag?ref=discord");

    expect(await screen.findByText("?ref=discord")).toBeTruthy();
    expect(load).not.toHaveBeenCalled();
  });
});
