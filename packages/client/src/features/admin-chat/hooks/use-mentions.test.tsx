import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  detectMention,
  useMentions,
} from "@/features/admin-chat/hooks/use-mentions";
import type { RouterOutput } from "@/lib/trpc";
import { ADMIN, renderHookWith } from "@/test/render";

type Repos = RouterOutput["admin"]["chat"]["repos"];

function repo(name: string): Repos[number] {
  return {
    name,
    fullName: `Createrington/${name}`,
    description: "",
    htmlUrl: `https://gitea.matejhoz.com/Createrington/${name}`,
    private: false,
  };
}

describe("detectMention", () => {
  it("finds the word being typed after an @", () => {
    expect(detectMention("look at @lau", 12)).toEqual({
      start: 8,
      query: "lau",
    });
    expect(detectMention("@", 1)).toEqual({ start: 0, query: "" });
  });

  it("reads only up to the cursor", () => {
    expect(detectMention("@launcher is broken", 4)).toEqual({
      start: 0,
      query: "lau",
    });
  });

  it("accepts the characters a repository path can hold", () => {
    expect(detectMention("@Createrington/app-v2.1_x", 25)).toEqual({
      start: 0,
      query: "Createrington/app-v2.1_x",
    });
  });

  it("ignores an @ that is part of a word, an email or a finished mention", () => {
    expect(detectMention("steve@createrington", 19)).toBeNull();
    expect(detectMention("@app is down", 12)).toBeNull();
    expect(detectMention("@app\nnext", 9)).toBeNull();
    expect(detectMention("@ap!", 4)).toBeNull();
    expect(detectMention("no mention here", 15)).toBeNull();
    expect(detectMention("@app", 0)).toBeNull();
  });
});

describe("useMentions", () => {
  it("offers at most eight repositories whose name holds the query", async () => {
    const repos = [
      ...Array.from({ length: 10 }, (_, i) => repo(`mod-${i}`)),
      repo("app"),
    ];
    const { result } = renderHookWith(() => useMentions(), {
      user: ADMIN,
      answers: { "admin.chat.repos": repos },
    });

    act(() => result.current.onValueChange("@MOD", 4));

    await waitFor(() => expect(result.current.matches).toHaveLength(8));
    expect(result.current.matches.every((r) => r.name.startsWith("mod-"))).toBe(
      true,
    );
  });

  it("swaps the typed query for the full repository name", async () => {
    const { result } = renderHookWith(() => useMentions(), {
      user: ADMIN,
      answers: { "admin.chat.repos": [repo("launcher")] },
    });
    act(() => result.current.onValueChange("fix @lau", 8));

    let accepted: ReturnType<typeof result.current.acceptAt> = null;
    act(() => {
      accepted = result.current.acceptAt(repo("launcher"), "fix @lau");
    });

    expect(accepted).toEqual({
      value: "fix Createrington/launcher ",
      cursor: 27,
    });
    expect(result.current.mention).toBeNull();
    await waitFor(() => expect(result.current.matches).toEqual([]));
  });

  it("does nothing on accept when no mention is open", () => {
    const { result } = renderHookWith(() => useMentions(), { user: ADMIN });

    expect(result.current.acceptAt(repo("app"), "hello")).toBeNull();
  });
});
