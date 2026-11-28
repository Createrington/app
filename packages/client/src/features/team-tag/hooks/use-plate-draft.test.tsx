import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  draftDesign,
  isCompleteDraft,
  sanitizeTag,
  usePlateDraft,
  type PlateDraft,
} from "@/features/team-tag/hooks/use-plate-draft";
import { renderHookWith } from "@/test/render";

const STORAGE_KEY = "team-tag-draft";

const STORED: PlateDraft = {
  tag: "RAIL",
  plate: 0x2d5b8a,
  letters: 0xffe49a,
  plateFade: 0x112233,
  letterFade: 0x445566,
  plateFadeOn: true,
  letterFadeOn: false,
};

function stored(): unknown {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
}

describe("sanitizeTag", () => {
  it("keeps letters and digits, upper cased, at most four", () => {
    expect(sanitizeTag("ra-il 9x")).toBe("RAIL");
    expect(sanitizeTag("a1")).toBe("A1");
    expect(sanitizeTag("ñ!@#")).toBe("");
  });
});

describe("draftDesign", () => {
  it("only carries a fade that is switched on", () => {
    expect(draftDesign(STORED)).toEqual({
      style: "riveted",
      tag: "RAIL",
      plate: 0x2d5b8a,
      letters: 0xffe49a,
      plateFade: 0x112233,
      letterFade: null,
    });
  });
});

describe("isCompleteDraft", () => {
  it("needs exactly four letters or digits", () => {
    expect(isCompleteDraft(STORED)).toBe(true);
    expect(isCompleteDraft({ ...STORED, tag: "RAI" })).toBe(false);
  });
});

describe("usePlateDraft", () => {
  it("starts from the brass preset with the CRTN tag", () => {
    const { result } = renderHookWith(() => usePlateDraft());

    expect(result.current.draft).toEqual({
      tag: "CRTN",
      plate: 0xd9a441,
      letters: 0x3b230e,
      plateFade: 0x8a5a1e,
      letterFade: 0x7a4a12,
      plateFadeOn: false,
      letterFadeOn: false,
    });
  });

  it("picks up the draft saved last visit", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STORED));

    const { result } = renderHookWith(() => usePlateDraft());

    expect(result.current.draft).toEqual(STORED);
  });

  it("cleans a saved tag that was tampered with", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...STORED, tag: "r-a-i-l-s" }),
    );

    const { result } = renderHookWith(() => usePlateDraft());

    expect(result.current.draft.tag).toBe("RAIL");
  });

  it.each([
    ["a colour out of range", { ...STORED, plate: 0x1000000 }],
    ["a fractional colour", { ...STORED, letters: 1.5 }],
    ["a missing fade flag", { ...STORED, letterFadeOn: undefined }],
    ["a tag that is not text", { ...STORED, tag: 1234 }],
  ])("drops a saved draft with %s", (_, draft) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));

    const { result } = renderHookWith(() => usePlateDraft());

    expect(result.current.draft.tag).toBe("CRTN");
  });

  it("saves every change", () => {
    const { result } = renderHookWith(() => usePlateDraft());

    act(() => result.current.update({ tag: "BOOM", letters: 0xffffff }));

    expect(result.current.draft.tag).toBe("BOOM");
    expect(stored()).toMatchObject({ tag: "BOOM", letters: 0xffffff });
  });

  it("loads a design and switches its fades on", () => {
    const { result } = renderHookWith(() => usePlateDraft());

    act(() =>
      result.current.load({
        style: "riveted",
        tag: "VOID",
        plate: 0x2a2340,
        letters: 0xc9a6ff,
        plateFade: null,
        letterFade: 0x000000,
      }),
    );

    expect(result.current.draft).toEqual({
      tag: "VOID",
      plate: 0x2a2340,
      letters: 0xc9a6ff,
      plateFade: 0x8a5a1e,
      letterFade: 0x000000,
      plateFadeOn: false,
      letterFadeOn: true,
    });
  });
});
