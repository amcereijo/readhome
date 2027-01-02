"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BookCover } from "@/app/components/book-cover";
import {
  addCommentAction,
  completeBookAction,
  deleteOwnCommentAction,
  editCommentAction,
  ownerDeleteCommentAction,
  withdrawProposalAction,
} from "@/app/actions/book-clubs";
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Input,
  PageTitle,
  SectionTitle,
  StyledLink,
  TextArea,
  cn,
} from "@/app/components/ui";
import type {
  ClubBook,
  ClubBookDetail,
  ClubComment,
  ClubErrorCode,
  CommentAuthor,
} from "@/lib/book-clubs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locales";

type Props = {
  clubId: string;
  detail: ClubBookDetail;
  currentUserId: string;
  dictionary: Dictionary;
  locale: Locale;
};

function resolveKey(dictionary: Dictionary, key: string): string {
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

function interpolate(template: string, values: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.replace(`{${key}}`, value);
  }
  return result;
}

function isOwnComment(comment: ClubComment, userId: string) {
  return comment.author.kind === "member" && comment.author.userId === userId;
}

function commentAuthorName(author: CommentAuthor) {
  return author.kind === "member" ? `@${author.username ?? "unknown"}` : author.nickname;
}

function formatCommentDate(value: string, locale: Locale) {
  try {
    return new Date(value).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  } catch {
    return value;
  }
}

type CommentGroup = { label: string | null; comments: ClubComment[] };

function groupComments(comments: ClubComment[]): CommentGroup[] {
  const map = new Map<string | null, ClubComment[]>();
  for (const comment of comments) {
    const label = comment.chapterLabel ? comment.chapterLabel.trim() : null;
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(comment);
  }
  return Array.from(map.entries()).map(([label, comments]) => ({ label, comments }));
}

function formatDateShort(value: string, locale: Locale): string | null {
  try {
    return new Date(value).toLocaleDateString(locale, { dateStyle: "medium" });
  } catch {
    return null;
  }
}

// --- Book details section (mirror of the shelf metadata rendering) ---

// Noisy internals or duplicates of the values we render elsewhere.
const HIDDEN_METADATA_KEYS = new Set(["googleBooksId", "coverUrl", "isbn10", "isbn13"]);

function formatMetadataValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isCompactMetadataValue(value: string): boolean {
  return value.length <= 48 && !value.includes("\n");
}

function MetadataValue({ value }: { value: string }) {
  if (isHttpUrl(value)) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-teal-700 underline-offset-2 hover:text-teal-800 hover:underline"
      >
        {value}
      </a>
    );
  }
  return <span className="whitespace-pre-wrap break-words">{value}</span>;
}

function parseCategoriesValue(rawValue: unknown): string[] {
  if (Array.isArray(rawValue)) {
    return rawValue.filter((item): item is string => typeof item === "string" && item.trim() !== "");
  }
  if (typeof rawValue !== "string" || rawValue.trim() === "") return [];
  const trimmed = rawValue.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string" && item.trim() !== "");
    }
  } catch {
    // Not valid JSON — fall back to comma split.
  }
  return trimmed
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

