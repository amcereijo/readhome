"use client";

import { BookCover } from "@/app/components/book-cover";
import {
  Card,
  EmptyState,
  PageSubtitle,
  PageTitle,
  SectionTitle,
} from "@/app/components/ui";
import { ExternalCommentForm } from "./external-comment-form";
import type { ClubComment, CommentAuthor, PublicClubDetail } from "@/lib/book-clubs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locales";

type Props = {
  detail: PublicClubDetail;
  token: string;
  dictionary: Dictionary;
  locale: Locale;
};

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

export function PublicClubView({ detail, token, dictionary, locale }: Props) {
  const t = dictionary.bookClubs;
  const activeBook = detail.inProgressBook ?? detail.completedBooks[0] ?? null;
  const allowExternalComments =
    detail.club.publicViewEnabled && detail.club.externalCommentEnabled && activeBook?.status === "in_progress";

  return (
    <div className="space-y-10">
      <div>
        <PageTitle>{detail.club.name}</PageTitle>
        {detail.club.description ? <PageSubtitle>{detail.club.description}</PageSubtitle> : null}
      </div>

      <section className="space-y-4">
        <SectionTitle>{t.books}</SectionTitle>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-700">{t.proposedBooks}</h3>
            {detail.proposedBooks.length === 0 ? (
              <EmptyState>{t.noProposedBooks}</EmptyState>
            ) : (
              <ul className="space-y-3">
                {detail.proposedBooks.map((book) => (
                  <li key={book.id}>
                    <PublicBookCard book={book} dictionary={dictionary} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-700">{t.inProgressBook}</h3>
            {detail.inProgressBook ? (
              <PublicBookCard book={detail.inProgressBook} dictionary={dictionary} />
            ) : (
              <EmptyState>{t.noInProgressBook}</EmptyState>
            )}
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-700">{t.completedBooks}</h3>
            {detail.completedBooks.length === 0 ? (
              <EmptyState>{t.noCompletedBooks}</EmptyState>
            ) : (
              <ul className="space-y-3">
                {detail.completedBooks.map((book) => (
                  <li key={book.id}>
                    <PublicBookCard book={book} dictionary={dictionary} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {activeBook ? (
        <section className="space-y-4">
          <SectionTitle>{t.discussion}</SectionTitle>
          {allowExternalComments ? (
            <ExternalCommentForm token={token} bookId={activeBook.id} dictionary={dictionary} />
          ) : null}
          <DiscussionList
            comments={detail.comments.filter((c) => c.bookId === activeBook.id)}
            dictionary={dictionary}
            locale={locale}
          />
        </section>
      ) : null}
    </div>
  );
}

function PublicBookCard({
  book,
  dictionary,
}: {
  book: PublicClubDetail["proposedBooks"][number];
  dictionary: Dictionary;
}) {
  return (
    <Card className="space-y-2">
      <div className="flex items-start gap-3">
        <BookCover
          url={book.coverUrl}
          bookTitle={book.title}
          dictionary={dictionary}
          width={48}
          height={64}
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-zinc-900">{book.title}</p>
          {book.author ? <p className="text-sm text-zinc-600">{book.author}</p> : null}
        </div>
      </div>
    </Card>
  );
}

function DiscussionList({
  comments,
  dictionary,
  locale,
}: {
  comments: ClubComment[];
  dictionary: Dictionary;
  locale: Locale;
}) {
  const t = dictionary.bookClubs;
  const groups = groupComments(comments);

  if (groups.length === 0) {
    return <EmptyState>No comments yet.</EmptyState>;
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.label ?? "global"} className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-700">{group.label ?? t.discussion}</h3>
          <ul className="space-y-3">
            {group.comments.map((comment) => (
              <li key={comment.id}>
                <Card className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-zinc-900">{commentAuthorName(comment.author)}</span>
                    {comment.author.kind === "external" ? (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                        {t.externalFlag}
                      </span>
                    ) : null}
                    <span className="text-xs text-zinc-500">{formatCommentDate(comment.createdAt, locale)}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-zinc-800">{comment.body}</p>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
