import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { Gallery } from "@/features/gallery/Gallery";
import { deferred, fails } from "@/test/backend";
import { renderWith } from "@/test/render";

vi.mock("@/components/skin-runner", () => ({ SkinRunner: () => null }));

type ListOutput = RouterOutput["public"]["gallery"]["list"];
type ListInput = RouterInput["public"]["gallery"]["list"];
type Item = ListOutput["items"][number];

const LIMIT = 24;

function shot(id: number, caption: string | null = `Shot ${id}`): Item {
  return {
    id,
    caption,
    width: 1600,
    height: 900,
    images: {
      full: `https://cdn.example/${id}/full.webp`,
      thumb: `https://cdn.example/${id}/thumb.webp`,
    },
    publishedAt: "2026-11-20T12:00:00.000Z",
    author: { minecraftUuid: `uuid-${id}`, minecraftUsername: "Steve" },
    credits: [],
  };
}

function pageOf(page: number, ids: number[], total: number): ListOutput {
  return {
    items: ids.map((id) => shot(id)),
    pagination: {
      page,
      limit: LIMIT,
      total,
      totalPages: Math.ceil(total / LIMIT),
    },
  };
}

const FIRST_PAGE_IDS = Array.from({ length: LIMIT }, (_, index) => index + 1);
const TWO_PAGES = {
  0: pageOf(0, FIRST_PAGE_IDS, 26),
  1: pageOf(1, [25, 26], 26),
};

function byPage(pages: Record<number, ListOutput>) {
  return (input: unknown) => pages[(input as ListInput).page ?? 0];
}

const ENABLED = { "public.gallery.isEnabled": { enabled: true } };

async function openShot(
  user: ReturnType<typeof renderWith>["user"],
  name: string,
) {
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
}

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

