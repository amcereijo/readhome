"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Share2, UserPlus, Users, X } from "lucide-react";
import { BookSearch } from "@/app/components/book-search";
import { BookCover } from "@/app/components/book-cover";
import { Modal } from "@/app/components/modal";
import {
  cancelInviteAction,
  completeBookAction,
  deleteClubAction,
  inviteByUsernameAction,
  leaveClubAction,
  proposeBookAction,
  removeMemberAction,
  startBookAction,
  transferOwnershipAction,
  updateClubDetailsAction,
  withdrawProposalAction,
} from "@/app/actions/book-clubs";
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Input,
  PageSubtitle,
  PageTitle,
  SectionTitle,
  Select,
  SuccessMessage,
} from "@/app/components/ui";
import { ClubSharePanel } from "./club-share-panel";
import type { ClubBook, ClubDetail, ClubErrorCode, ClubMember } from "@/lib/book-clubs";
import type { NormalizedVolume } from "@/lib/google-books";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locales";

type Props = {
  detail: ClubDetail;
  currentUserId: string;
  dictionary: Dictionary;
  locale: Locale;
};

const VISIBLE_MEMBERS = 5;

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

function confirmSubmit(message: string) {
  return (event: React.FormEvent<HTMLFormElement>) => {
    if (!window.confirm(message)) event.preventDefault();
  };
}

