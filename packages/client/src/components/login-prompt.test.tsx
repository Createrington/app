import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { LoginPrompt } from "@/components/login-prompt";
import { renderWith } from "@/test/render";

function renderPrompt() {
  return renderWith(
    <Routes>
      <Route path="/" element={<p>Home page</p>} />
      <Route path="/settings" element={<LoginPrompt />} />
    </Routes>,
    { path: "/settings" },
  );
}

describe("LoginPrompt", () => {
  it("tells the visitor to log in", () => {
    renderPrompt();

    expect(
      screen.getByRole("heading", { name: "Login required" }),
    ).toBeTruthy();
    expect(screen.getByText("401")).toBeTruthy();
  });

  it("starts the Discord login", async () => {
    const { user, auth } = renderPrompt();

    await user.click(screen.getByRole("button", { name: /Log in/ }));

    expect(auth.login).toHaveBeenCalledOnce();
  });

  it("takes the visitor home", async () => {
    const { user } = renderPrompt();

    await user.click(screen.getByRole("button", { name: /^Home/ }));

    expect(screen.getByText("Home page")).toBeTruthy();
  });
});
