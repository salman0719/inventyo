"use client";

import { useState } from "react";

/**
 * A count of how many times a list has changed while its screen stayed open.
 *
 * A row's action result — a refusal like "That category is still used by
 * products" — belongs to the list it was given against. When the list changes
 * (another row is added, removed or renamed), the message no longer describes
 * what is on screen, so rows hide it. The count only goes up, so a change back
 * to an earlier list does not bring a cleared message back.
 *
 * `signature` is a string that changes whenever the list's visible content
 * changes. Callers pass the count to their forms as a hidden `listRevision`
 * field and wrap the server action with `withRevision`, so the result records
 * the list it came from. `belongsToList` is the display check.
 */
export function useListRevision(signature: string): number {
  const [seen, setSeen] = useState({ signature, count: 0 });
  if (seen.signature !== signature) {
    setSeen({ signature, count: seen.count + 1 });
  }
  return seen.count;
}

/** The field a form sends so its result carries the list it was submitted on. */
export const LIST_REVISION_FIELD = "listRevision";

/** Attach the form's list revision to the action's result. */
export function withRevision<T extends object>(
  result: T,
  formData: FormData,
): T & { revision: number } {
  return { ...result, revision: Number(formData.get(LIST_REVISION_FIELD)) };
}

/** True when a result was produced against the list now on screen. */
export function belongsToList(
  state: { revision?: number } | null | undefined,
  revision: number,
): boolean {
  return state?.revision === revision;
}
