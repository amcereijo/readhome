"use client";

import { useActionState } from "react";
import { createClubAction } from "@/app/actions/book-clubs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ClubErrorCode } from "@/lib/book-clubs";
import { Button, Card, ErrorMessage, Input, SuccessMessage, TextArea } from "@/app/components/ui";

export function CreateClubForm({ dictionary }: { dictionary: Dictionary }) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(createClubAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
    clubId: undefined as string | undefined,
  });

  return (
    <Card>
      <form action={action} className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-900">{t.createTitle}</h2>
        <div>
          <label htmlFor="club-name" className="mb-1.5 block text-sm font-medium text-zinc-700">
            {t.name}
          </label>
          <Input
            id="club-name"
            name="name"
            placeholder={t.namePlaceholder}
            required
            disabled={pending}
          />
        </div>
        <div>
          <label htmlFor="club-description" className="mb-1.5 block text-sm font-medium text-zinc-700">
            {t.description}
          </label>
          <TextArea
            id="club-description"
            name="description"
            rows={3}
            disabled={pending}
          />
        </div>
        <Button type="submit" loading={pending} loadingText={t.creating}>
          {t.create}
        </Button>
        <ErrorMessage>{state?.error ? resolve(dictionary, state.error) : null}</ErrorMessage>
        <SuccessMessage>{state?.ok ? resolve(dictionary, state.ok) : null}</SuccessMessage>
      </form>
    </Card>
  );
}

function resolve(dictionary: Dictionary, key: string): string {
  const parts = key.split(".");
  let current: unknown = dictionary;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}
