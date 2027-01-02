import { and, count, eq } from "drizzle-orm";
import { db } from "./db";
import {
  bookClubs,
  bookClubBooks,
  bookClubComments,
  bookClubMembers,
  users,
} from "./db/schema";
import type { NormalizedVolume } from "./google-books";
import { toStoredMetadata } from "./google-books";
import { listUsernamesById } from "./users";

function nowIso() {
  return new Date().toISOString();
}

export type ClubRole = "owner" | "member";
export type ClubMemberStatus = "pending" | "accepted" | "declined";
export type ClubBookStatus = "proposed" | "in_progress" | "completed";

export type ClubErrorCode =
  | "bookClubs.errors.notFound"
  | "bookClubs.errors.notMember"
  | "bookClubs.errors.notOwner"
  | "bookClubs.errors.cannotInviteSelf"
  | "bookClubs.errors.usernameNotFound"
  | "bookClubs.errors.alreadyMember"
  | "bookClubs.errors.pendingInvite"
  | "bookClubs.errors.cannotRemoveOwner"
  | "bookClubs.errors.ownerMustTransfer"
  | "bookClubs.errors.targetNotMember"
  | "bookClubs.errors.targetNotAccepted"
  | "bookClubs.errors.bookNotFound"
  | "bookClubs.errors.bookAlreadyInProgress"
  | "bookClubs.errors.notProposed"
  | "bookClubs.errors.noDiscussionWindow"
  | "bookClubs.errors.emptyComment"
  | "bookClubs.errors.cannotEditComment"
  | "bookClubs.errors.commentNotFound"
  | "bookClubs.errors.publicViewDisabled"
  | "bookClubs.errors.externalCommentingDisabled"
  | "bookClubs.errors.emptyNickname"
  | "bookClubs.errors.inviteNotFound"
  | "bookClubs.errors.titleRequired"
  | "bookClubs.errors.unknown";

export class ClubError extends Error {
  readonly code: ClubErrorCode;

  constructor(code: ClubErrorCode) {
    super(code);
    this.name = "ClubError";
    this.code = code;
  }
}

export type ClubRecord = {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  ownerUsername: string | null;
  publicToken: string | null;
  publicViewEnabled: boolean;
  externalCommentEnabled: boolean;
  createdAt: string;
};

export type ClubMember = {
  id: string;
  clubId: string;
  userId: string;
  username: string | null;
  role: ClubRole;
  status: ClubMemberStatus;
  invitedById: string | null;
  createdAt: string;
  respondedAt: string | null;
};

