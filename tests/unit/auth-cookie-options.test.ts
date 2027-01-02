import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Sign-in and email confirmation write the Supabase session cookie through the
 * server client, not the proxy. The flags have to be the same on both paths, or
 * a sign-in would leave a script-readable cookie until the first refresh.
 */

const mocks = vi.hoisted(() => ({
  clientOptions: undefined as
    { cookieOptions?: Record<string, unknown> } | undefined,
  cookieSet: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: { cookieOptions?: Record<string, unknown> },
  ) => {
    mocks.clientOptions = options;
    return { auth: {} };
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: mocks.cookieSet }),
}));

vi.mock("@/lib/supabase/env", () => ({
  supabaseUrl: () => "http://127.0.0.1:54321",
  supabasePublishableKey: () => "publishable-key",
}));

const { createSupabaseServerClient } = await import("@/lib/supabase/server");

beforeEach(() => {
  mocks.clientOptions = undefined;
  mocks.cookieSet.mockReset();
});

describe("the Supabase server client cookie flags", () => {
  it("writes session cookies HttpOnly, SameSite=Lax and Secure in production", async () => {
    await createSupabaseServerClient();

    expect(mocks.clientOptions?.cookieOptions).toEqual({
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    expect(mocks.clientOptions?.cookieOptions?.httpOnly).toBe(true);
  });
});
