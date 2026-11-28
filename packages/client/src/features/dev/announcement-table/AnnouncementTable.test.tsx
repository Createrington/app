import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toBlob } from "html-to-image";
import { AnnouncementTable } from "@/features/dev/announcement-table/AnnouncementTable";
import { renderWith } from "@/test/render";

vi.mock("html-to-image", () => ({ toBlob: vi.fn() }));

class FakeClipboardItem {
  constructor(readonly items: Record<string, Blob>) {}
}

const PNG = new Blob(["png"], { type: "image/png" });

function captureObjectUrls(): Blob[] {
  const blobs: Blob[] = [];
  Object.assign(URL, {
    createObjectURL: (blob: Blob) => {
      blobs.push(blob);
      return "blob:table";
    },
    revokeObjectURL: () => undefined,
  });
  return blobs;
}

afterEach(() => {
  vi.mocked(toBlob).mockReset();
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AnnouncementTable", () => {
  it("previews the example table", () => {
    renderWith(<AnnouncementTable />);

    const table = screen.getByRole("table");
    expect(
      screen.getByRole("heading", { name: "Mission Rewards" }),
    ).toBeTruthy();
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["", "Before", "After"]);
    expect(within(table).getByText("$5-80")).toBeTruthy();
    expect(
      screen.getByText("Averages, the exact reward is rolled per mission."),
    ).toBeTruthy();
  });

  it("redraws the preview as the source is edited", async () => {
    const { user } = renderWith(<AnnouncementTable />);

    const source = screen.getByRole("textbox");
    await user.clear(source);
    await user.type(
      source,
      "# Prices{enter}| Item | Cost |{enter}| Brass | $4 |",
    );

    expect(screen.getByRole("heading", { name: "Prices" })).toBeTruthy();
    expect(
      within(screen.getByRole("table"))
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["Brass", "$4"]);
  });

  it("copies the rendered image to the clipboard", async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    vi.stubGlobal("ClipboardItem", FakeClipboardItem);
    const { user } = renderWith(<AnnouncementTable />);
    const write = vi
      .spyOn(navigator.clipboard, "write")
      .mockResolvedValue(undefined);

    await user.click(screen.getByRole("button", { name: "Copy image" }));

    expect(
      await screen.findByText("Image copied, paste it into Discord"),
    ).toBeTruthy();
    expect(write.mock.calls[0][0]).toEqual([
      new FakeClipboardItem({ "image/png": PNG }),
    ]);
    expect(vi.mocked(toBlob).mock.calls[0][1]).toEqual({ pixelRatio: 2 });
  });

  it("says so when the clipboard refuses the image", async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    vi.stubGlobal("ClipboardItem", FakeClipboardItem);
    const { user } = renderWith(<AnnouncementTable />);
    vi.spyOn(navigator.clipboard, "write").mockRejectedValue(
      new Error("denied"),
    );

    await user.click(screen.getByRole("button", { name: "Copy image" }));

    expect(await screen.findByText("Could not copy the image")).toBeTruthy();
  });

  it("names the download after the table title", async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    const blobs = captureObjectUrls();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { user } = renderWith(<AnnouncementTable />);

    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(blobs).toEqual([PNG]);
    expect(click.mock.contexts[0]).toHaveProperty(
      "download",
      "mission-rewards.png",
    );
  });

  it("falls back to a generic file name without a title", async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    captureObjectUrls();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const { user } = renderWith(<AnnouncementTable />);

    const source = screen.getByRole("textbox");
    await user.clear(source);
    await user.type(source, "| A | B |");
    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(click.mock.contexts[0]).toHaveProperty("download", "table.png");
  });

  it("tells the admin when the image cannot be rendered", async () => {
    vi.mocked(toBlob).mockResolvedValue(null);
    const { user } = renderWith(<AnnouncementTable />);

    await user.click(screen.getByRole("button", { name: "Download PNG" }));

    expect(await screen.findByText("Could not render the image")).toBeTruthy();
  });
});
