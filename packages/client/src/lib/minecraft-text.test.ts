import { describe, expect, it } from "vitest";
import {
  MINECRAFT_COLORS,
  parseMinecraftText,
  type MinecraftTextSegment,
} from "@/lib/minecraft-text";

const PLAIN: Omit<MinecraftTextSegment, "text"> = {
  color: null,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  obfuscated: false,
};

describe("parseMinecraftText", () => {
  it("keeps plain text as one unstyled segment", () => {
    expect(parseMinecraftText("Welcome")).toEqual([
      [{ text: "Welcome", ...PLAIN }],
    ]);
  });

  it("colours the text after a colour code, with either prefix", () => {
    expect(parseMinecraftText("&aGreen §cRed")).toEqual([
      [
        { text: "Green ", ...PLAIN, color: MINECRAFT_COLORS.a },
        { text: "Red", ...PLAIN, color: MINECRAFT_COLORS.c },
      ],
    ]);
  });

  it("stacks formatting codes until a colour or reset clears them", () => {
    const [line] = parseMinecraftText("&l&oLoud&6gold&nline&rplain");

    expect(line).toEqual([
      { text: "Loud", ...PLAIN, bold: true, italic: true },
      { text: "gold", ...PLAIN, color: MINECRAFT_COLORS["6"] },
      {
        text: "line",
        ...PLAIN,
        color: MINECRAFT_COLORS["6"],
        underline: true,
      },
      { text: "plain", ...PLAIN },
    ]);
  });

  it("reads strikethrough and obfuscated, and upper case codes", () => {
    const [line] = parseMinecraftText("&Mgone&Kmagic");

    expect(line).toEqual([
      { text: "gone", ...PLAIN, strikethrough: true },
      { text: "magic", ...PLAIN, strikethrough: true, obfuscated: true },
    ]);
  });

  it("splits lines and starts each one unstyled", () => {
    expect(parseMinecraftText("&cfirst\r\nsecond")).toEqual([
      [{ text: "first", ...PLAIN, color: MINECRAFT_COLORS.c }],
      [{ text: "second", ...PLAIN }],
    ]);
  });

  it("gives an empty line one empty segment so it still takes up space", () => {
    expect(parseMinecraftText("a\n\nb")[1]).toEqual([{ text: "", ...PLAIN }]);
    expect(parseMinecraftText("&c")).toEqual([
      [{ text: "", ...PLAIN, color: MINECRAFT_COLORS.c }],
    ]);
  });

  it("leaves an ampersand that is not a code in the text", () => {
    expect(parseMinecraftText("Tom & Jerry &z")).toEqual([
      [{ text: "Tom & Jerry &z", ...PLAIN }],
    ]);
  });
});