export function ClubDetailView({ detail, currentUserId, dictionary, locale }: Props) {
  const t = dictionary.bookClubs;
  const [selectedVolume, setSelectedVolume] = useState<NormalizedVolume | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  const isOwner = detail.myRole === "owner";
  const acceptedMembers = detail.members.filter((m) => m.status === "accepted");
  const pendingMembers = detail.members.filter((m) => m.status === "pending");
  const { inProgressBook } = detail;

  return (
    <div className="space-y-10">
      {/* Header: club identity plus the owner's quick actions */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <PageTitle>{detail.club.name}</PageTitle>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
              {isOwner ? t.owner : t.member}
            </span>
          </div>
          {detail.club.description ? <PageSubtitle>{detail.club.description}</PageSubtitle> : null}
        </div>
        {isOwner ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(true)}>
              {t.editClub}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setShareOpen(true)}>
              <Share2 aria-hidden="true" className="h-4 w-4" />
              {t.shareAction}
            </Button>
          </div>
        ) : null}
      </header>

      {/* The book being read right now; its page holds the discussion */}
      {inProgressBook ? (
        <section className="space-y-4">
          <SectionTitle>{t.inProgressBook}</SectionTitle>
          <BookHero book={inProgressBook} clubId={detail.club.id} isOwner={isOwner} dictionary={dictionary} />
        </section>
      ) : null}

      {/* Book pipeline: proposals drive what gets read next */}
      <section className="grid gap-8 xl:grid-cols-2">
        <div className="space-y-4">
          <SectionTitle>{t.proposedBooks}</SectionTitle>
          {!inProgressBook ? <p className="text-sm text-zinc-500">{t.noBookCta}</p> : null}
          <Card>
            <h3 className="mb-2 text-sm font-semibold text-zinc-900">{t.proposeBook}</h3>
            <BookSearch locale={locale} dictionary={dictionary} onSelect={setSelectedVolume} />
            {selectedVolume ? (
              <ProposeBookForm
                clubId={detail.club.id}
                volume={selectedVolume}
                dictionary={dictionary}
                onPosted={() => setSelectedVolume(null)}
              />
            ) : null}
          </Card>
          {detail.proposedBooks.length === 0 ? (
            <EmptyState>{t.noProposedBooks}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {detail.proposedBooks.map((book) => (
                <li key={book.id}>
                  <BookCard
                    book={book}
                    dictionary={dictionary}
                    clubId={detail.club.id}
                    showStart={isOwner}
                    startDisabled={Boolean(inProgressBook)}
                    showWithdraw={isOwner || book.proposedById === currentUserId}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          <SectionTitle>{t.completedBooks}</SectionTitle>
          {detail.completedBooks.length === 0 ? (
            <EmptyState>{t.noCompletedBooks}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {detail.completedBooks.map((book) => (
                <li key={book.id}>
                  <BookCard book={book} dictionary={dictionary} clubId={detail.club.id} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Members: read with the club, grow the club */}
      <MembersSection
        clubId={detail.club.id}
        members={acceptedMembers}
        pendingMembers={pendingMembers}
        currentUserId={currentUserId}
        isOwner={isOwner}
        dictionary={dictionary}
        onAddMember={() => setAddMemberOpen(true)}
        onTransferOwnership={() => setTransferOpen(true)}
      />

      {/* Danger zone: destructive actions isolated at the bottom */}
      {isOwner ? (
        <Card className="border-red-200 bg-red-50/60">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-red-800">{t.dangerZoneHeading}</h3>
              <p className="mt-1 text-sm text-red-700">{t.deleteClubWarning}</p>
            </div>
            <form
              action={deleteClubAction}
              onSubmit={confirmSubmit(t.deleteClubConfirm)}
              className="shrink-0"
            >
              <input type="hidden" name="clubId" value={detail.club.id} />
              <Button type="submit" variant="danger">{t.deleteClub}</Button>
            </form>
          </div>
        </Card>
      ) : null}

      {/* Owner modals */}
      {isOwner ? (
        <>
          <Modal
            open={editOpen}
            onClose={() => setEditOpen(false)}
            title={t.detailsHeading}
            closeLabel={t.close}
          >
            <EditClubForm
              club={detail.club}
              dictionary={dictionary}
              onDone={() => setEditOpen(false)}
            />
          </Modal>
          <Modal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            title={t.share.title}
            description={t.share.description}
            closeLabel={t.close}
            maxWidth="max-w-lg"
          >
            <ClubSharePanel
              bare
              clubId={detail.club.id}
              enabled={detail.club.publicViewEnabled}
              externalEnabled={detail.club.externalCommentEnabled}
              token={detail.club.publicToken}
              dictionary={dictionary}
            />
          </Modal>
          <Modal
            open={addMemberOpen}
            onClose={() => setAddMemberOpen(false)}
            title={t.addMember}
            closeLabel={t.close}
          >
            <InviteMemberForm
              clubId={detail.club.id}
              dictionary={dictionary}
              onDone={() => setAddMemberOpen(false)}
            />
          </Modal>
          <Modal
            open={transferOpen}
            onClose={() => setTransferOpen(false)}
            title={t.transferOwnership}
            closeLabel={t.close}
          >
            <TransferOwnershipForm
              clubId={detail.club.id}
              members={acceptedMembers.filter((m) => m.userId !== currentUserId)}
              dictionary={dictionary}
              onDone={() => setTransferOpen(false)}
            />
          </Modal>
        </>
      ) : null}
    </div>
  );
}

function MembersSection({
  clubId,
  members,
  pendingMembers,
  currentUserId,
  isOwner,
  dictionary,
  onAddMember,
  onTransferOwnership,
}: {
  clubId: string;
  members: ClubMember[];
  pendingMembers: ClubMember[];
  currentUserId: string;
  isOwner: boolean;
  dictionary: Dictionary;
  onAddMember: () => void;
  onTransferOwnership: () => void;
}) {
  const t = dictionary.bookClubs;
  const [showAll, setShowAll] = useState(false);

  const rows = [...members, ...(isOwner ? pendingMembers : [])];
  const visibleMembers = showAll ? rows : rows.slice(0, VISIBLE_MEMBERS);
  const hasMore = rows.length > VISIBLE_MEMBERS;
  const hasTransferTargets = isOwner && members.some((m) => m.userId !== currentUserId);

  return (
    <section className="rounded-xl border border-teal-100 bg-teal-50/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-100 pb-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
          <Users aria-hidden="true" className="h-5 w-5 text-teal-700" />
          {t.members}
          <span className="text-sm font-normal text-zinc-500">{members.length}</span>
        </h2>
        {isOwner ? (
          <Button type="button" onClick={onAddMember}>
            <UserPlus aria-hidden="true" className="h-4 w-4" />
            {t.addMember}
          </Button>
        ) : null}
      </div>

      <ul className="divide-y divide-teal-100">
        {visibleMembers.map((member) => {
          const isPending = member.status === "pending";
          return (
            <li key={member.id} className="flex items-center justify-between gap-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className={isPending ? "truncate text-sm text-zinc-500" : "truncate text-sm font-medium text-zinc-900"}>
                  @{member.username ?? "unknown"}
                </span>
                {member.role === "owner" ? (
                  <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700">
                    {t.owner}
                  </span>
                ) : isPending ? (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    {t.pending}
                  </span>
                ) : null}
              </div>
              {isOwner && isPending ? (
                <form action={cancelInviteAction}>
                  <input type="hidden" name="clubId" value={clubId} />
                  <input type="hidden" name="targetUserId" value={member.userId} />
                  <button
                    type="submit"
                    aria-label={t.cancelInvite}
                    title={t.cancelInvite}
                    className="shrink-0 text-zinc-400 transition hover:text-red-600"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                </form>
              ) : isOwner && member.userId !== currentUserId && member.status === "accepted" ? (
                <form action={removeMemberAction}>
                  <input type="hidden" name="clubId" value={clubId} />
                  <input type="hidden" name="targetUserId" value={member.userId} />
                  <button
                    type="submit"
                    aria-label={t.removeMember}
                    title={t.removeMember}
                    className="shrink-0 text-zinc-400 transition hover:text-red-600"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 text-sm">
        {hasMore ? (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="font-medium text-teal-700 hover:underline"
          >
            {showAll ? t.viewLess : t.viewAll}
          </button>
        ) : null}
        {isOwner && hasTransferTargets ? (
          <button
            type="button"
            onClick={onTransferOwnership}
            className="text-zinc-500 hover:text-zinc-700 hover:underline"
          >
            {t.transferOwnership}
          </button>
        ) : null}
        {!isOwner ? (
          <form action={leaveClubAction} onSubmit={confirmSubmit(t.leaveClubConfirm)}>
            <button type="submit" className="text-zinc-500 hover:text-red-600 hover:underline">
              {t.leaveClub}
            </button>
          </form>
        ) : null}
      </div>
    </section>
  );
}

function EditClubForm({
  club,
  dictionary,
  onDone,
}: {
  club: ClubDetail["club"];
  dictionary: Dictionary;
  onDone: () => void;
}) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(updateClubDetailsAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
  });

  useEffect(() => {
    if (state?.ok) onDone();
  }, [state?.ok, onDone]);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="clubId" value={club.id} />
      <div>
        <label htmlFor="edit-club-name" className="mb-1.5 block text-sm font-medium text-zinc-700">
          {t.name}
        </label>
        <Input
          id="edit-club-name"
          name="name"
          defaultValue={club.name}
          required
          disabled={pending}
        />
      </div>
      <div>
        <label htmlFor="edit-club-description" className="mb-1.5 block text-sm font-medium text-zinc-700">
          {t.description}
        </label>
        <Input
          id="edit-club-description"
          name="description"
          defaultValue={club.description ?? ""}
          disabled={pending}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending} loadingText={t.saving}>{t.saveComment}</Button>
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          {t.cancel}
        </Button>
      </div>
      <ErrorMessage>{state?.error ? resolveKey(dictionary, state.error) : null}</ErrorMessage>
    </form>
  );
}

function InviteMemberForm({
  clubId,
  dictionary,
  onDone,
}: {
  clubId: string;
  dictionary: Dictionary;
  onDone: () => void;
}) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(inviteByUsernameAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
  });

  useEffect(() => {
    if (state?.ok) onDone();
  }, [state?.ok, onDone]);

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="clubId" value={clubId} />
      <div>
        <label htmlFor="invite-username" className="mb-1.5 block text-sm font-medium text-zinc-700">
          {t.username}
        </label>
        <Input
          id="invite-username"
          name="username"
          placeholder={t.usernamePlaceholder}
          required
          disabled={pending}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending} loadingText={t.inviting}>{t.invite}</Button>
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          {t.cancel}
        </Button>
      </div>
      <ErrorMessage>{state?.error ? resolveKey(dictionary, state.error) : null}</ErrorMessage>
    </form>
  );
}

function TransferOwnershipForm({
  clubId,
  members,
  dictionary,
  onDone,
}: {
  clubId: string;
  members: ClubMember[];
  dictionary: Dictionary;
  onDone: () => void;
}) {
  const t = dictionary.bookClubs;
  const [target, setTarget] = useState(members[0]?.userId ?? "");
  const [pending, start] = useTransition();

  const onSubmit = (formData: FormData) => {
    if (!window.confirm(t.transferConfirm)) return;
    start(async () => {
      await transferOwnershipAction(formData);
      onDone();
    });
  };

  return (
    <form action={onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="clubId" value={clubId} />
      <Select
        name="targetUserId"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
      >
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>@{m.username ?? "unknown"}</option>
        ))}
      </Select>
      <Button type="submit" variant="secondary" loading={pending} loadingText={t.saving}>
        {t.transfer}
      </Button>
    </form>
  );
}

function ProposeBookForm({
  clubId,
  volume,
  dictionary,
  onPosted,
}: {
  clubId: string;
  volume: NormalizedVolume;
  dictionary: Dictionary;
  onPosted: () => void;
}) {
  const t = dictionary.bookClubs;
  const [state, action, pending] = useActionState(proposeBookAction, {
    error: null as ClubErrorCode | null,
    ok: null as string | null,
  });

  return (
    <form
      action={async (formData: FormData) => {
        await action(formData);
        onPosted();
      }}
      className="mt-3 space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3"
    >
      <input type="hidden" name="clubId" value={clubId} />
      <input type="hidden" name="book" value={JSON.stringify(volume)} />
      <p className="text-sm text-zinc-900"><strong>{volume.title}</strong></p>
      <p className="text-xs text-zinc-500">
        {volume.authors.length > 0 ? volume.authors.join(", ") : dictionary.bookSearch.unknownAuthor}
      </p>
      <div className="flex gap-2">
        <Button type="submit" loading={pending} loadingText={t.posting}>{t.proposeBook}</Button>
      </div>
      <ErrorMessage>{state?.error ? resolveKey(dictionary, state.error) : null}</ErrorMessage>
      <SuccessMessage>{state?.ok ? resolveKey(dictionary, state.ok) : null}</SuccessMessage>
    </form>
  );
}

function BookHero({
  book,
  clubId,
  isOwner,
  dictionary,
}: {
  book: ClubBook;
  clubId: string;
  isOwner: boolean;
  dictionary: Dictionary;
}) {
  const t = dictionary.bookClubs;
  const bookHref = `/clubs/${clubId}/books/${book.id}`;
  return (
    <Card>
      <div className="flex items-start gap-4">
        <BookCover
          url={book.coverUrl}
          bookTitle={book.title}
          dictionary={dictionary}
          width={64}
          height={88}
        />
        <div className="min-w-0 flex-1 space-y-1">
          <Link href={bookHref} className="block truncate text-lg font-semibold text-zinc-900 hover:underline">
            {book.title}
          </Link>
          {book.author ? <p className="text-sm text-zinc-600">{book.author}</p> : null}
          <p className="text-xs text-zinc-500">
            {interpolate(t.proposedBy, { username: book.proposedByUsername ?? "unknown" })}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Link
            href={bookHref}
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            {t.discussion} →
          </Link>
          {isOwner ? (
            <form action={completeBookAction} className="mt-2">
              <input type="hidden" name="clubId" value={clubId} />
              <input type="hidden" name="bookId" value={book.id} />
              <Button type="submit">{t.completeBook}</Button>
            </form>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

function BookCard({
  book,
  dictionary,
  clubId,
  showStart,
  startDisabled,
  showWithdraw,
}: {
  book: ClubBook;
  dictionary: Dictionary;
  clubId: string;
  showStart?: boolean;
  startDisabled?: boolean;
  showWithdraw?: boolean;
}) {
  const t = dictionary.bookClubs;
  const bookHref = `/clubs/${clubId}/books/${book.id}`;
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
          <Link href={bookHref} className="block truncate font-medium text-zinc-900 hover:underline">
            {book.title}
          </Link>
          {book.author ? <p className="text-sm text-zinc-600">{book.author}</p> : null}
          <p className="text-xs text-zinc-500">
            {interpolate(t.proposedBy, { username: book.proposedByUsername ?? "unknown" })}
          </p>
        </div>
      </div>
      {showStart || showWithdraw ? (
        <div className="flex flex-wrap gap-2">
          {showStart ? (
            <form action={startBookAction}>
              <input type="hidden" name="clubId" value={clubId} />
              <input type="hidden" name="bookId" value={book.id} />
              <Button type="submit" disabled={startDisabled}>{t.startBook}</Button>
            </form>
          ) : null}
          {showWithdraw ? (
            <form action={withdrawProposalAction}>
              <input type="hidden" name="clubId" value={clubId} />
              <input type="hidden" name="bookId" value={book.id} />
              <Button type="submit" variant="secondary">{t.withdrawBook}</Button>
            </form>
          ) : null}
        </div>
      ) : (
        <div className="flex justify-end">
          <Link
            href={bookHref}
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            {t.discussion} →
          </Link>
        </div>
      )}
    </Card>
  );
}
