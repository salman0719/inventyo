"use client";

import { useActionState, useState } from "react";
import {
  addCategory,
  type CategoryFormState,
} from "@/app/(app)/products/actions";
import { Button } from "@/components/ui/button";
import { Input, labelClass } from "@/components/ui/field";
import {
  LIST_REVISION_FIELD,
  belongsToList,
  withRevision,
} from "@/components/use-list-revision";

export function CategoryForm({ revision }: { revision: number }) {
  const [state, formAction, pending] = useActionState<
    CategoryFormState & { revision?: number },
    FormData
  >(
    async (previous, formData) =>
      withRevision(await addCategory(previous, formData), formData),
    {},
  );
  // Held in state because React resets an uncontrolled form after every action: a
  // refused name — a category that already exists — would otherwise vanish. The draft
  // records which result it was typed under, so the box reads empty again as soon as
  // the name is added: a second click cannot repeat it, with no setState in an effect.
  const [draft, setDraft] = useState<{ text: string; result: unknown }>({
    text: "",
    result: null,
  });
  const name = state.ok && draft.result !== state ? "" : draft.text;

  // The notice belongs to the list the add produced, so it shows until the list
  // changes again. The result carries the revision the form was submitted on:
  // a refusal is about that list, while a successful add is about the next one
  // (the list with the new category in it). Accepting both revisions means the
  // notice shows whichever order the result and the new list arrive in.
  const submittedAt = state.revision ?? -1;
  const current = state.ok
    ? revision <= submittedAt + 1
    : belongsToList(state, revision);

  return (
    <form action={formAction} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name={LIST_REVISION_FIELD} value={revision} />
      <label className="flex flex-col gap-1">
        <span className={labelClass}>New category</span>
        <Input
          name="name"
          required
          maxLength={60}
          placeholder="e.g. Packaging"
          value={name}
          onChange={(event) =>
            setDraft({ text: event.target.value, result: state })
          }
          className="max-w-[190px]"
        />
      </label>
      <Button
        type="submit"
        variant="primary"
        pending={pending}
        pendingLabel="Adding…"
        className="mt-[18px]"
      >
        Add
      </Button>

      {state.error && current ? (
        <p role="alert" className="w-full text-[12px] text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && current ? (
        <p role="status" className="w-full text-[12px] text-success">
          Category added.
        </p>
      ) : null}
    </form>
  );
}
