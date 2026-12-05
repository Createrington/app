import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideDetail } from "@/features/guides/guide-detail";
import { renderWith } from "@/test/render";

const PROGRESS_KEY = "guide-progress:update-modpack";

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

function renderGuide(slug: string) {
  return renderWith(
    <Routes>
      <Route path="/guides/:slug" element={<GuideDetail />} />
      <Route path="/guides" element={<p>All guides</p>} />
    </Routes>,
    { path: `/guides/${slug}` },
  );
}

function stepHeading() {
  return screen.getByRole("heading", { level: 2 }).textContent;
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GuideDetail", () => {
  it("opens a guide at its first step", () => {
    renderGuide("update-modpack");

    expect(stepHeading()).toBe("Open the Createrington modpack");
    expect(screen.getByRole("button", { name: "Previous" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("moves forward and back and remembers the step", async () => {
    const { user } = renderGuide("update-modpack");

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(stepHeading()).toBe("Check Content Management"));
    expect(localStorage.getItem(PROGRESS_KEY)).toBe("1");

    await user.click(screen.getByRole("button", { name: "Previous" }));
    await waitFor(() =>
      expect(stepHeading()).toBe("Open the Createrington modpack"),
    );
  });

  it("jumps to a step picked in the sidebar", async () => {
    const { user } = renderGuide("update-modpack");

    await user.click(screen.getByRole("button", { name: /Launch & Play/ }));

    await waitFor(() => expect(stepHeading()).toBe("Launch & Play"));
    expect(screen.getByRole("button", { name: "Finish" })).toBeTruthy();
  });

  it("resumes where the player left off", () => {
    localStorage.setItem(PROGRESS_KEY, "2");

    renderGuide("update-modpack");

    expect(stepHeading()).toBe("Change Version");
  });

  it("opens the last step when the saved step is past the end", () => {
    localStorage.setItem(PROGRESS_KEY, "99");

    renderGuide("update-modpack");

    expect(stepHeading()).toBe("Launch & Play");
  });

  it("starts over when the saved step is not a step number", () => {
    localStorage.setItem(PROGRESS_KEY, "1.5");

    renderGuide("update-modpack");

    expect(stepHeading()).toBe("Open the Createrington modpack");
  });

  it("returns to the guide list and forgets the progress on finish", async () => {
    localStorage.setItem(PROGRESS_KEY, "3");
    const { user } = renderGuide("update-modpack");

    await user.click(screen.getByRole("button", { name: "Finish" }));

    expect(screen.getByText("All guides")).toBeTruthy();
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull();
  });

  it("sends an unknown guide back to the list", () => {
    renderGuide("does-not-exist");

    expect(screen.getByText("All guides")).toBeTruthy();
  });
});
