import { screen, waitFor } from "@testing-library/react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { AdminTools } from "@/features/admin/tools/AdminTools";
import type { RouterOutput } from "@/lib/trpc";
import { fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const PINS_KEY = "admin-tools-pins";

const REFRESHED: RouterOutput["admin"]["refetchDiscordEntities"] = {
  roles: 12,
  channels: 30,
  categories: 4,
};

function Where() {
  return <p>At {useLocation().pathname}</p>;
}

function renderTools(answers = {}) {
  return renderWith(
    <>
      <AdminTools />
      <Where />
    </>,
    { answers, user: ADMIN, path: "/admin/tools" },
  );
}

function toolTitles() {
  return screen
    .queryAllByRole("button", { name: /^(Pin|Unpin) / })
    .map((button) =>
      (button.getAttribute("aria-label") ?? "").replace(/^(Pin|Unpin) /, ""),
    );
}

describe("AdminTools", () => {
  it("lists every tool under the All tab", () => {
    renderTools();

    expect(toolTitles()).toHaveLength(13);
    expect(screen.getByRole("tab", { name: /All/ }).textContent).toBe("All13");
  });

  it("narrows the tools to one category", async () => {
    const { user } = renderTools();

    await user.click(screen.getByRole("tab", { name: /Reference/ }));

    expect(toolTitles()).toEqual(["Command Docs", "Stat Search"]);
  });

  it("searches tool titles and descriptions", async () => {
    const { user } = renderTools();

    await user.type(screen.getByPlaceholderText("Search tools..."), "discord");

    expect(toolTitles()).toEqual([
      "Embed Builder",
      "Auto Messages",
      "Player Prompts",
      "Gallery",
      "Command Docs",
    ]);
  });

  it("says when no tool matches the search", async () => {
    const { user } = renderTools();

    await user.type(screen.getByPlaceholderText("Search tools..."), "zzz");

    expect(screen.getByText("No tools match “zzz”.")).toBeTruthy();
  });

  it("opens a tool from its card", async () => {
    const { user } = renderTools();

    await user.click(screen.getByRole("button", { name: /^Votes/ }));

    expect(screen.getByText("At /admin/tools/votes")).toBeTruthy();
  });

  it("pins a tool, remembers it and opens it from the pinned row", async () => {
    const { user } = renderTools();

    await user.click(screen.getByRole("button", { name: "Pin Stat Search" }));

    expect(
      screen
        .getByRole("button", { name: "Unpin Stat Search" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(JSON.parse(localStorage.getItem(PINS_KEY) ?? "null")).toEqual([
      "/admin/tools/stat-search",
    ]);
    expect(screen.getByText("Pinned")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Stat Search" }));
    expect(screen.getByText("At /admin/tools/stat-search")).toBeTruthy();
  });

  it("restores pins from storage and drops ones that no longer exist", () => {
    localStorage.setItem(
      PINS_KEY,
      JSON.stringify(["/admin/tools/faq", "/admin/tools/crypto"]),
    );

    renderTools();

    expect(
      screen.getByRole("button", { name: "Unpin FAQ Auto-Responder" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Unpin / })).toHaveLength(1);
  });

  it("refuses a fifth pin and says how many are allowed", async () => {
    localStorage.setItem(
      PINS_KEY,
      JSON.stringify([
        "/admin/tools/faq",
        "/admin/tools/votes",
        "/admin/tools/parties",
        "/admin/tools/gallery",
      ]),
    );
    const { user } = renderTools();

    await user.click(screen.getByRole("button", { name: "Pin Stat Search" }));

    expect(await screen.findByText("You can pin up to 4 tools")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Unpin / })).toHaveLength(4);
  });

  it("unpins a pinned tool", async () => {
    localStorage.setItem(PINS_KEY, JSON.stringify(["/admin/tools/faq"]));
    const { user } = renderTools();

    await user.click(
      screen.getByRole("button", { name: "Unpin FAQ Auto-Responder" }),
    );

    expect(screen.queryByText("Pinned")).toBeNull();
    expect(JSON.parse(localStorage.getItem(PINS_KEY) ?? "null")).toEqual([]);
  });

  it("refreshes the Discord data and reports what came back", async () => {
    const { user, backend } = renderTools({
      "admin.refetchDiscordEntities": REFRESHED,
    });

    await user.click(
      screen.getByRole("button", { name: "Refresh Discord data" }),
    );

    expect(
      await screen.findByText("Refreshed: 12 roles, 30 channels, 4 categories"),
    ).toBeTruthy();
    expect(backend.inputsOf("admin.refetchDiscordEntities")).toHaveLength(1);
  });

  it("reports a failed Discord refresh", async () => {
    const { user } = renderTools({
      "admin.refetchDiscordEntities": fails(
        "SERVICE_UNAVAILABLE",
        "Discord is unreachable",
      ),
    });

    await user.click(
      screen.getByRole("button", { name: "Refresh Discord data" }),
    );

    await waitFor(() =>
      expect(screen.getByText("Discord is unreachable")).toBeTruthy(),
    );
  });
});
