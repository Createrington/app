import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SubmissionImage } from "@/features/admin/gallery/components/submission-image";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const ORIGINAL = "/api/gallery/submissions/7/original";

function png() {
  return new Response(new Blob(["png"], { type: "image/png" }), {
    headers: { "content-type": "image/png" },
  });
}

describe("SubmissionImage", () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:original");
    URL.revokeObjectURL = vi.fn();
  });

  it("downloads the original through the api and offers it at full size", async () => {
    const { backend } = renderWith(
      <SubmissionImage source={ORIGINAL} alt="A sky island" />,
      { user: ADMIN, answers: { [`GET ${ORIGINAL}`]: png } },
    );

    const image = await screen.findByRole("img", { name: "A sky island" });

    expect(image.getAttribute("src")).toBe("blob:original");
    expect(
      screen.getByRole("link", { name: "Full size" }).getAttribute("href"),
    ).toBe("blob:original");
    expect(backend.routes()).toEqual([`GET ${ORIGINAL}`]);
  });

  it("says the original could not be loaded when the download fails", async () => {
    renderWith(<SubmissionImage source={ORIGINAL} alt="A sky island" />, {
      user: ADMIN,
      answers: { [`GET ${ORIGINAL}`]: fails("NOT_FOUND") },
    });

    expect(
      await screen.findByText("The original could not be loaded"),
    ).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("says no image is stored when there is no source", () => {
    const { backend } = renderWith(
      <SubmissionImage source={null} alt="A sky island" />,
      { user: ADMIN },
    );

    expect(screen.getByText("No image stored")).toBeTruthy();
    expect(backend.routes()).toEqual([]);
  });

  it("frees the downloaded image when it is unmounted", async () => {
    const { unmount } = renderWith(
      <SubmissionImage source={ORIGINAL} alt="A sky island" />,
      { user: ADMIN, answers: { [`GET ${ORIGINAL}`]: png } },
    );
    await screen.findByRole("img", { name: "A sky island" });

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:original");
  });
});
