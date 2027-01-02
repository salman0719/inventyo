// @vitest-environment jsdom
import { createElement, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A refused supplier link must keep what was chosen. React resets an uncontrolled
 * form after every action, so the supplier, its code and the lead time all went back
 * to empty; they are held in state now. A saved link redirects, so there is no
 * success case to clear here.
 */

const mocks = vi.hoisted(() => ({
  addSupplierLink: vi.fn(),
  makeDefaultSupplier: vi.fn(),
  removeSupplierLink: vi.fn(),
}));

vi.mock("@/app/(app)/products/actions", () => ({
  addSupplierLink: mocks.addSupplierLink,
  makeDefaultSupplier: mocks.makeDefaultSupplier,
  removeSupplierLink: mocks.removeSupplierLink,
}));

const { ProductSuppliers } =
  await import("@/components/products/product-suppliers");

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

function choose(selector: string, value: string) {
  const element = container.querySelector<HTMLSelectElement>(selector);
  if (!element) throw new Error(`No select ${selector}`);
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(element, value);
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function typeInto(selector: string, value: string) {
  const element = container.querySelector<HTMLInputElement>(selector);
  if (!element) throw new Error(`No field ${selector}`);
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function readValue(selector: string): string {
  const element = container.querySelector<HTMLInputElement | HTMLSelectElement>(
    selector,
  );
  if (!element) throw new Error(`No field ${selector}`);
  return element.value;
}

async function submit() {
  const form = container.querySelector("form");
  if (!form) throw new Error("No form rendered");
  await act(async () => {
    form.requestSubmit();
  });
}

describe("product supplier links after a refused add", () => {
  it("keeps the supplier, its code and the lead time", async () => {
    mocks.addSupplierLink.mockResolvedValue({
      error:
        "That supplier code is already used by another product from this supplier.",
    });

    await act(async () => {
      root.render(
        createElement(ProductSuppliers, {
          productId: "product-1",
          links: [],
          suppliers: [{ id: "supplier-1", name: "Fresh Co" }],
          canEdit: true,
        }),
      );
    });

    choose('[name="supplierId"]', "supplier-1");
    typeInto('[name="supplierSku"]', "FR-118");
    typeInto('[name="leadTimeDays"]', "3");

    await submit();
    await vi.waitFor(() => {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "already used",
      );
    });

    expect(readValue('[name="supplierId"]')).toBe("supplier-1");
    expect(readValue('[name="supplierSku"]')).toBe("FR-118");
    expect(readValue('[name="leadTimeDays"]')).toBe("3");
  });
});

describe("product supplier refusals after the links change", () => {
  const suppliers = [
    { id: "supplier-1", name: "Fresh Co" },
    { id: "supplier-2", name: "Metro Co" },
  ];
  const link = (id: string, name: string, isDefault: boolean) => ({
    id,
    supplierId: id === "link-1" ? "supplier-1" : "supplier-2",
    supplierName: name,
    supplierSku: "FR-118",
    isDefault,
    leadTimeDays: null,
    effectiveLeadTimeDays: 3,
  });

  async function renderWith(links: ReturnType<typeof link>[]) {
    await act(async () => {
      root.render(
        createElement(ProductSuppliers, {
          productId: "product-1",
          links,
          suppliers,
          canEdit: true,
        }),
      );
    });
  }

  it("clears a refused default when the links change", async () => {
    mocks.makeDefaultSupplier.mockResolvedValue({
      error: "That link is no longer on this product.",
    });

    await renderWith([
      link("link-1", "Fresh Co", false),
      link("link-2", "Metro Co", true),
    ]);
    const button = container.querySelector<HTMLButtonElement>(
      'form button[type="submit"]',
    );
    const form = button?.closest("form");
    if (!form) throw new Error("No make-default form");
    await act(async () => {
      form.requestSubmit();
    });
    await vi.waitFor(() => {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "no longer on this product",
      );
    });

    await renderWith([
      link("link-1", "Fresh Co", true),
      link("link-2", "Metro Co", false),
    ]);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("clears a refused add when the links change", async () => {
    mocks.addSupplierLink.mockResolvedValue({
      error: "That supplier is already linked to this product.",
    });

    await renderWith([link("link-2", "Metro Co", true)]);
    const addForm = container
      .querySelector('select[name="supplierId"]')
      ?.closest("form");
    if (!addForm) throw new Error("No add form");
    choose('select[name="supplierId"]', "supplier-1");
    await act(async () => {
      addForm.requestSubmit();
    });
    await vi.waitFor(() => {
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "already linked",
      );
    });

    await renderWith([
      link("link-2", "Metro Co", false),
      link("link-3", "Metro Co", true),
    ]);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