describe("Gallery", () => {
  it("shows a loading screen while it checks whether the gallery is on", () => {
    renderWith(<Gallery />, {
      answers: { "public.gallery.isEnabled": deferred().promise },
    });

    expect(screen.getByText("Loading gallery...")).toBeTruthy();
  });

  it("shows the not found page when the gallery is off", async () => {
    const { backend } = renderWith(<Gallery />, {
      answers: { "public.gallery.isEnabled": { enabled: false } },
    });

    expect(await screen.findByText("Page not found")).toBeTruthy();
    expect(backend.inputsOf("public.gallery.list")).toHaveLength(0);
  });

  it("says why when the gallery switch cannot be read", async () => {
    renderWith(<Gallery />, {
      answers: {
        "public.gallery.isEnabled": fails("SERVICE_UNAVAILABLE", "Down"),
      },
    });

    expect(
      await screen.findByText("Failed to load the gallery: Down"),
    ).toBeTruthy();
  });

  it("asks for the first page of screenshots", async () => {
    const { backend } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": TWO_PAGES[0] },
    });

    expect(
      await screen.findByRole("button", { name: "Shot 1, by Steve" }),
    ).toBeTruthy();
    expect(backend.inputsOf("public.gallery.list")).toEqual([
      { page: 0, limit: LIMIT },
    ]);
  });

  it("says the gallery is empty when nothing is published", async () => {
    renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": pageOf(0, [], 0) },
    });

    expect(
      await screen.findByText("The gallery doesn't contain any images yet"),
    ).toBeTruthy();
  });

  it("offers a retry when the screenshots fail to load", async () => {
    const { user, backend } = renderWith(<Gallery />, {
      answers: {
        ...ENABLED,
        "public.gallery.list": fails("INTERNAL_SERVER_ERROR"),
      },
    });

    expect(await screen.findByText("Failed to load the gallery.")).toBeTruthy();
    backend.answer("public.gallery.list", TWO_PAGES[0]);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(
      await screen.findByRole("button", { name: "Shot 1, by Steve" }),
    ).toBeTruthy();
  });

  it("loads the next page from the paginator", async () => {
    const { user, backend } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": byPage(TWO_PAGES) },
    });
    await screen.findByRole("button", { name: "Shot 1, by Steve" });

    await user.click(screen.getByRole("link", { name: "Go to next page" }));

    expect(
      await screen.findByRole("button", { name: "Shot 25, by Steve" }),
    ).toBeTruthy();
    expect(backend.inputsOf("public.gallery.list")).toContainEqual({
      page: 1,
      limit: LIMIT,
    });
  });

  it("sends a player back to the start when their page emptied out", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: {
        ...ENABLED,
        "public.gallery.list": byPage({
          0: TWO_PAGES[0],
          1: pageOf(1, [], 26),
        }),
      },
    });
    await screen.findByRole("button", { name: "Shot 1, by Steve" });
    await user.click(screen.getByRole("link", { name: "Go to next page" }));

    expect(await screen.findByText("Nothing on this page")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Back to the start" }));

    expect(
      await screen.findByRole("button", { name: "Shot 1, by Steve" }),
    ).toBeTruthy();
  });

  it("opens a screenshot in the lightbox with its place in the gallery", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": byPage(TWO_PAGES) },
    });

    const dialog = await openShot(user, "Shot 1, by Steve");

    expect(within(dialog).getByText("Screenshot 1 of 26")).toBeTruthy();
    expect(within(dialog).getByText("Shot 1")).toBeTruthy();
    expect(
      within(dialog).getByRole("button", { name: "Previous screenshot" }),
    ).toHaveProperty("disabled", true);
  });

  it("steps through screenshots with the arrow keys", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": byPage(TWO_PAGES) },
    });
    const dialog = await openShot(user, "Shot 1, by Steve");

    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(await within(dialog).findByText("Screenshot 2 of 26")).toBeTruthy();

    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    expect(await within(dialog).findByText("Screenshot 1 of 26")).toBeTruthy();
  });

  it("turns to the next page when stepping past the last screenshot", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": byPage(TWO_PAGES) },
    });
    const dialog = await openShot(user, "Shot 24, by Steve");

    await user.click(
      within(dialog).getByRole("button", { name: "Next screenshot" }),
    );

    expect(
      await within(screen.getByRole("dialog")).findByText(
        "Screenshot 25 of 26",
      ),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("dialog")).getByText("Shot 25"),
    ).toBeTruthy();
  });

  it("turns back to the previous page from the first screenshot", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": byPage(TWO_PAGES) },
    });
    await screen.findByRole("button", { name: "Shot 1, by Steve" });
    await user.click(screen.getByRole("link", { name: "Go to next page" }));
    const dialog = await openShot(user, "Shot 25, by Steve");

    await user.click(
      within(dialog).getByRole("button", { name: "Previous screenshot" }),
    );

    expect(
      await within(screen.getByRole("dialog")).findByText(
        "Screenshot 24 of 26",
      ),
    ).toBeTruthy();
  });

  it("stays on the screenshot and says so when the next page fails", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: {
        ...ENABLED,
        "public.gallery.list": (input: unknown) =>
          (input as ListInput).page === 1
            ? fails("INTERNAL_SERVER_ERROR")
            : TWO_PAGES[0],
      },
    });
    const dialog = await openShot(user, "Shot 24, by Steve");

    await user.click(
      within(dialog).getByRole("button", { name: "Next screenshot" }),
    );

    expect(
      await screen.findByText("Could not load the next page of screenshots."),
    ).toBeTruthy();
    expect(within(dialog).getByText("Screenshot 24 of 26")).toBeTruthy();
  });

  it("refreshes the gallery instead of turning to a page that emptied out", async () => {
    const { user, backend } = renderWith(<Gallery />, {
      answers: {
        ...ENABLED,
        "public.gallery.list": byPage({
          0: TWO_PAGES[0],
          1: pageOf(1, [], 26),
        }),
      },
    });
    const dialog = await openShot(user, "Shot 24, by Steve");
    const asked = backend.inputsOf("public.gallery.list").length;

    await user.click(
      within(dialog).getByRole("button", { name: "Next screenshot" }),
    );

    await waitFor(() =>
      expect(backend.inputsOf("public.gallery.list").length).toBeGreaterThan(
        asked,
      ),
    );
    expect(within(dialog).getByText("Screenshot 24 of 26")).toBeTruthy();
  });

  it("closes the lightbox from its close button", async () => {
    const { user } = renderWith(<Gallery />, {
      answers: { ...ENABLED, "public.gallery.list": byPage(TWO_PAGES) },
    });
    const dialog = await openShot(user, "Shot 1, by Steve");

    await user.click(within(dialog).getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
