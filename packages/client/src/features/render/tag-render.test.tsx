import { screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { TagRender } from "@/features/render/tag-render";
import { SidebarProvider } from "@/components/ui/sidebar";
import { renderWith } from "@/test/render";

describe("TagRender", () => {
  beforeAll(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const src = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    )!;
    vi.spyOn(HTMLImageElement.prototype, "src", "set").mockImplementation(
      function (this: HTMLImageElement, value: string) {
        src.set!.call(this, value);
        queueMicrotask(() => this.dispatchEvent(new Event("load")));
      },
    );
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("waits on the loading screen for the design", () => {
    renderWith(<TagRender />, {
      path: "/render/tag?design=CRP1:R:RAIL:2D5B8A:FFE49A",
      answers: { "GET /api/render/tag": new Promise(() => {}) },
    });

    expect(screen.getByText("Loading...")).toBeTruthy();
  });

  it("frames the plate once the design and its images are in", async () => {
    const { container, backend } = renderWith(<TagRender />, {
      path: "/render/tag?design=CRP1:R:RAIL:2D5B8A:FFE49A",
      answers: {
        "GET /api/render/tag": { tagCode: "CRP1:R:RAIL:2D5B8A:FFE49A" },
      },
    });

    await vi.waitFor(() =>
      expect(container.querySelector("#tag-container")).toBeTruthy(),
    );
    const query = backend.inputsOf("GET /api/render/tag")[0] as URLSearchParams;
    expect(query.get("design")).toBe("CRP1:R:RAIL:2D5B8A:FFE49A");
  });

  it("shows the not found page for a render the gate refuses", async () => {
    renderWith(
      <SidebarProvider>
        <TagRender />
      </SidebarProvider>,
      {
        path: "/render/tag?design=CRP1:R:RAIL:2D5B8A:FFE49A",
        answers: {
          "GET /api/render/tag": () => new Response(null, { status: 403 }),
          "public.gallery.isEnabled": { enabled: false },
        },
      },
    );

    expect(await screen.findByText("Page not found")).toBeTruthy();
  });
});