function BookDetailsSection({
  book,
  dictionary,
  locale,
}: {
  book: ClubBook;
  dictionary: Dictionary;
  locale: Locale;
}) {
  const t = dictionary.bookClubs;

  const metadataLabels: Record<string, string> = {
    isbn: t.metadataIsbn,
    publisher: t.metadataPublisher,
    pageCount: t.metadataPageCount,
    publishedDate: t.metadataPublishedDate,
    averageRating: t.metadataAverageRating,
  };

  const visibleEntries = Object.entries(book.metadata).filter(
    ([key]) => !HIDDEN_METADATA_KEYS.has(key),
  );
  const descriptionEntry = visibleEntries.find(([key]) => key === "description");
  const categoriesEntry = visibleEntries.find(([key]) => key === "categories");
  const otherEntries = visibleEntries.filter(
    ([key]) => key !== "description" && key !== "categories",
  );

  const proposedOn = formatDateShort(book.createdAt, locale);
  const updatedOn = book.updatedAt !== book.createdAt ? formatDateShort(book.updatedAt, locale) : null;

  const hasClubRows = Boolean(proposedOn) || Boolean(updatedOn);
  const hasSnapshot = visibleEntries.length > 0;
  if (!hasClubRows && !hasSnapshot) return null;

  return (
    <section className="space-y-3">
      <SectionTitle>{t.bookDetails}</SectionTitle>
      <Card className="space-y-4">
        {hasClubRows ? (
          <dl className="space-y-2.5">
            {proposedOn ? (
              <div className="flex gap-2">
                <dt className="shrink-0 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-teal-800">
                  {t.proposedOnLabel}
                </dt>
                <dd className="text-sm text-zinc-900">{proposedOn}</dd>
              </div>
            ) : null}
            {updatedOn ? (
              <div className="flex gap-2">
                <dt className="shrink-0 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-teal-800">
                  {t.lastUpdatedLabel}
                </dt>
                <dd className="text-sm text-zinc-900">{updatedOn}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {hasSnapshot ? (
          <div className="space-y-3">
            {descriptionEntry ? (
              <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
                <p className="mb-1 text-xs font-semibold text-zinc-500">
                  {t.metadataDescription}
                </p>
                <p className="whitespace-pre-wrap break-words text-sm text-zinc-900">
                  {formatMetadataValue(descriptionEntry[1])}
                </p>
              </div>
            ) : null}

            {categoriesEntry
              ? (() => {
                  const categories = parseCategoriesValue(categoriesEntry[1]);
                  if (categories.length === 0) return null;
                  return (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-zinc-500">
                        {t.metadataCategories}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {categories.map((category) => (
                          <span
                            key={category}
                            className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800"
                          >
                            {category}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()
              : null}

            {otherEntries.length > 0 ? (
              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
                {otherEntries.map(([key, rawValue], index) => {
                  const value = formatMetadataValue(rawValue);
                  if (!value) return null;
                  const compact = isCompactMetadataValue(value);
                  return (
                    <div
                      key={key}
                      className={cn(
                        "px-3 py-2.5",
                        index > 0 && "border-t border-zinc-100",
                        compact && "flex items-baseline gap-3",
                      )}
                    >
                      <p
                        className={cn(
                          "text-xs font-semibold text-zinc-500",
                          compact ? "shrink-0" : "mb-1",
                        )}
                      >
                        {metadataLabels[key] ?? key}
                      </p>
                      <p className={cn("text-sm text-zinc-900", compact && "min-w-0 flex-1")}>
                        <MetadataValue value={value} />
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
      </Card>
    </section>
  );
}

export function BookDetailView({ clubId, detail, currentUserId, dictionary, locale }: Props) {
  const t = dictionary.bookClubs;
  const { book, comments, isOwner } = detail;
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const router = useRouter();
  const [pending, start] = useTransition();

  const canWithdraw = isOwner || book.proposedById === currentUserId;
  const readOnly = book.status !== "in_progress";

  const statusChip =
    book.status === "in_progress" ? (
      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
        {t.statusBadgeInProgress}
      </span>
    ) : book.status === "proposed" ? (
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        {t.statusBadgeProposed}
      </span>
    ) : (
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        {t.completedBadge}
      </span>
    );

  const onWithdraw = (formData: FormData) => {
    if (!window.confirm(t.withdrawBookConfirm)) return;
    start(async () => {
      await withdrawProposalAction(formData);
      router.push(`/clubs/${clubId}`);
    });
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div className="mb-4">
        <StyledLink href={`/clubs/${clubId}`}>
          <span className="inline-flex items-center gap-1">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {t.backToClub}
          </span>
        </StyledLink>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <BookCover
            url={book.coverUrl}
            bookTitle={book.title}
            dictionary={dictionary}
            width={96}
            height={128}
          />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <PageTitle>{book.title}</PageTitle>
              {statusChip}
            </div>
            {book.author ? <p className="text-sm text-zinc-600">{book.author}</p> : null}
            <p className="text-xs text-zinc-500">
              {interpolate(t.proposedBy, { username: book.proposedByUsername ?? "unknown" })}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {isOwner && book.status === "in_progress" ? (
            <form action={completeBookAction}>
              <input type="hidden" name="clubId" value={clubId} />
              <input type="hidden" name="bookId" value={book.id} />
              <Button type="submit">{t.completeBook}</Button>
            </form>
          ) : null}
          {book.status === "proposed" && canWithdraw ? (
            <form action={onWithdraw}>
              <input type="hidden" name="clubId" value={clubId} />
              <input type="hidden" name="bookId" value={book.id} />
              <Button type="submit" variant="secondary" loading={pending} loadingText={t.saving}>
                {t.withdrawBook}
              </Button>
            </form>
          ) : null}
        </div>
      </header>

      <BookDetailsSection book={book} dictionary={dictionary} locale={locale} />

      <section className="space-y-3">
        <SectionTitle>{t.discussion}</SectionTitle>
        {book.status === "completed" ? (
          <EmptyState>{t.discussionReadOnly}</EmptyState>
        ) : book.status === "proposed" ? (
          <EmptyState>{t.waitingDiscussion}</EmptyState>
        ) : (
          <AddCommentForm clubId={clubId} bookId={book.id} dictionary={dictionary} />
        )}
        <DiscussionList
          comments={comments}
          currentUserId={currentUserId}
          isOwner={isOwner}
          dictionary={dictionary}
          locale={locale}
          editingCommentId={editingCommentId}
          onStartEdit={setEditingCommentId}
          onFinishEdit={() => setEditingCommentId(null)}
          clubId={clubId}
          readOnly={readOnly}
        />
      </section>
    </div>
  );
}

function AddCommentForm({
  clubId,
  bookId,
  dictionary,
}: {
  clubId: string;
  bookId: string;
  dictionary: Dictionary;
}) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(addCommentAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
  });

  return (
    <Card>
      <form action={action} className="space-y-3">
        <input type="hidden" name="clubId" value={clubId} />
        <input type="hidden" name="bookId" value={bookId} />
        <div>
          <label htmlFor="chapter-label" className="mb-1.5 block text-sm font-medium text-zinc-700">
            {t.chapterLabel}
          </label>
          <Input
            id="chapter-label"
            name="chapterLabel"
            placeholder={t.chapterLabelPlaceholder}
            disabled={pending}
          />
        </div>
        <div>
          <label htmlFor="comment-body" className="mb-1.5 block text-sm font-medium text-zinc-700">
            {t.comment}
          </label>
          <TextArea
            id="comment-body"
            name="body"
            placeholder={t.commentPlaceholder}
            rows={3}
            required
            disabled={pending}
          />
        </div>
        <Button type="submit" loading={pending} loadingText={t.posting}>{t.postComment}</Button>
        <ErrorMessage>{state?.error ? resolveKey(dictionary, state.error) : null}</ErrorMessage>
      </form>
    </Card>
  );
}

function DiscussionList({
  comments,
  currentUserId,
  isOwner,
  dictionary,
  locale,
  editingCommentId,
  onStartEdit,
  onFinishEdit,
  clubId,
  readOnly,
}: {
  comments: ClubComment[];
  currentUserId: string;
  isOwner: boolean;
  dictionary: Dictionary;
  locale: Locale;
  editingCommentId: string | null;
  onStartEdit: (id: string) => void;
  onFinishEdit: () => void;
  clubId: string;
  readOnly: boolean;
}) {
  const t = dictionary.bookClubs;
  const groups = groupComments(comments);

  if (groups.length === 0) {
    return <EmptyState>{t.noComments}</EmptyState>;
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.label ?? "global"} className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {group.label ?? t.discussion}
          </h4>
          <ul className="space-y-3">
            {group.comments.map((comment) => (
              <li key={comment.id}>
                <Card className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-zinc-900">{commentAuthorName(comment.author)}</span>
                      {comment.author.kind === "external" ? (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                          {t.externalFlag}
                        </span>
                      ) : null}
                      <span className="text-xs text-zinc-500">{formatCommentDate(comment.createdAt, locale)}</span>
                    </div>
                    {!readOnly && (isOwner || isOwnComment(comment, currentUserId)) ? (
                      <div className="flex gap-2">
                        {isOwnComment(comment, currentUserId) ? (
                          <Button
                            type="button"
                            variant="secondary"
                            className="text-xs"
                            onClick={() => onStartEdit(comment.id)}
                          >
                            {t.editComment}
                          </Button>
                        ) : null}
                        <form
                          action={isOwnComment(comment, currentUserId) ? deleteOwnCommentAction : ownerDeleteCommentAction}
                        >
                          <input type="hidden" name="commentId" value={comment.id} />
                          <input type="hidden" name="clubId" value={clubId} />
                          <Button type="submit" variant="danger" className="text-xs">{t.deleteComment}</Button>
                        </form>
                      </div>
                    ) : null}
                  </div>
                  {editingCommentId === comment.id ? (
                    <EditCommentForm
                      comment={comment}
                      clubId={clubId}
                      dictionary={dictionary}
                      onDone={onFinishEdit}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap text-sm text-zinc-800">{comment.body}</p>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function EditCommentForm({
  comment,
  clubId,
  dictionary,
  onDone,
}: {
  comment: ClubComment;
  clubId: string;
  dictionary: Dictionary;
  onDone: () => void;
}) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(editCommentAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
  });

  return (
    <form
      action={async (formData: FormData) => {
        await action(formData);
        if (!state?.error) onDone();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="commentId" value={comment.id} />
      <input type="hidden" name="clubId" value={clubId} />
      <TextArea
        name="body"
        defaultValue={comment.body}
        rows={3}
        required
        disabled={pending}
      />
      <div className="flex gap-2">
        <Button type="submit" loading={pending} loadingText={t.saving}>{t.saveComment}</Button>
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          {t.cancel}
        </Button>
      </div>
      <ErrorMessage>{state?.error ? resolveKey(dictionary, state.error) : null}</ErrorMessage>
    </form>
  );
}
