"use client";

import { useActionState } from "react";
import { addExternalCommentAction } from "@/app/actions/book-clubs";
import { Button, Card, ErrorMessage, Input, SuccessMessage, TextArea } from "@/app/components/ui";
import type { ClubErrorCode } from "@/lib/book-clubs";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type Props = {
  token: string;
  bookId: string;
  dictionary: Dictionary;
};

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

export function ExternalCommentForm({ token, bookId, dictionary }: Props) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(addExternalCommentAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
  });

  return (
    <Card>
      <form action={action} className="space-y-3">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="bookId" value={bookId} />
        <div>
          <label htmlFor="nickname" className="mb-1.5 block text-sm font-medium text-zinc-700">
            Nickname
          </label>
          <Input
            id="nickname"
            name="nickname"
            placeholder="Your name"
            required
            disabled={pending}
          />
        </div>
        <div>
          <label htmlFor="ext-chapter-label" className="mb-1.5 block text-sm font-medium text-zinc-700">
            {t.chapterLabel}
          </label>
          <Input
            id="ext-chapter-label"
            name="chapterLabel"
            placeholder={t.chapterLabelPlaceholder}
            disabled={pending}
          />
        </div>
        <div>
          <label htmlFor="ext-comment-body" className="mb-1.5 block text-sm font-medium text-zinc-700">
            {t.comment}
          </label>
          <TextArea
            id="ext-comment-body"
            name="body"
            placeholder={t.commentPlaceholder}
            rows={3}
            required
            disabled={pending}
          />
        </div>
        <Button type="submit" loading={pending} loadingText={t.posting}>{t.postComment}</Button>
        <ErrorMessage>{state?.error ? resolve(dictionary, state.error) : null}</ErrorMessage>
        <SuccessMessage>{state?.ok ? resolve(dictionary, state.ok) : null}</SuccessMessage>
      </form>
    </Card>
  );
}
