import { screen, within } from "@testing-library/react";
import { Inbox } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { PagedTable, TableCard } from "@/components/paged-table";
import type { DataTableColumn } from "@/components/data-table";
import type { PagedRows } from "@/hooks/use-paged-query";
import { renderWith } from "@/test/render";

type Ticket = { id: number; title: string };

const COLUMNS: DataTableColumn<Ticket>[] = [
  { key: "title", header: "Title", render: (ticket) => ticket.title },
];

const EMPTY = { icon: Inbox, message: "No tickets yet" };

function pagedOf(
  overrides: Partial<PagedRows<Ticket>> = {},
): PagedRows<Ticket> {
  return {
    rows: [
      { id: 1, title: "Lost my items" },
      { id: 2, title: "Griefed base" },
    ],
    page: 0,
    setPage: vi.fn(),
    limit: 2,
    total: 5,
    totalPages: 3,
    loading: false,
    loadingRows: 2,
    error: null,
    retry: vi.fn(),
    ...overrides,
  };
}

function renderTable(paged: PagedRows<Ticket>) {
  return renderWith(
    <PagedTable
      columns={COLUMNS}
      rowKey={(ticket) => ticket.id}
      paged={paged}
      empty={EMPTY}
      itemLabel="ticket"
    />,
  );
}

describe("PagedTable", () => {
  it("shows the rows with the page they are on", () => {
    renderTable(pagedOf());

    expect(screen.getByRole("cell", { name: "Lost my items" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Griefed base" })).toBeTruthy();
    expect(screen.getByText("Showing 1-2 of 5 tickets")).toBeTruthy();
  });

  it("turns the page", async () => {
    const paged = pagedOf();
    const { user } = renderTable(paged);

    await user.click(screen.getByRole("link", { name: "2" }));

    expect(paged.setPage).toHaveBeenCalledWith(1);
  });

  it("shows the empty state once nothing came back", () => {
    renderTable(pagedOf({ rows: [], total: 0, totalPages: 0 }));

    expect(screen.getByText("No tickets yet")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows placeholder rows rather than the empty state while loading", () => {
    renderTable(pagedOf({ rows: [], total: 0, loading: true, loadingRows: 3 }));

    const body = screen.getAllByRole("rowgroup")[1];
    expect(within(body).getAllByRole("row")).toHaveLength(3);
  });

  it("shows the error and retries", async () => {
    const paged = pagedOf({ error: "Could not load tickets" });
    const { user } = renderTable(paged);

    expect(screen.getByText("Could not load tickets")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(paged.retry).toHaveBeenCalledOnce();
  });
});

describe("TableCard", () => {
  it("counts the rows next to its title", () => {
    renderWith(
      <TableCard
        title="Tickets"
        columns={COLUMNS}
        rowKey={(ticket) => ticket.id}
        paged={pagedOf({ total: 1200, totalPages: 600 })}
        empty={EMPTY}
        itemLabel="ticket"
      />,
    );

    expect(
      screen.getByText(`Tickets (${(1200).toLocaleString()})`),
    ).toBeTruthy();
  });

  it("uses a count it is given over the total", () => {
    renderWith(
      <TableCard
        title="Tickets"
        count="12 open"
        columns={COLUMNS}
        rowKey={(ticket) => ticket.id}
        paged={pagedOf()}
        empty={EMPTY}
        itemLabel="ticket"
      />,
    );

    expect(screen.getByText("Tickets (12 open)")).toBeTruthy();
  });
});
