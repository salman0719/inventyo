// @vitest-environment jsdom
import { createElement, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A demo row's refusal belongs to the account list it was given against. When the
 * list changes (another demo is created, a link is replaced), the old message
 * must not stay on the row.
 */

const mocks = vi.hoisted(() => ({
  createDemoAccountAction: vi.fn(),
  createDemoTokenAction: vi.fn(),
  deleteDemoAccountAction: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/app/admin/demos/actions", () => ({
  createDemoAccountAction: mocks.createDemoAccountAction,
  createDemoTokenAction: mocks.createDemoTokenAction,
  deleteDemoAccountAction: mocks.deleteDemoAccountAction,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));

const { DemoAccountsPanel } = await import("@/components/admin/demo-accounts");

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
});

const account = (userId: string, businessName: string) => ({
  userId,
  email: `${userId}@demo.example`,
  businessId: `business-${userId}`,
  businessName,
  dataset: "cafe" as const,
  createdAt: "2026-12-01T00:00:00.000Z",
  linkCreatedAt: null,
  linkExpiresAt: null,
  linkActive: false,
  products: 6,
});

async function renderWith(accounts: ReturnType<typeof account>[]) {
  await act(async () => {
    root.render(createElement(DemoAccountsPanel, { accounts }));
  });
}

describe("demo accounts token refusal", () => {
  it("clears the refusal when the account list changes", async () => {
    mocks.createDemoTokenAction.mockResolvedValue({
      error: "That demo account no longer exists.",
    });

    await renderWith([account("user-1", "Demo One")]);
    const row = Array.from(container.querySelectorAll("li")).find((item) =>
      item.textContent?.includes("Demo One"),
    );
    const button = Array.from(row?.querySelectorAll("button") ?? []).find(
      (candidate) => candidate.textContent?.includes("Create new link"),
    );
    const form = button?.closest("form");
    if (!form) throw new Error("No token form");
    await act(async () => {
      form.requestSubmit();
    });
    await vi.waitFor(() => {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "no longer exists",
      );
    });

    await renderWith([
      account("user-1", "Demo One"),
      account("user-2", "Demo Two"),
    ]);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
