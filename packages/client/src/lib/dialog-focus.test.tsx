import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { focusTextFieldOnOpen } from "@/lib/dialog-focus";

function shownRects(this: Element) {
  const hidden = this.closest("[data-hidden]") !== null;
  return (hidden ? [] : [new DOMRect(0, 0, 10, 10)]) as unknown as DOMRectList;
}

function dialog(html: string): HTMLElement {
  const content = document.createElement("div");
  content.tabIndex = -1;
  content.innerHTML = html;
  document.body.append(content);
  return content;
}

function open(content: HTMLElement, prevented = false): Event {
  const event = new Event("open", { cancelable: true });
  if (prevented) event.preventDefault();
  content.addEventListener("open", focusTextFieldOnOpen, { once: true });
  content.dispatchEvent(event);
  return event;
}

describe("focusTextFieldOnOpen", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getClientRects").mockImplementation(
      shownRects,
    );
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("focuses the first text field when it leads the dialog", () => {
    const content = dialog('<input aria-label="Name" /><button>Save</button>');

    const event = open(content);

    expect(document.activeElement).toBe(content.querySelector("input"));
    expect(event.defaultPrevented).toBe(true);
  });

  it("focuses a leading textarea", () => {
    const content = dialog("<textarea></textarea><button>Send</button>");

    open(content);

    expect(document.activeElement).toBe(content.querySelector("textarea"));
  });

  it("focuses the dialog itself when a button comes first", () => {
    const content = dialog("<button>Delete</button><input />");

    open(content);

    expect(document.activeElement).toBe(content);
  });

  it("does not count a checkbox as a text field", () => {
    const content = dialog('<input type="checkbox" /><input />');

    open(content);

    expect(document.activeElement).toBe(content);
  });

  it("skips disabled, hidden and invisible controls", () => {
    const content = dialog(
      [
        "<button disabled>Off</button>",
        '<input type="hidden" />',
        "<div data-hidden><button>Collapsed</button></div>",
        '<input aria-label="Search" />',
      ].join(""),
    );

    open(content);

    expect(document.activeElement).toBe(
      content.querySelector('[aria-label="Search"]'),
    );
  });

  it("leaves focus alone when the open was already handled", () => {
    const content = dialog("<input />");

    open(content, true);

    expect(document.activeElement).toBe(document.body);
  });
});