export type ClubBook = {
  id: string;
  clubId: string;
  title: string;
  author: string | null;
  metadata: Record<string, unknown>;
  coverUrl: string | null;
  status: ClubBookStatus;
  proposedById: string;
  proposedByUsername: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CommentAuthor =
  | { kind: "member"; userId: string; username: string | null }
  | { kind: "external"; nickname: string };

export type ClubComment = {
  id: string;
  clubId: string;
  bookId: string;
  chapterLabel: string | null;
  body: string;
  author: CommentAuthor;
  createdAt: string;
  editedAt: string | null;
};

function toBooleanFlag(value: string): boolean {
  return value === "1";
}

function parseMetadata(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function extractCoverUrl(metadata: Record<string, unknown>): string | null {
  const raw = metadata.coverUrl;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

async function clubRowById(clubId: string) {
  const [row] = await db.select().from(bookClubs).where(eq(bookClubs.id, clubId)).limit(1);
  return row ?? null;
}

async function membershipRow(clubId: string, userId: string) {
  const [row] = await db
    .select()
    .from(bookClubMembers)
    .where(and(eq(bookClubMembers.clubId, clubId), eq(bookClubMembers.userId, userId)))
    .limit(1);
  return row ?? null;
}

async function clubWithOwner(clubId: string): Promise<ClubRecord | null> {
  const club = await clubRowById(clubId);
  if (!club) return null;
  const owner = club.ownerId
    ? await db.select({ username: users.username }).from(users).where(eq(users.id, club.ownerId)).limit(1)
    : [];
  return {
    id: club.id,
    name: club.name,
    description: club.description,
    ownerId: club.ownerId,
    ownerUsername: owner[0]?.username ?? null,
    publicToken: club.publicToken,
    publicViewEnabled: toBooleanFlag(club.publicViewEnabled),
    externalCommentEnabled: toBooleanFlag(club.externalCommentEnabled),
    createdAt: club.createdAt,
  };
}

async function bookRowById(bookId: string) {
  const [row] = await db.select().from(bookClubBooks).where(eq(bookClubBooks.id, bookId)).limit(1);
  return row ?? null;
}

async function assertOwner(clubId: string, userId: string) {
  const club = await clubRowById(clubId);
  if (!club) throw new ClubError("bookClubs.errors.notFound");
  if (club.ownerId !== userId) throw new ClubError("bookClubs.errors.notOwner");
  return club;
}

async function assertAcceptedMember(clubId: string, userId: string) {
  const membership = await membershipRow(clubId, userId);
  if (!membership || membership.status !== "accepted") {
    throw new ClubError("bookClubs.errors.notMember");
  }
  return membership;
}

async function assertOwnerOrAcceptedMember(clubId: string, userId: string) {
  const [club, membership] = await Promise.all([clubRowById(clubId), membershipRow(clubId, userId)]);
  if (!club) throw new ClubError("bookClubs.errors.notFound");
  if (club.ownerId === userId) return { club, membership, role: "owner" as const };
  if (!membership || membership.status !== "accepted") {
    throw new ClubError("bookClubs.errors.notMember");
  }
  return { club, membership, role: "member" as const };
}

async function resolveUsernamesForMembers(rows: (typeof bookClubMembers.$inferSelect)[]) {
  const userIds = Array.from(
    new Set(rows.map((r) => r.userId).filter((id): id is string => Boolean(id))),
  );
  return listUsernamesById(userIds);
}

async function toClubMembers(rows: (typeof bookClubMembers.$inferSelect)[]): Promise<ClubMember[]> {
  const usernames = await resolveUsernamesForMembers(rows);
  return rows.map((row) => ({
    id: row.id,
    clubId: row.clubId,
    userId: row.userId,
    username: usernames.get(row.userId) ?? null,
    role: row.role as ClubRole,
    status: row.status as ClubMemberStatus,
    invitedById: row.invitedById,
    createdAt: row.createdAt,
    respondedAt: row.respondedAt,
  }));
}

async function toClubBooks(rows: (typeof bookClubBooks.$inferSelect)[]): Promise<ClubBook[]> {
  if (rows.length === 0) return [];
  const proposerIds = Array.from(new Set(rows.map((r) => r.proposedById)));
  const usernames = await listUsernamesById(proposerIds);
  return rows.map((row) => {
    const metadata = parseMetadata(row.metadataJson);
    return {
      id: row.id,
      clubId: row.clubId,
      title: row.title,
      author: row.author,
      metadata,
      coverUrl: extractCoverUrl(metadata),
      status: row.status as ClubBookStatus,
      proposedById: row.proposedById,
      proposedByUsername: usernames.get(row.proposedById) ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
}

async function toClubComments(rows: (typeof bookClubComments.$inferSelect)[]): Promise<ClubComment[]> {
  if (rows.length === 0) return [];
  const memberIds = Array.from(
    new Set(rows.map((r) => r.userId).filter((id): id is string => Boolean(id))),
  );
  const usernames = await listUsernamesById(memberIds);
  return rows.map((row) => {
    const author: CommentAuthor = row.userId
      ? { kind: "member", userId: row.userId, username: usernames.get(row.userId) ?? null }
      : { kind: "external", nickname: row.externalNickname ?? "Anonymous" };
    return {
      id: row.id,
      clubId: row.clubId,
      bookId: row.bookId,
      chapterLabel: row.chapterLabel,
      body: row.body,
      author,
      createdAt: row.createdAt,
      editedAt: row.editedAt,
    };
  });
}

export async function createClub(userId: string, input: { name: string; description?: string | null }) {
  const timestamp = nowIso();
  const clubId = crypto.randomUUID();
  const description = input.description?.trim() ? input.description.trim() : null;

  await db.transaction(async (tx) => {
    await tx.insert(bookClubs).values({
      id: clubId,
      name: input.name.trim(),
      description,
      ownerId: userId,
      publicToken: null,
      publicViewEnabled: "0",
      externalCommentEnabled: "0",
      createdAt: timestamp,
    });
    await tx.insert(bookClubMembers).values({
      id: crypto.randomUUID(),
      clubId,
      userId,
      role: "owner",
      status: "accepted",
      invitedById: null,
      createdAt: timestamp,
      respondedAt: null,
    });
  });

  return clubId;
}

export async function updateClubDetails(
  clubId: string,
  userId: string,
  input: { name: string; description?: string | null },
) {
  await assertOwner(clubId, userId);
  const description = input.description?.trim() ? input.description.trim() : null;
  await db
    .update(bookClubs)
    .set({ name: input.name.trim(), description })
    .where(eq(bookClubs.id, clubId));
}

export async function deleteClub(clubId: string, userId: string) {
  await assertOwner(clubId, userId);
  await db.delete(bookClubs).where(eq(bookClubs.id, clubId));
}

export async function inviteByUsername(clubId: string, ownerUserId: string, username: string) {
  const normalized = username.trim().toLowerCase();
  if (!normalized) throw new ClubError("bookClubs.errors.usernameNotFound");

  await assertOwner(clubId, ownerUserId);

  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, normalized))
    .limit(1);
  if (!target) throw new ClubError("bookClubs.errors.usernameNotFound");
  if (target.id === ownerUserId) throw new ClubError("bookClubs.errors.cannotInviteSelf");

  const existing = await membershipRow(clubId, target.id);
  if (existing) {
    if (existing.status === "accepted") throw new ClubError("bookClubs.errors.alreadyMember");
    if (existing.status === "pending") throw new ClubError("bookClubs.errors.pendingInvite");
    // Declined: re-invite by updating the same row.
    await db
      .update(bookClubMembers)
      .set({
        status: "pending",
        role: "member",
        invitedById: ownerUserId,
        respondedAt: null,
        createdAt: nowIso(),
      })
      .where(eq(bookClubMembers.id, existing.id));
    return;
  }

  await db.insert(bookClubMembers).values({
    id: crypto.randomUUID(),
    clubId,
    userId: target.id,
    role: "member",
    status: "pending",
    invitedById: ownerUserId,
    createdAt: nowIso(),
    respondedAt: null,
  });
}

export async function acceptInvite(clubId: string, userId: string) {
  const membership = await membershipRow(clubId, userId);
  if (!membership || membership.status !== "pending") {
    throw new ClubError("bookClubs.errors.inviteNotFound");
  }
  await db
    .update(bookClubMembers)
    .set({ status: "accepted", respondedAt: nowIso() })
    .where(eq(bookClubMembers.id, membership.id));
}

export async function declineInvite(clubId: string, userId: string) {
  const membership = await membershipRow(clubId, userId);
  if (!membership || membership.status !== "pending") {
    throw new ClubError("bookClubs.errors.inviteNotFound");
  }
  await db
    .update(bookClubMembers)
    .set({ status: "declined", respondedAt: nowIso() })
    .where(eq(bookClubMembers.id, membership.id));
}

export async function cancelInvite(clubId: string, ownerUserId: string, targetUserId: string) {
  await assertOwner(clubId, ownerUserId);
  const membership = await membershipRow(clubId, targetUserId);
  if (!membership || membership.status !== "pending") {
    throw new ClubError("bookClubs.errors.inviteNotFound");
  }
  await db.delete(bookClubMembers).where(eq(bookClubMembers.id, membership.id));
}

export async function removeMember(clubId: string, ownerUserId: string, targetUserId: string) {
  await assertOwner(clubId, ownerUserId);
  if (targetUserId === ownerUserId) throw new ClubError("bookClubs.errors.cannotRemoveOwner");
  const membership = await membershipRow(clubId, targetUserId);
  if (!membership || membership.status !== "accepted") {
    throw new ClubError("bookClubs.errors.targetNotMember");
  }
  await db.delete(bookClubMembers).where(eq(bookClubMembers.id, membership.id));
}

export async function leaveClub(clubId: string, userId: string) {
  const membership = await membershipRow(clubId, userId);
  if (!membership || membership.status !== "accepted") {
    throw new ClubError("bookClubs.errors.notMember");
  }
  if (membership.role === "owner") {
    throw new ClubError("bookClubs.errors.ownerMustTransfer");
  }
  await db.delete(bookClubMembers).where(eq(bookClubMembers.id, membership.id));
}

export async function transferOwnership(clubId: string, ownerUserId: string, targetUserId: string) {
  const club = await assertOwner(clubId, ownerUserId);
  if (targetUserId === ownerUserId) throw new ClubError("bookClubs.errors.targetNotAccepted");

  const target = await membershipRow(clubId, targetUserId);
  if (!target || target.status !== "accepted") {
    throw new ClubError("bookClubs.errors.targetNotAccepted");
  }

  await db.transaction(async (tx) => {
    await tx
      .update(bookClubMembers)
      .set({ role: "member" })
      .where(and(eq(bookClubMembers.clubId, clubId), eq(bookClubMembers.userId, ownerUserId)));
    await tx
      .update(bookClubMembers)
      .set({ role: "owner" })
      .where(eq(bookClubMembers.id, target.id));
    await tx.update(bookClubs).set({ ownerId: targetUserId }).where(eq(bookClubs.id, clubId));
  });

  return club.id;
}

export async function proposeBook(clubId: string, userId: string, volume: NormalizedVolume) {
  await assertAcceptedMember(clubId, userId);
  const timestamp = nowIso();
  const bookId = crypto.randomUUID();
  const metadata = toStoredMetadata(volume);
  await db.insert(bookClubBooks).values({
    id: bookId,
    clubId,
    title: volume.title.trim(),
    author: volume.authors.length > 0 ? volume.authors.join(", ") : null,
    metadataJson: JSON.stringify(metadata),
    status: "proposed",
    proposedById: userId,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  return bookId;
}

export async function startBook(clubId: string, ownerUserId: string, bookId: string) {
  await assertOwner(clubId, ownerUserId);
  const book = await bookRowById(bookId);
  if (!book || book.clubId !== clubId) throw new ClubError("bookClubs.errors.bookNotFound");
  if (book.status !== "proposed") throw new ClubError("bookClubs.errors.notProposed");

  await db.transaction(async (tx) => {
    const [{ n }] = await tx
      .select({ n: count() })
      .from(bookClubBooks)
      .where(and(eq(bookClubBooks.clubId, clubId), eq(bookClubBooks.status, "in_progress")));
    if (n > 0) throw new ClubError("bookClubs.errors.bookAlreadyInProgress");
    await tx
      .update(bookClubBooks)
      .set({ status: "in_progress", updatedAt: nowIso() })
      .where(eq(bookClubBooks.id, bookId));
  });
}

export async function completeBook(clubId: string, ownerUserId: string, bookId: string) {
  await assertOwner(clubId, ownerUserId);
  const book = await bookRowById(bookId);
  if (!book || book.clubId !== clubId) throw new ClubError("bookClubs.errors.bookNotFound");
  if (book.status !== "in_progress") throw new ClubError("bookClubs.errors.noDiscussionWindow");
  await db
    .update(bookClubBooks)
    .set({ status: "completed", updatedAt: nowIso() })
    .where(eq(bookClubBooks.id, bookId));
}

export async function withdrawProposal(clubId: string, userId: string, bookId: string) {
  const { club } = await assertOwnerOrAcceptedMember(clubId, userId);
  const book = await bookRowById(bookId);
  if (!book || book.clubId !== clubId) throw new ClubError("bookClubs.errors.bookNotFound");
  if (book.status !== "proposed") throw new ClubError("bookClubs.errors.notProposed");
  if (book.proposedById !== userId && club.ownerId !== userId) {
    throw new ClubError("bookClubs.errors.notOwner");
  }
  await db.delete(bookClubBooks).where(eq(bookClubBooks.id, bookId));
}

export async function addComment(
  clubId: string,
  userId: string,
  input: { bookId: string; chapterLabel?: string | null; body: string },
) {
  await assertAcceptedMember(clubId, userId);
  const book = await bookRowById(input.bookId);
  if (!book || book.clubId !== clubId) throw new ClubError("bookClubs.errors.bookNotFound");
  if (book.status !== "in_progress") throw new ClubError("bookClubs.errors.noDiscussionWindow");
  const body = input.body.trim();
  if (!body) throw new ClubError("bookClubs.errors.emptyComment");
  const chapterLabel = input.chapterLabel?.trim() ? input.chapterLabel.trim() : null;

  const commentId = crypto.randomUUID();
  await db.insert(bookClubComments).values({
    id: commentId,
    clubId,
    bookId: input.bookId,
    chapterLabel,
    body,
    userId,
    externalNickname: null,
    createdAt: nowIso(),
    editedAt: null,
  });
  return commentId;
}

export async function editOwnComment(commentId: string, userId: string, body: string) {
  const [comment] = await db
    .select()
    .from(bookClubComments)
    .where(eq(bookClubComments.id, commentId))
    .limit(1);
  if (!comment) throw new ClubError("bookClubs.errors.commentNotFound");
  if (comment.userId !== userId) throw new ClubError("bookClubs.errors.cannotEditComment");
  const trimmed = body.trim();
  if (!trimmed) throw new ClubError("bookClubs.errors.emptyComment");
  await db
    .update(bookClubComments)
    .set({ body: trimmed, editedAt: nowIso() })
    .where(eq(bookClubComments.id, commentId));
}

export async function deleteOwnComment(commentId: string, userId: string) {
  const [comment] = await db
    .select()
    .from(bookClubComments)
    .where(eq(bookClubComments.id, commentId))
    .limit(1);
  if (!comment) throw new ClubError("bookClubs.errors.commentNotFound");
  if (comment.userId !== userId) throw new ClubError("bookClubs.errors.cannotEditComment");
  await db.delete(bookClubComments).where(eq(bookClubComments.id, commentId));
}

export async function ownerDeleteComment(commentId: string, ownerUserId: string) {
  const [comment] = await db
    .select()
    .from(bookClubComments)
    .where(eq(bookClubComments.id, commentId))
    .limit(1);
  if (!comment) throw new ClubError("bookClubs.errors.commentNotFound");
  await assertOwner(comment.clubId, ownerUserId);
  await db.delete(bookClubComments).where(eq(bookClubComments.id, commentId));
}

export async function enablePublicView(clubId: string, ownerUserId: string): Promise<string> {
  await assertOwner(clubId, ownerUserId);
  const token = crypto.randomUUID();
  await db
    .update(bookClubs)
    .set({ publicToken: token, publicViewEnabled: "1" })
    .where(eq(bookClubs.id, clubId));
  return token;
}

export async function rotatePublicToken(clubId: string, ownerUserId: string): Promise<string> {
  const club = await assertOwner(clubId, ownerUserId);
  if (club.publicViewEnabled !== "1") throw new ClubError("bookClubs.errors.publicViewDisabled");
  const token = crypto.randomUUID();
  await db.update(bookClubs).set({ publicToken: token }).where(eq(bookClubs.id, clubId));
  return token;
}

export async function disablePublicView(clubId: string, ownerUserId: string) {
  await assertOwner(clubId, ownerUserId);
  await db
    .update(bookClubs)
    .set({ publicToken: null, publicViewEnabled: "0", externalCommentEnabled: "0" })
    .where(eq(bookClubs.id, clubId));
}

export async function enableExternalCommenting(clubId: string, ownerUserId: string) {
  const club = await assertOwner(clubId, ownerUserId);
  if (club.publicViewEnabled !== "1") throw new ClubError("bookClubs.errors.publicViewDisabled");
  await db.update(bookClubs).set({ externalCommentEnabled: "1" }).where(eq(bookClubs.id, clubId));
}

export async function disableExternalCommenting(clubId: string, ownerUserId: string) {
  await assertOwner(clubId, ownerUserId);
  await db.update(bookClubs).set({ externalCommentEnabled: "0" }).where(eq(bookClubs.id, clubId));
}

export async function getClubByPublicToken(token: string): Promise<ClubRecord | null> {
  const [row] = await db
    .select()
    .from(bookClubs)
    .where(and(eq(bookClubs.publicToken, token), eq(bookClubs.publicViewEnabled, "1")))
    .limit(1);
  if (!row) return null;
  return clubWithOwner(row.id);
}

export async function addExternalComment(
  token: string,
  nickname: string,
  input: { bookId?: string | null; chapterLabel?: string | null; body: string },
) {
  const trimmedNickname = nickname.trim();
  if (!trimmedNickname) throw new ClubError("bookClubs.errors.emptyNickname");
  const body = input.body.trim();
  if (!body) throw new ClubError("bookClubs.errors.emptyComment");

  const [club] = await db
    .select()
    .from(bookClubs)
    .where(and(eq(bookClubs.publicToken, token), eq(bookClubs.publicViewEnabled, "1")))
    .limit(1);
  if (!club) throw new ClubError("bookClubs.errors.notFound");
  if (club.externalCommentEnabled !== "1") {
    throw new ClubError("bookClubs.errors.externalCommentingDisabled");
  }

  let bookId = input.bookId;
  if (!bookId) {
    const [inProgress] = await db
      .select({ id: bookClubBooks.id })
      .from(bookClubBooks)
      .where(and(eq(bookClubBooks.clubId, club.id), eq(bookClubBooks.status, "in_progress")))
      .limit(1);
    if (!inProgress) throw new ClubError("bookClubs.errors.noDiscussionWindow");
    bookId = inProgress.id;
  }

  const book = await bookRowById(bookId);
  if (!book || book.clubId !== club.id) throw new ClubError("bookClubs.errors.bookNotFound");
  if (book.status !== "in_progress") throw new ClubError("bookClubs.errors.noDiscussionWindow");

  const chapterLabel = input.chapterLabel?.trim() ? input.chapterLabel.trim() : null;
  const commentId = crypto.randomUUID();
  await db.insert(bookClubComments).values({
    id: commentId,
    clubId: club.id,
    bookId,
    chapterLabel,
    body,
    userId: null,
    externalNickname: trimmedNickname,
    createdAt: nowIso(),
    editedAt: null,
  });
  return commentId;
}

export async function listMyClubs(userId: string): Promise<ClubRecord[]> {
  const rows = await db
    .select()
    .from(bookClubs)
    .innerJoin(bookClubMembers, eq(bookClubMembers.clubId, bookClubs.id))
    .where(and(eq(bookClubMembers.userId, userId), eq(bookClubMembers.status, "accepted")));

  const ownerIds = Array.from(new Set(rows.map((r) => r.book_clubs.ownerId)));
  const usernames = await listUsernamesById(ownerIds);

  return rows.map((r) => {
    const club = r.book_clubs;
    return {
      id: club.id,
      name: club.name,
      description: club.description,
      ownerId: club.ownerId,
      ownerUsername: usernames.get(club.ownerId) ?? null,
      publicToken: club.publicToken,
      publicViewEnabled: toBooleanFlag(club.publicViewEnabled),
      externalCommentEnabled: toBooleanFlag(club.externalCommentEnabled),
      createdAt: club.createdAt,
    };
  });
}

export type PendingClubInvite = {
  id: string;
  clubId: string;
  clubName: string;
  ownerUsername: string | null;
  invitedByUsername: string | null;
  createdAt: string;
};

export async function listMyPendingInvites(userId: string): Promise<PendingClubInvite[]> {
  const rows = await db
    .select({
      id: bookClubMembers.id,
      clubId: bookClubMembers.clubId,
      clubName: bookClubs.name,
      ownerId: bookClubs.ownerId,
      invitedById: bookClubMembers.invitedById,
      createdAt: bookClubMembers.createdAt,
    })
    .from(bookClubMembers)
    .innerJoin(bookClubs, eq(bookClubs.id, bookClubMembers.clubId))
    .where(and(eq(bookClubMembers.userId, userId), eq(bookClubMembers.status, "pending")));

  const userIds = Array.from(
    new Set(rows.flatMap((r) => [r.ownerId, r.invitedById].filter((id): id is string => Boolean(id)))),
  );
  const usernames = await listUsernamesById(userIds);

  return rows.map((r) => ({
    id: r.id,
    clubId: r.clubId,
    clubName: r.clubName,
    ownerUsername: usernames.get(r.ownerId) ?? null,
    invitedByUsername: r.invitedById ? usernames.get(r.invitedById) ?? null : null,
    createdAt: r.createdAt,
  }));
}

export type ClubDetail = {
  club: ClubRecord;
  myRole: ClubRole;
  myMembershipId: string;
  members: ClubMember[];
  proposedBooks: ClubBook[];
  inProgressBook: ClubBook | null;
  completedBooks: ClubBook[];
  comments: ClubComment[];
};

export async function getClubDetailForMember(clubId: string, userId: string): Promise<ClubDetail | null> {
  const [membership, club] = await Promise.all([membershipRow(clubId, userId), clubWithOwner(clubId)]);
  if (!club) {
    throw new ClubError("bookClubs.errors.notFound");
  }
  if (!membership || membership.status !== "accepted") {
    throw new ClubError("bookClubs.errors.notMember");
  }

  const [membersRows, booksRows, commentsRows] = await Promise.all([
    db.select().from(bookClubMembers).where(eq(bookClubMembers.clubId, clubId)),
    db.select().from(bookClubBooks).where(eq(bookClubBooks.clubId, clubId)),
    db.select().from(bookClubComments).where(eq(bookClubComments.clubId, clubId)),
  ]);

  const [members, allBooks, comments] = await Promise.all([
    toClubMembers(membersRows),
    toClubBooks(booksRows),
    toClubComments(commentsRows),
  ]);

  const proposedBooks = allBooks.filter((b) => b.status === "proposed");
  const inProgressBook = allBooks.find((b) => b.status === "in_progress") ?? null;
  const completedBooks = allBooks.filter((b) => b.status === "completed");

  return {
    club,
    myRole: membership.role as ClubRole,
    myMembershipId: membership.id,
    members,
    proposedBooks,
    inProgressBook,
    completedBooks,
    comments,
  };
}

export type PublicClubDetail = {
  club: ClubRecord;
  members: ClubMember[];
  proposedBooks: ClubBook[];
  inProgressBook: ClubBook | null;
  completedBooks: ClubBook[];
  comments: ClubComment[];
};

export async function getPublicClubByToken(token: string): Promise<PublicClubDetail | null> {
  const club = await getClubByPublicToken(token);
  if (!club) return null;

  const [membersRows, booksRows, commentsRows] = await Promise.all([
    db.select().from(bookClubMembers).where(eq(bookClubMembers.clubId, club.id)),
    db.select().from(bookClubBooks).where(eq(bookClubBooks.clubId, club.id)),
    db.select().from(bookClubComments).where(eq(bookClubComments.clubId, club.id)),
  ]);

  const [members, allBooks, comments] = await Promise.all([
    toClubMembers(membersRows),
    toClubBooks(booksRows),
    toClubComments(commentsRows),
  ]);

  const proposedBooks = allBooks.filter((b) => b.status === "proposed");
  const inProgressBook = allBooks.find((b) => b.status === "in_progress") ?? null;
  const completedBooks = allBooks.filter((b) => b.status === "completed");

  return {
    club,
    members,
    proposedBooks,
    inProgressBook,
    completedBooks,
    comments,
  };
}

export async function getMembership(clubId: string, userId: string): Promise<ClubMember | null> {
  const row = await membershipRow(clubId, userId);
  if (!row) return null;
  const members = await toClubMembers([row]);
  return members[0];
}

export type ClubBookDetail = {
  book: ClubBook;
  comments: ClubComment[];
  isOwner: boolean;
};

export async function getClubBookForMember(
  clubId: string,
  bookId: string,
  userId: string,
): Promise<ClubBookDetail | null> {
  const [club, membership] = await Promise.all([clubRowById(clubId), membershipRow(clubId, userId)]);
  if (!club) throw new ClubError("bookClubs.errors.notFound");
  if (!membership || membership.status !== "accepted") {
    throw new ClubError("bookClubs.errors.notMember");
  }

  const [bookRows, commentRows] = await Promise.all([
    db.select().from(bookClubBooks).where(eq(bookClubBooks.id, bookId)).limit(1),
    db.select().from(bookClubComments).where(eq(bookClubComments.bookId, bookId)),
  ]);
  const bookRow = bookRows[0];
  if (!bookRow || bookRow.clubId !== clubId) return null;

  const [books, comments] = await Promise.all([
    toClubBooks([bookRow]),
    toClubComments(commentRows),
  ]);

  return {
    book: books[0],
    comments,
    isOwner: club.ownerId === userId,
  };
}
