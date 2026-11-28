import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Paginator, type PaginatorProps } from "@/components/paginator";
import { renderWith } from "@/test/render";

function renderPaginator(props: Partial<PaginatorProps> = {}) {
  const onPageChange = vi.fn();
  const rendered = renderWith(
    <Paginator
      page={0}
      limit={10}
      total={95}
      totalPages={10}
      onPageChange={onPageChange}
      {...props}
    />,
  );
  return { ...rendered, onPageChange };
}

function pageNumbers(): string[] {
  return screen
    .getAllByRole("link")
    .map((link) => link.textContent ?? "")
    .filter((text) => /^\d+$/.test(text));
}

describe("Paginator", () => {
  it("renders nothing when there is nothing to show", () => {
    const { container } = renderPaginator({ total: 0, totalPages: 0 });

    expect(container.textContent).toBe("");
  });

  it("only counts the rows when everything fits on one page", () => {
    renderPaginator({ total: 3, totalPages: 1 });

    expect(screen.getByText("Showing 3 entries")).toBeTruthy();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("names a single row in the singular", () => {
    renderPaginator({ total: 1, totalPages: 1, itemLabel: "player" });

    expect(screen.getByText("Showing 1 player")).toBeTruthy();
  });

  it("pluralises a label ending in a consonant and y with ies", () => {
    renderPaginator({ total: 4, totalPages: 1, itemLabel: "reply" });

    expect(screen.getByText("Showing 4 replies")).toBeTruthy();
  });

  it("pluralises a label ending in a vowel and y with an s", () => {
    renderPaginator({ total: 4, totalPages: 1, itemLabel: "key" });

    expect(screen.getByText("Showing 4 keys")).toBeTruthy();
  });

  it("shows the range of the current page and caps it at the total", () => {
    renderPaginator({ page: 9 });

    expect(screen.getByText("Showing 91-95 of 95 entries")).toBeTruthy();
  });

  it("marks the current page", () => {
    renderPaginator({ page: 0 });

    expect(
      screen.getByRole("link", { name: "1" }).getAttribute("aria-current"),
    ).toBe("page");
  });

  it("goes to the page that was clicked", async () => {
    const { user, onPageChange } = renderPaginator();

    await user.click(screen.getByRole("link", { name: "3" }));

    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("goes one page on and one page back from the middle", async () => {
    const { user, onPageChange } = renderPaginator({ page: 4 });

    await user.click(screen.getByRole("link", { name: "Go to next page" }));
    await user.click(screen.getByRole("link", { name: "Go to previous page" }));

    expect(onPageChange.mock.calls).toEqual([[5], [3]]);
  });

  it("does not go back from the first page", async () => {
    const { user, onPageChange } = renderPaginator({ page: 0 });

    await user.click(screen.getByRole("link", { name: "Go to previous page" }));

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("does not go on from the last page", async () => {
    const { user, onPageChange } = renderPaginator({ page: 9 });

    await user.click(screen.getByRole("link", { name: "Go to next page" }));

    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("lists every page when there are five or fewer", () => {
    renderPaginator({ total: 50, totalPages: 5 });

    expect(pageNumbers()).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("shows the first pages and the last one near the start", () => {
    renderPaginator({ page: 1 });

    expect(pageNumbers()).toEqual(["1", "2", "3", "4", "10"]);
  });

  it("shows the neighbours of the current page with the first and last in the middle", () => {
    renderPaginator({ page: 5 });

    expect(pageNumbers()).toEqual(["1", "5", "6", "7", "10"]);
    expect(screen.getAllByText("More pages")).toHaveLength(2);
  });

  it("shows the last pages and the first one near the end", () => {
    renderPaginator({ page: 8 });

    expect(pageNumbers()).toEqual(["1", "7", "8", "9", "10"]);
  });
});
