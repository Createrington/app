import { lazy, type ReactNode } from "react";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppLayout, PageLayout } from "@/components/app-layout";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AuthContext } from "@/contexts/auth";
import { deferred } from "@/test/backend";
import type { Backend } from "@/test/backend";
import { renderWith } from "@/test/render";

const GALLERY_OFF = { "public.gallery.isEnabled": { enabled: false } };

function SigningIn({ children }: { children: ReactNode }) {
  return (
    <AuthContext.Provider
      value={{
        user: null,
        loading: true,
        login: vi.fn(),
        logout: vi.fn(),
        logoutAll: vi.fn(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

async function galleryAsked(backend: Backend) {
  await waitFor(() =>
    expect(backend.routes()).toContain("public.gallery.isEnabled"),
  );
}

function Crash(): ReactNode {
  throw new Error("The leaderboard broke");
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AppLayout", () => {
  it("holds the whole app while the player is being signed in", () => {
    renderWith(
      <SigningIn>
        <SidebarProvider>
          <AppLayout>
            <p>Home page</p>
          </AppLayout>
        </SidebarProvider>
      </SigningIn>,
    );

    expect(screen.getByRole("status", { name: "Logging in..." })).toBeTruthy();
    expect(screen.queryByText("Home page")).toBeNull();
  });

  it("shows the page with the sidebar and the footer", async () => {
    const { backend } = renderWith(
      <SidebarProvider>
        <AppLayout>
          <p>Home page</p>
        </AppLayout>
      </SidebarProvider>,
      { answers: GALLERY_OFF },
    );

    expect(screen.getByText("Home page")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Login with Discord/ }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Quick Links" })).toBeTruthy();
    await galleryAsked(backend);
  });

  it("renders the nested route without children", async () => {
    const { backend } = renderWith(
      <SidebarProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/rules" element={<p>Rules page</p>} />
          </Route>
        </Routes>
      </SidebarProvider>,
      { path: "/rules", answers: GALLERY_OFF },
    );

    expect(screen.getByText("Rules page")).toBeTruthy();
    await galleryAsked(backend);
  });
});

describe("PageLayout", () => {
  it("keeps a crash inside the page", () => {
    renderWith(
      <>
        <p>Sidebar</p>
        <PageLayout>
          <Crash />
        </PageLayout>
      </>,
    );

    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeTruthy();
    expect(screen.getByText("Sidebar")).toBeTruthy();
  });

  it("shows a loading state while a lazy page loads", async () => {
    const page = deferred<{ default: () => ReactNode }>();
    const LazyPage = lazy(() => page.promise);
    renderWith(
      <PageLayout>
        <LazyPage />
      </PageLayout>,
    );

    expect(
      await screen.findByRole("status", { name: "Loading..." }),
    ).toBeTruthy();
    page.resolve({ default: () => <p>Guides page</p> });
    expect(await screen.findByText("Guides page")).toBeTruthy();
  });

  it("adds the footer when asked to", async () => {
    const { backend } = renderWith(
      <PageLayout footer>
        <p>Guides page</p>
      </PageLayout>,
      { answers: GALLERY_OFF },
    );

    expect(screen.getByRole("heading", { name: "Quick Links" })).toBeTruthy();
    await galleryAsked(backend);
  });
});
