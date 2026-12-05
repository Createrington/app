import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TeamTag } from "@/features/team-tag/team-tag";
import { PLAYER, renderWith } from "@/test/render";

const BRASS_CODE = "CRP1:R:CRTN:D9A441:3B230E";

function renderPage(path = "/team-tag") {
  return renderWith(<TeamTag />, { path, user: PLAYER });
}

function heading() {
  return screen.getByRole("heading", { level: 2 }).textContent;
}

function next() {
  return screen.getByRole("button", { name: "Next" });
}

function copyButtons() {
  return screen.getAllByRole("button", { name: "Copy" });
}

describe("TeamTag", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens on naming the party with the brass plate", () => {
    renderPage();

    expect(screen.getByText("Step 1 of 3")).toBeTruthy();
    expect(heading()).toBe("Name your party");
    expect(
      screen
        .getByRole("button", { name: "Brass" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("tab", { name: "Step 1: Name your party" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("walks through the colours to the code", async () => {
    const { user } = renderPage();

    await user.click(next());
    expect(heading()).toBe("Pick the colours");
    expect(
      screen.getByText(/The preview above updates as you go/),
    ).toBeTruthy();

    await user.click(next());
    expect(heading()).toBe("Send it to an admin");
    expect(screen.getByText(BRASS_CODE)).toBeTruthy();
  });

  it("switches the preview to the tab list on the last step", async () => {
    const { user } = renderPage();
    const tabList = () => screen.getByRole("tab", { name: "Tab list" });

    expect(tabList().getAttribute("aria-selected")).toBe("false");
    await user.click(
      screen.getByRole("tab", { name: "Step 3: Send it to an admin" }),
    );

    expect(tabList().getAttribute("aria-selected")).toBe("true");
  });

  it("goes back a step and returns the preview to the close up", async () => {
    const { user } = renderPage();

    await user.click(
      screen.getByRole("tab", { name: "Step 3: Send it to an admin" }),
    );
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(heading()).toBe("Pick the colours");
    expect(
      screen
        .getByRole("tab", { name: "Close up" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("copies the code", async () => {
    const { user } = renderPage();

    await user.click(
      screen.getByRole("tab", { name: "Step 3: Send it to an admin" }),
    );
    await user.click(copyButtons().slice(-1)[0]);

    expect(await navigator.clipboard.readText()).toBe(BRASS_CODE);
    expect(await screen.findByText("Copied to clipboard")).toBeTruthy();
  });

  it("copies a link that opens the design", async () => {
    const { user } = renderPage();

    await user.click(
      screen.getByRole("tab", { name: "Step 3: Send it to an admin" }),
    );
    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await navigator.clipboard.readText()).toBe(
      `${window.location.origin}${window.location.pathname}?design=${BRASS_CODE}`,
    );
  });

  it("locks the later steps and the copy button until the tag is complete", async () => {
    const { user } = renderPage();
    const tag = screen.getByRole("textbox", {
      name: "Tag, 4 letters or digits",
    });
    act(() => tag.focus());

    await user.keyboard("{Backspace}");

    expect(
      screen.getByText(
        "1 more character: tags are exactly 4 letters or digits.",
      ),
    ).toBeTruthy();
    expect(next()).toHaveProperty("disabled", true);
    expect(copyButtons()[0]).toHaveProperty("disabled", true);
    expect(
      screen.getByRole("tab", { name: "Step 2: Pick the colours" }),
    ).toHaveProperty("disabled", true);
  });

  it("builds the code from the picked preset and fades", async () => {
    const { user } = renderPage();

    await user.click(screen.getByRole("button", { name: "Railway" }));
    await user.click(next());
    await user.click(screen.getByRole("switch", { name: /Fade the letters/ }));
    await user.click(next());

    expect(screen.getByText("CRP1:R:CRTN:2D5B8A:FFE49A:l7A4A12")).toBeTruthy();
  });

  it("jumps to the code after a pasted design is loaded", async () => {
    const { user } = renderPage();

    await user.click(
      screen.getByRole("button", { name: /Already have a code/ }),
    );
    await user.type(
      screen.getByRole("textbox", { name: "Design code" }),
      "CRP1:R:VOID:2A2340:C9A6FF{Enter}",
    );

    expect(heading()).toBe("Send it to an admin");
    expect(screen.getByText("CRP1:R:VOID:2A2340:C9A6FF")).toBeTruthy();
  });

  it("opens a shared link straight on its code", async () => {
    renderPage("/team-tag?design=CRP1:R:ZINC:BCC8CB:24323A:pFFFFFF");

    await waitFor(() => expect(heading()).toBe("Send it to an admin"));
    expect(screen.getByText("CRP1:R:ZINC:BCC8CB:24323A:pFFFFFF")).toBeTruthy();
  });

  it("keeps the draft for the next visit", async () => {
    const first = renderPage();
    await first.user.click(screen.getByRole("button", { name: "Signal" }));
    first.unmount();

    const { user } = renderPage();
    await user.click(
      screen.getByRole("tab", { name: "Step 3: Send it to an admin" }),
    );

    expect(screen.getByText("CRP1:R:CRTN:B5302A:FFFFFF")).toBeTruthy();
  });

  it("puts the title in a page header on a wide screen", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1280);

    renderPage();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Team tag" }),
    ).toBeTruthy();
    expect(screen.getByText("Live preview")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Tab list" })).toBeNull();
    await screen.findByRole("button", { name: "Colours" });
  });

  it("describes the preview on the left on a wide screen", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1280);
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Colours" }));

    expect(heading()).toBe("Pick the colours");
    expect(
      screen.getByText(/The preview on the left updates as you go/),
    ).toBeTruthy();
  });
});
