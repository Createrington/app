import type { ComponentProps } from "react";
import { screen, within } from "@testing-library/react";
import { Ban, Eye, Pencil, Trash2 } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import {
  DataTable,
  loadingRowCount,
  type DataTableAction,
  type DataTableColumn,
} from "@/components/data-table";
import { renderWith } from "@/test/render";

type Player = { id: number; name: string; note: string | null };

const PLAYERS: Player[] = [
  { id: 1, name: "Steve", note: "Builder" },
  { id: 2, name: "Alex", note: null },
  { id: 3, name: "Herobrine", note: "Suspicious" },
];

const COLUMNS: DataTableColumn<Player>[] = [
  { key: "name", header: "Name", render: (player) => player.name },
  { key: "note", header: "Note", render: (player) => player.note },
];

type Props = Partial<ComponentProps<typeof DataTable<Player>>>;

function renderTable(props: Props = {}) {
  return renderWith(
    <DataTable
      columns={COLUMNS}
      rows={PLAYERS}
      rowKey={(player) => player.id}
      {...props}
    />,
  );
}

function bodyRows(): HTMLElement[] {
  return within(screen.getAllByRole("rowgroup")[1]).getAllByRole("row");
}

function rowOf(name: string): HTMLElement {
  const row = screen.getByRole("cell", { name }).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

function actionsOf(
  overrides: Partial<
    Record<"view" | "edit" | "ban" | "delete", Partial<DataTableAction>>
  > = {},
) {
  const view = {
    label: "View",
    icon: Eye,
    onClick: vi.fn(),
    ...overrides.view,
  };
  const edit = {
    label: "Edit",
    icon: Pencil,
    onClick: vi.fn(),
    ...overrides.edit,
  };
  const ban = {
    label: "Ban",
    icon: Ban,
    variant: "destructive" as const,
    onClick: vi.fn(),
    ...overrides.ban,
  };
  const remove = {
    label: "Delete",
    icon: Trash2,
    variant: "destructive" as const,
    onClick: vi.fn(),
    ...overrides.delete,
  };
  return { view, edit, ban, remove };
}

describe("DataTable", () => {
  it("renders a row for each item with a dash for an empty cell", () => {
    renderTable();

    expect(screen.getByRole("columnheader", { name: "Name" })).toBeTruthy();
    expect(bodyRows()).toHaveLength(3);
    expect(within(rowOf("Alex")).getByText("-")).toBeTruthy();
  });

  it("shows the asked number of placeholder rows while loading", () => {
    renderTable({ loading: true, loadingRows: 4 });

    expect(bodyRows()).toHaveLength(4);
    expect(screen.queryByRole("cell", { name: "Steve" })).toBeNull();
  });

  it("does not ask for row actions while loading", () => {
    const actions = vi.fn(() => []);
    renderTable({ loading: true, actions });

    expect(actions).not.toHaveBeenCalled();
  });

  it("sorts from a sortable header", async () => {
    const onSort = vi.fn();
    const { user } = renderTable({
      columns: [{ ...COLUMNS[0], sorted: "asc", onSort }, COLUMNS[1]],
    });

    await user.click(screen.getByRole("button", { name: "Name" }));

    expect(onSort).toHaveBeenCalledOnce();
  });

  it("opens a row when it is clicked", async () => {
    const onRowClick = vi.fn();
    const { user } = renderTable({ onRowClick });

    await user.click(screen.getByRole("cell", { name: "Alex" }));

    expect(onRowClick).toHaveBeenCalledWith(PLAYERS[1]);
  });

  it("does not open a row when one of its buttons is clicked", async () => {
    const onRowClick = vi.fn();
    const { view } = actionsOf();
    const { user } = renderTable({ onRowClick, actions: () => [view] });

    await user.click(
      within(rowOf("Steve")).getByRole("button", { name: "View" }),
    );

    expect(view.onClick).toHaveBeenCalledOnce();
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("opens a focused row with Enter and with Space", async () => {
    const onRowClick = vi.fn();
    const { user } = renderTable({ onRowClick });

    rowOf("Steve").focus();
    await user.keyboard("{Enter}");
    rowOf("Alex").focus();
    await user.keyboard(" ");

    expect(onRowClick.mock.calls).toEqual([[PLAYERS[0]], [PLAYERS[1]]]);
  });

  it("moves between rows with the arrow keys and skips an expanded row", async () => {
    const { user } = renderTable({
      onRowClick: vi.fn(),
      expandedKey: 1,
      renderExpanded: (player) => <p>Details of {player.name}</p>,
    });

    rowOf("Steve").focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(rowOf("Alex"));

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(rowOf("Herobrine"));

    await user.keyboard("{ArrowUp}");
    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(rowOf("Steve"));
  });

  it("shows the details under the expanded row only", () => {
    renderTable({
      expandedKey: 2,
      renderExpanded: (player) => <p>Details of {player.name}</p>,
    });

    expect(screen.getByText("Details of Alex")).toBeTruthy();
    expect(screen.queryAllByText(/^Details of/)).toHaveLength(1);
  });

  it("puts up to two actions inline as buttons", async () => {
    const { view, ban } = actionsOf();
    const { user } = renderTable({ actions: () => [view, ban] });

    const row = within(rowOf("Steve"));
    await user.click(row.getByRole("button", { name: "Ban" }));

    expect(ban.onClick).toHaveBeenCalledOnce();
    expect(row.getByRole("button", { name: "View" })).toBeTruthy();
    expect(row.queryByRole("button", { name: "More actions" })).toBeNull();
  });

  it("keeps the first safe action inline and moves the rest into a menu", async () => {
    const { view, edit, ban, remove } = actionsOf();
    const { user } = renderTable({ actions: () => [ban, edit, view, remove] });

    const row = within(rowOf("Steve"));
    expect(row.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(row.queryByRole("button", { name: "Ban" })).toBeNull();

    await user.click(row.getByRole("button", { name: "More actions" }));
    const items = (await screen.findAllByRole("menuitem")).map(
      (item) => item.textContent,
    );
    expect(items).toEqual(["Ban", "View", "Delete"]);

    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(remove.onClick).toHaveBeenCalledOnce();
  });

  it("puts every action in the menu when it has no inline slots", async () => {
    const { view, edit } = actionsOf();
    const { user } = renderTable({
      actions: () => [view, edit],
      actionSlots: 0,
    });

    const row = within(rowOf("Steve"));
    expect(row.queryByRole("button", { name: "View" })).toBeNull();
    await user.click(row.getByRole("button", { name: "More actions" }));

    expect(
      (await screen.findAllByRole("menuitem")).map((item) => item.textContent),
    ).toEqual(["View", "Edit"]);
  });

  it("holds the actions of a busy row", () => {
    const { view, edit, ban } = actionsOf();
    renderTable({
      actions: () => [view, edit, ban],
      isRowBusy: (player) => player.id === 1,
    });

    const busy = within(rowOf("Steve"));
    expect(
      busy.getByRole<HTMLButtonElement>("button", { name: /View/ }).disabled,
    ).toBe(true);
    expect(
      busy.getByRole<HTMLButtonElement>("button", { name: /More actions/ })
        .disabled,
    ).toBe(true);
    expect(
      within(rowOf("Alex")).getByRole<HTMLButtonElement>("button", {
        name: "View",
      }).disabled,
    ).toBe(false);
  });

  it("holds a disabled action", () => {
    const { view, edit } = actionsOf({ edit: { disabled: true } });
    renderTable({ actions: () => [view, edit] });

    expect(
      within(rowOf("Steve")).getByRole<HTMLButtonElement>("button", {
        name: "Edit",
      }).disabled,
    ).toBe(true);
  });

  it("leaves the actions cell empty for a row without actions", () => {
    const { view } = actionsOf();
    renderTable({
      actions: (player) => (player.id === 1 ? [view] : []),
    });

    expect(within(rowOf("Alex")).queryAllByRole("button")).toHaveLength(0);
    expect(
      within(rowOf("Steve")).getByRole("button", { name: "View" }),
    ).toBeTruthy();
  });
});

describe("loadingRowCount", () => {
  it("expects a full page while the total is unknown", () => {
    expect(loadingRowCount(0, 20, 0)).toBe(20);
  });

  it("expects only the rows left on the last page", () => {
    expect(loadingRowCount(2, 20, 45)).toBe(5);
  });

  it("expects a full page in the middle", () => {
    expect(loadingRowCount(1, 20, 45)).toBe(20);
  });

  it("expects at least one row past the end", () => {
    expect(loadingRowCount(5, 20, 45)).toBe(1);
  });
});
