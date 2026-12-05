import { afterEach, describe, expect, it, vi } from "vitest";
import { insertAtCursor } from "@/lib/insert-at-cursor";

function field(value: string, cursor: number): HTMLInputElement {
  const input = document.createElement("input");
  input.value = value;
  document.body.append(input);
  input.setSelectionRange(cursor, cursor);
  return input;
}

describe("insertAtCursor", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("puts the text where the cursor is", () => {
    const input = field("hello world", 5);
    const onChange = vi.fn();

    insertAtCursor(input, input.value, ",", onChange);

    expect(onChange).toHaveBeenCalledWith("hello, world");
  });

  it("moves the cursor past the inserted text and focuses the field", async () => {
    const input = field("ab", 1);

    insertAtCursor(input, "ab", ":smile:", (next) => {
      input.value = next;
    });

    await vi.waitFor(() => expect(input.selectionStart).toBe(8));
    expect(input.selectionEnd).toBe(8);
    expect(document.activeElement).toBe(input);
  });

  it("appends to the end without a field", () => {
    const onChange = vi.fn();

    insertAtCursor(null, "hello", "!", onChange);

    expect(onChange).toHaveBeenCalledWith("hello!");
  });
});
