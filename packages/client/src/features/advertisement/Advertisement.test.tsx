import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toPng } from "html-to-image";
import { Advertisement } from "@/features/advertisement/Advertisement";
import { renderWith } from "@/test/render";

vi.mock("html-to-image", () => ({ toPng: vi.fn() }));

afterEach(() => {
  vi.mocked(toPng).mockReset();
  vi.restoreAllMocks();
});

describe("Advertisement", () => {
  it("renders the ad at 1080 square and downloads it as a png", async () => {
    vi.mocked(toPng).mockResolvedValue("data:image/png;base64,AAAA");
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
    const { user } = renderWith(<Advertisement />);

    await user.click(
      screen.getByRole("button", { name: "Download as PNG (1080x1080)" }),
    );

    await waitFor(() => expect(clicked).toHaveLength(1));
    expect(vi.mocked(toPng).mock.calls[0][1]).toEqual({
      width: 1080,
      height: 1080,
      pixelRatio: 1,
    });
    expect(clicked[0].download).toBe("createrington-ad.png");
    expect(clicked[0].href).toBe("data:image/png;base64,AAAA");
  });

  it("tells the player when the image cannot be rendered", async () => {
    vi.mocked(toPng).mockRejectedValue(new Error("tainted canvas"));
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { user } = renderWith(<Advertisement />);

    await user.click(
      screen.getByRole("button", { name: "Download as PNG (1080x1080)" }),
    );

    expect(await screen.findByText("Could not render the image")).toBeTruthy();
    expect(click).not.toHaveBeenCalled();
  });
});
