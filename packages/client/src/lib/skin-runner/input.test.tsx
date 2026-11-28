import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Input } from "@/lib/skin-runner/input";

let canvas: HTMLCanvasElement;
let input: Input;
let onPress: ReturnType<typeof vi.fn<() => void>>;

function key(type: "keyDown" | "keyUp", code: string, init = {}) {
  return fireEvent[type](window, { code, ...init });
}

function pointer(
  type: "pointerDown" | "pointerMove" | "pointerUp",
  target: EventTarget,
  init: { pointerId?: number; clientY?: number; button?: number } = {},
) {
  const event = new MouseEvent(type.toLowerCase(), {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    clientY: init.clientY ?? 0,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  target.dispatchEvent(event);
  return event;
}

describe("Input", () => {
  beforeEach(() => {
    canvas = document.createElement("canvas");
    document.body.append(canvas);
    onPress = vi.fn<() => void>();
    input = new Input(canvas, onPress);
  });

  afterEach(() => {
    input.destroy();
    document.body.innerHTML = "";
  });

  it("presses jump once per key press and holds it until release", () => {
    key("keyDown", "Space");
    key("keyDown", "Space", { repeat: true });

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(input.jumpHeld).toBe(true);

    key("keyUp", "Space");
    expect(input.jumpHeld).toBe(false);
  });

  it.each(["ArrowUp", "KeyW"])("jumps on %s as well", (code) => {
    key("keyDown", code);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("slides while a down key is held", () => {
    key("keyDown", "ArrowDown");
    expect(input.downHeld).toBe(true);
    expect(onPress).not.toHaveBeenCalled();

    key("keyUp", "ArrowDown");
    expect(input.downHeld).toBe(false);
  });

  it("keeps the page's own shortcuts and form fields working", () => {
    const field = document.createElement("input");
    document.body.append(field);

    expect(key("keyDown", "Space", { ctrlKey: true })).toBe(true);
    fireEvent.keyDown(field, { code: "Space" });

    expect(onPress).not.toHaveBeenCalled();
    expect(input.jumpHeld).toBe(false);
  });

  it("stops the page from scrolling on the game keys", () => {
    expect(key("keyDown", "Space")).toBe(false);
    expect(key("keyDown", "KeyS")).toBe(false);
    expect(key("keyDown", "KeyQ")).toBe(true);
  });

  it("jumps on a tap and slides on a downward swipe", () => {
    pointer("pointerDown", canvas, { clientY: 100 });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(input.jumpHeld).toBe(true);

    pointer("pointerMove", window, { clientY: 120 });
    expect(input.downHeld).toBe(false);
    pointer("pointerMove", window, { clientY: 130 });
    expect(input.downHeld).toBe(true);
    expect(input.jumpHeld).toBe(false);

    pointer("pointerUp", window);
    expect(input.downHeld).toBe(false);
  });

  it("follows only the first finger and ignores other mouse buttons", () => {
    pointer("pointerDown", canvas, { button: 2 });
    expect(onPress).not.toHaveBeenCalled();

    pointer("pointerDown", canvas, { pointerId: 1 });
    pointer("pointerDown", canvas, { pointerId: 2 });
    pointer("pointerUp", window, { pointerId: 2 });

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(input.jumpHeld).toBe(true);
  });

  it("lets go of everything when the window loses focus", () => {
    key("keyDown", "Space");
    key("keyDown", "ArrowDown");

    fireEvent.blur(window);

    expect(input.jumpHeld).toBe(false);
    expect(input.downHeld).toBe(false);
  });

  it("hands out a queued jump only once", () => {
    input.queueJump();

    expect(input.takeJump()).toBe(true);
    expect(input.takeJump()).toBe(false);
  });

  it("stops listening once destroyed", () => {
    input.destroy();

    key("keyDown", "Space");
    pointer("pointerDown", canvas);

    expect(onPress).not.toHaveBeenCalled();
  });
});
