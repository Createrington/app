import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PLAYER,
  PLAYER_HINT_KEY,
  readPlayerHint,
  writePlayerHint,
} from "@/lib/player-hint";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

const STEVE = {
  uuid: "8667ba71-b85a-4004-af54-457a9734eed7",
  username: "Steve",
};

describe("player hint", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to the default player before anyone signed in", () => {
    expect(readPlayerHint()).toEqual(DEFAULT_PLAYER);
  });

  it("remembers the signed in player", () => {
    writePlayerHint(STEVE);

    expect(readPlayerHint()).toEqual(STEVE);
  });

  it("forgets the player on sign out", () => {
    writePlayerHint(STEVE);

    writePlayerHint(null);

    expect(localStorage.getItem(PLAYER_HINT_KEY)).toBeNull();
    expect(readPlayerHint()).toEqual(DEFAULT_PLAYER);
  });

  it.each([
    ["broken JSON", "{nope"],
    ["an empty username", JSON.stringify({ uuid: "x", username: "" })],
    ["a missing uuid", JSON.stringify({ username: "Steve" })],
    ["null", "null"],
  ])("ignores a stored hint with %s", (_label, raw) => {
    localStorage.setItem(PLAYER_HINT_KEY, raw);

    expect(readPlayerHint()).toEqual(DEFAULT_PLAYER);
  });
});
