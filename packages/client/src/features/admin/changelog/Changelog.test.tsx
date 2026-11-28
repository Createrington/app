import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { Changelog } from "@/features/admin/changelog/Changelog";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const CHANGELOG: RouterOutput["admin"]["changelog"]["get"] = {
  content: [
    "## v1.4.0 (2026-11-20)",
    "",
    "### @createrington/server (1.3.2 → 1.4.0)",
    "- Add the `size` field to the launcher answer",
    "- Fix ban expiry",
    "",
    "### @createrington/client (1.2.0 → 1.2.1)",
    "- Polish the header",
    "",
    "## v1.3.1 (2026-11-10)",
    "",
    "### @createrington/server (1.3.1 → 1.3.2)",
    "- Remove a dead route",
  ].join("\n"),
};

function releases() {
  return screen
    .queryAllByRole("article")
    .map((article) => article.getAttribute("data-version"));
}

describe("Changelog", () => {
  it("shows a loading state while the changelog loads", async () => {
    const pending = deferred();
    renderWith(<Changelog />, {
      answers: { "admin.changelog.get": pending.promise },
      user: ADMIN,
    });

    expect(
      await screen.findByRole("status", { name: "Loading changelog..." }),
    ).toBeTruthy();
    pending.resolve(CHANGELOG);
    await screen.findAllByRole("article");
  });

  it("lists every release with its changes tagged by kind", async () => {
    renderWith(<Changelog />, {
      answers: { "admin.changelog.get": CHANGELOG },
      user: ADMIN,
    });

    await screen.findAllByRole("article");
    expect(releases()).toEqual(["v1.4.0", "v1.3.1"]);

    const latest = screen.getAllByRole("article")[0];
    const fix = within(latest).getByText("Fix ban expiry").closest("li");
    expect(within(fix!).getByText("Fix")).toBeTruthy();
    const polish = within(latest).getByText("Polish the header").closest("li");
    expect(within(polish!).getByText("Polish")).toBeTruthy();
    expect(within(latest).getByText("size").tagName).toBe("CODE");
  });

  it("narrows the releases by the search", async () => {
    const { user } = renderWith(<Changelog />, {
      answers: { "admin.changelog.get": CHANGELOG },
      user: ADMIN,
    });

    await screen.findAllByRole("article");
    await user.type(
      screen.getByPlaceholderText("Search the changelog..."),
      "dead route",
    );

    expect(releases()).toEqual(["v1.3.1"]);
    expect(screen.queryByText("Fix ban expiry")).toBeNull();
  });

  it("says so when no change matches the filters", async () => {
    const { user } = renderWith(<Changelog />, {
      answers: { "admin.changelog.get": CHANGELOG },
      user: ADMIN,
    });

    await screen.findAllByRole("article");
    await user.type(
      screen.getByPlaceholderText("Search the changelog..."),
      "nothing like this",
    );

    expect(screen.getByText("No matching changes")).toBeTruthy();
    expect(releases()).toEqual([]);
  });

  it("keeps only the chosen package", async () => {
    const { user } = renderWith(<Changelog />, {
      answers: { "admin.changelog.get": CHANGELOG },
      user: ADMIN,
    });

    await screen.findAllByRole("article");
    await user.click(screen.getAllByRole("combobox")[0]);
    await user.click(
      await screen.findByRole("option", { name: "@createrington/client" }),
    );

    expect(releases()).toEqual(["v1.4.0"]);
    expect(screen.getByText("Polish the header")).toBeTruthy();
    expect(screen.queryByText("Fix ban expiry")).toBeNull();
  });

  it("shows the error and loads again on retry", async () => {
    const { user, backend } = renderWith(<Changelog />, {
      answers: { "admin.changelog.get": fails("FORBIDDEN", "Admins only") },
      user: ADMIN,
    });

    expect(
      await screen.findByText("Failed to load the changelog: Admins only"),
    ).toBeTruthy();

    backend.answer("admin.changelog.get", CHANGELOG);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findAllByRole("article")).toHaveLength(2);
  });
});
