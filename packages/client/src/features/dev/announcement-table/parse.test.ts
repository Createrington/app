import { describe, expect, it } from "vitest";
import { parseCell, parseTable } from "@/features/dev/announcement-table/parse";

const SOURCE = [
  "# Season rewards",
  "Top players get paid out.",
  "",
  "| Place | Prize | Note |",
  "| :--- | ---: | :---: |",
  "| 1st | **$500** | best |",
  "| 2nd | $250 |",
  "Paid on Sunday.",
].join("\n");

describe("parseCell", () => {
  it("splits bold runs into highlighted segments", () => {
    expect(parseCell("Win **$500** today")).toEqual([
      { text: "Win ", highlight: false },
      { text: "$500", highlight: true },
      { text: " today", highlight: false },
    ]);
  });

  it("gives no segments for an empty cell", () => {
    expect(parseCell("")).toEqual([]);
  });
});

describe("parseTable", () => {
  it("takes the title from the first heading", () => {
    expect(parseTable(SOURCE).title).toBe("Season rewards");
  });

  it("puts text before the table in the intro and text after it in the notes", () => {
    const table = parseTable(SOURCE);

    expect(table.intro).toEqual(["Top players get paid out."]);
    expect(table.notes).toEqual(["Paid on Sunday."]);
  });

  it("reads the column alignment from the separator row", () => {
    expect(parseTable(SOURCE).aligns).toEqual(["left", "right", "center"]);
  });

  it("fills a short row with empty cells up to the header width", () => {
    const { rows } = parseTable(SOURCE);

    expect(rows).toHaveLength(2);
    expect(rows[0][1]).toEqual([{ text: "$500", highlight: true }]);
    expect(rows[1]).toHaveLength(3);
    expect(rows[1][2]).toEqual([]);
  });

  it("aligns the first column left and the rest right without a separator", () => {
    const table = parseTable("| Name | Score |\n| Steve | 10 |");

    expect(table.aligns).toEqual(["left", "right"]);
    expect(table.rows).toEqual([
      [
        [{ text: "Steve", highlight: false }],
        [{ text: "10", highlight: false }],
      ],
    ]);
  });

  it("keeps every line as intro when there is no table", () => {
    const table = parseTable("# Title\nJust text\n# Second heading");

    expect(table.title).toBe("Title");
    expect(table.intro).toEqual(["Just text", "# Second heading"]);
    expect(table.columns).toEqual([]);
    expect(table.rows).toEqual([]);
  });
});
