import { describe, it, expect } from "vitest";
import { integer, pgEnum, pgTable, serial, text } from "drizzle-orm/pg-core";
import { readSchemaFromDrizzle } from "@/scripts/db/schema/drizzle-reader";

describe("readSchemaFromDrizzle array columns", () => {
  it("reads a text array as an ARRAY of _text", () => {
    const shelf = pgTable("shelf", {
      id: serial("id").primaryKey(),
      labels: text("labels").array(),
      counts: integer("counts").array().notNull(),
    });

    const [table] = readSchemaFromDrizzle({ shelf }).tables;
    const column = (name: string) =>
      table.columns.find((col) => col.columnName === name);

    expect(column("labels")).toMatchObject({
      dataType: "ARRAY",
      udtName: "_text",
      isNullable: true,
    });
    expect(column("counts")).toMatchObject({
      dataType: "ARRAY",
      udtName: "_int4",
      isNullable: false,
    });
  });

  it("refuses an enum array column with a clear message", () => {
    const mood = pgEnum("mood", ["happy", "sad"]);
    const diary = pgTable("diary", {
      id: serial("id").primaryKey(),
      moods: mood("moods").array(),
    });

    expect(() => readSchemaFromDrizzle({ mood, diary })).toThrow(
      'Enum array column "moods" is not supported',
    );
  });
});
