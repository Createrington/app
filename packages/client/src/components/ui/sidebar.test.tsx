import { act, screen } from "@testing-library/react";
import { Link } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { renderWith } from "@/test/render";

function Probe() {
  const { state, openMobile, setOpenMobile } = useSidebar();
  return (
    <>
      <p>Sidebar {state}</p>
      <p>Drawer {openMobile ? "open" : "closed"}</p>
      <button type="button" onClick={() => setOpenMobile(true)}>
        Open drawer
      </button>
      <Link to="/rules">Rules</Link>
    </>
  );
}

function renderSidebar() {
  return renderWith(
    <SidebarProvider>
      <SidebarTrigger />
      <Probe />
    </SidebarProvider>,
  );
}

function onMobile() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = "sidebar_state=; path=/; max-age=0";
});

describe("SidebarProvider", () => {
  it("collapses and expands from the trigger and remembers it in a cookie", async () => {
    const { user } = renderSidebar();
    expect(screen.getByText("Sidebar expanded")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
    expect(screen.getByText("Sidebar collapsed")).toBeTruthy();
    expect(document.cookie).toContain("sidebar_state=false");

    await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
    expect(screen.getByText("Sidebar expanded")).toBeTruthy();
    expect(document.cookie).toContain("sidebar_state=true");
  });

  it("toggles with Ctrl+B", async () => {
    const { user } = renderSidebar();

    await user.keyboard("{Control>}b{/Control}");

    expect(screen.getByText("Sidebar collapsed")).toBeTruthy();
  });

  it("ignores B without a modifier", async () => {
    const { user } = renderSidebar();

    await user.keyboard("b");

    expect(screen.getByText("Sidebar expanded")).toBeTruthy();
  });

  it("opens the drawer instead of collapsing on a phone", async () => {
    onMobile();
    const { user } = renderSidebar();

    await user.click(screen.getByRole("button", { name: "Toggle Sidebar" }));

    expect(screen.getByText("Drawer open")).toBeTruthy();
    expect(screen.getByText("Sidebar expanded")).toBeTruthy();
  });

  it("closes the drawer after navigating on a phone", async () => {
    onMobile();
    const { user } = renderSidebar();
    await act(() =>
      user.click(screen.getByRole("button", { name: "Open drawer" })),
    );
    expect(screen.getByText("Drawer open")).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Rules" }));

    expect(screen.getByText("Drawer closed")).toBeTruthy();
  });
});
