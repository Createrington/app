import { describe, expect, it } from "vitest";
import { CUSTOM_EMOJI_PATTERN, customEmojiUrl } from "@/lib/discord-emoji";

describe("CUSTOM_EMOJI_PATTERN", () => {
  it("reads the name and id of a static custom emoji", () => {
    const match = CUSTOM_EMOJI_PATTERN.exec("<:train_go:123456789>");

    expect(match?.slice(1)).toEqual(["", "train_go", "123456789"]);
  });

  it("marks an animated emoji", () => {
    const match = CUSTOM_EMOJI_PATTERN.exec("<a:spin:42>");

    expect(match?.[1]).toBe("a");
  });

  it.each(["<:x:1>", "<:ok:abc>", "text <:ok:1>", ":ok:"])(
    "does not match %s",
    (value) => {
      expect(CUSTOM_EMOJI_PATTERN.test(value)).toBe(false);
    },
  );
});

describe("customEmojiUrl", () => {
  it("serves a static emoji as webp and an animated one as gif", () => {
    expect(customEmojiUrl("42", false)).toBe(
      "https://cdn.discordapp.com/emojis/42.webp?size=44&quality=lossless",
    );
    expect(customEmojiUrl("42", true)).toBe(
      "https://cdn.discordapp.com/emojis/42.gif?size=44&quality=lossless",
    );
  });
});
