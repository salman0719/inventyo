// @vitest-environment jsdom
import { createElement, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A refused removal belongs to the roster it was given against. When the roster
 * changes (someone else is added or removed), the old message is no longer about
 * what is on screen and must not stay on the row.
 */

const mocks = vi.hoisted(() => ({
  saveMemberRole: vi.fn(),
  removeTeamMember: vi.fn(),
  createTeamInvite: vi.fn(),
  revokeTeamInvite: vi.fn(),
}));

vi.mock("@/app/(app)/settings/actions", () => ({
  saveMemberRole: mocks.saveMemberRole,
  removeTeamMember: mocks.removeTeamMember,
  createTeamInvite: mocks.createTeamInvite,
  revokeTeamInvite: mocks.revokeTeamInvite,
}));

const { TeamCard } = await import("@/components/settings/team-card");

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
  vi.restoreAllMocks();
});

const owner = {
  userId: "user-1",
  email: "owner@example.com",
  name: "Owner",
  role: "owner" as const,
  isSelf: true,
  addedAt: "2026-12-01T00:00:00.000Z",
};
const staff = {
  userId: "user-2",
  email: "rae@example.com",
  name: "Rae",
  role: "staff" as const,
  isSelf: false,
  addedAt: "2026-12-01T00:00:00.000Z",
};
const second = {
  userId: "user-3",
  email: "sam@example.com",
  name: "Sam",
  role: "staff" as const,
  isSelf: false,
  addedAt: "2026-12-01T00:00:00.000Z",
};

async function renderWith(members: (typeof owner | typeof staff)[]) {
  await act(async () => {
    root.render(
      createElement(TeamCard, { members, canManage: true, invites: [] }),
    );
  });
}

describe("team card removal refusal", () => {
  it("clears the refusal when the roster changes", async () => {
    mocks.removeTeamMember.mockResolvedValue({
      error: "A business needs at least one owner.",
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);

    await renderWith([owner, staff]);
    const row = Array.from(container.querySelectorAll("li")).find((item) =>
      item.textContent?.includes("rae@example.com"),
    );
    const removeButton = Array.from(row?.querySelectorAll("button") ?? []).find(
      (button) => button.textContent?.trim() === "Remove",
    );
    const form = removeButton?.closest("form");
    if (!form) throw new Error("No remove form");
    await act(async () => {
      form.requestSubmit();
    });
    await vi.waitFor(() => {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "at least one owner",
      );
    });

    await renderWith([owner, staff, second]);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
