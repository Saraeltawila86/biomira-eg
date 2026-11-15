import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: {
    getSession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
  } },
}));
vi.mock("@/api/client", () => ({ api: { auth: {} }, OAUTH_RETURN_KEY: "oauth-return" }));

import { AuthProvider, useAuth } from "@/lib/AuthContext";

function Consumer() {
  const { authChecked, isAuthenticated } = useAuth();
  return <output>{authChecked ? (isAuthenticated ? "signed-in" : "signed-out") : "checking"}</output>;
}

afterEach(cleanup);

describe("Authentication context", () => {
  it("provides authentication state to nested app consumers", async () => {
    render(<AuthProvider><Consumer /></AuthProvider>);
    expect(await screen.findByText("signed-out")).toBeInTheDocument();
  });

  it("still rejects consumers outside the provider", () => {
    expect(() => render(<Consumer />)).toThrow("useAuth must be used within an AuthProvider");
  });
});