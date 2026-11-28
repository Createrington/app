import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/footer";
import type { RouterOutput } from "@/lib/trpc";
import { renderWith } from "@/test/render";

type GalleryEnabled = RouterOutput["public"]["gallery"]["isEnabled"];

describe("Footer", () => {
  it("links the gallery once it is turned on", async () => {
    renderWith(<Footer />, {
      answers: {
        "public.gallery.isEnabled": { enabled: true } satisfies GalleryEnabled,
      },
    });

    expect(
      (await screen.findByRole("link", { name: "Gallery" })).getAttribute(
        "href",
      ),
    ).toBe("/gallery");
  });

  it("leaves the gallery out while it is turned off", async () => {
    const { backend } = renderWith(<Footer />, {
      answers: {
        "public.gallery.isEnabled": { enabled: false } satisfies GalleryEnabled,
      },
    });

    await waitFor(() =>
      expect(backend.routes()).toContain("public.gallery.isEnabled"),
    );
    expect(screen.queryByRole("link", { name: "Gallery" })).toBeNull();
    expect(screen.getByRole("link", { name: "Donate" })).toBeTruthy();
  });

  it("opens the outside links in a new tab", async () => {
    const { backend } = renderWith(<Footer />, {
      answers: { "public.gallery.isEnabled": { enabled: false } },
    });

    const discord = screen.getByRole("link", { name: "Discord" });
    expect(discord.getAttribute("target")).toBe("_blank");
    expect(discord.getAttribute("rel")).toBe("noopener noreferrer");
    await waitFor(() =>
      expect(backend.routes()).toContain("public.gallery.isEnabled"),
    );
  });
});
