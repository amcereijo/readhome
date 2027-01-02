"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAppUser } from "@/lib/auth";
import {
  acceptInvite,
  addComment,
  addExternalComment,
  cancelInvite,
  ClubError,
  completeBook,
  createClub,
  declineInvite,
  deleteClub,
  deleteOwnComment,
  disableExternalCommenting,
  disablePublicView,
  editOwnComment,
  enableExternalCommenting,
  enablePublicView,
  inviteByUsername,
  leaveClub,
  ownerDeleteComment,
  proposeBook,
  removeMember,
  rotatePublicToken,
  startBook,
  transferOwnership,
  updateClubDetails,
  withdrawProposal,
  type ClubErrorCode,
} from "@/lib/book-clubs";
import type { NormalizedVolume } from "@/lib/google-books";

function revalidateClubViews(clubId: string) {
  revalidatePath("/clubs");
  revalidatePath(`/clubs/${clubId}`, "page");
}

function revalidateShareView() {
  revalidatePath("/share/club/[token]", "page");
}

async function buildClubShareUrl(token: string): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}/share/club/${token}` : `/share/club/${token}`;
}

function handleClubError(error: unknown): { error: ClubErrorCode; ok: null } {
  if (error instanceof ClubError) {
    return { error: error.code, ok: null };
  }
  return { error: "bookClubs.errors.unknown", ok: null };
}

export async function createClubAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null; clubId?: string }> {
  const user = await requireAppUser();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!name) return { error: "bookClubs.errors.titleRequired", ok: null };

  try {
    const clubId = await createClub(user.id, { name, description });
    revalidatePath("/clubs");
    return { error: null, ok: "bookClubs.created", clubId };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function updateClubDetailsAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null }> {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!clubId) return { error: "bookClubs.errors.notFound", ok: null };
  if (!name) return { error: "bookClubs.errors.titleRequired", ok: null };

  try {
    await updateClubDetails(clubId, user.id, { name, description });
    revalidateClubViews(clubId);
    return { error: null, ok: "bookClubs.updated" };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function deleteClubAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  if (!clubId) return;
  try {
    await deleteClub(clubId, user.id);
    revalidatePath("/clubs");
  } catch {
    // ignore: best-effort
  }
}

export async function inviteByUsernameAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null }> {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const username = String(formData.get("username") ?? "").trim();
  if (!clubId) return { error: "bookClubs.errors.notFound", ok: null };
  if (!username) return { error: "bookClubs.errors.usernameNotFound", ok: null };

  try {
    await inviteByUsername(clubId, user.id, username);
    revalidateClubViews(clubId);
    return { error: null, ok: "bookClubs.inviteSent" };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function acceptInviteAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  if (!clubId) return;
  try {
    await acceptInvite(clubId, user.id);
    revalidatePath("/clubs");
    revalidatePath(`/clubs/${clubId}`, "page");
  } catch {
    // ignore
  }
}

export async function declineInviteAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  if (!clubId) return;
  try {
    await declineInvite(clubId, user.id);
    revalidatePath("/clubs");
  } catch {
    // ignore
  }
}

export async function cancelInviteAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  if (!clubId || !targetUserId) return;
  try {
    await cancelInvite(clubId, user.id, targetUserId);
    revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function removeMemberAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  if (!clubId || !targetUserId) return;
  try {
    await removeMember(clubId, user.id, targetUserId);
    revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function leaveClubAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  if (!clubId) return;
  try {
    await leaveClub(clubId, user.id);
    revalidatePath("/clubs");
  } catch {
    // ignore
  }
}

export async function transferOwnershipAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  if (!clubId || !targetUserId) return;
  try {
    await transferOwnership(clubId, user.id, targetUserId);
    revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function proposeBookAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null }> {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const raw = String(formData.get("book") ?? "");
  if (!clubId) return { error: "bookClubs.errors.notFound", ok: null };
  if (!raw) return { error: "bookClubs.errors.bookNotFound", ok: null };

  let volume: NormalizedVolume;
  try {
    volume = JSON.parse(raw) as NormalizedVolume;
  } catch {
    return { error: "bookClubs.errors.bookNotFound", ok: null };
  }
  if (!volume.title?.trim()) return { error: "bookClubs.errors.bookNotFound", ok: null };

  try {
    await proposeBook(clubId, user.id, volume);
    revalidateClubViews(clubId);
    return { error: null, ok: "bookClubs.bookProposed" };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function startBookAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const bookId = String(formData.get("bookId") ?? "");
  if (!clubId || !bookId) return;
  try {
    await startBook(clubId, user.id, bookId);
    revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function completeBookAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const bookId = String(formData.get("bookId") ?? "");
  if (!clubId || !bookId) return;
  try {
    await completeBook(clubId, user.id, bookId);
    revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function withdrawProposalAction(formData: FormData) {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const bookId = String(formData.get("bookId") ?? "");
  if (!clubId || !bookId) return;
  try {
    await withdrawProposal(clubId, user.id, bookId);
    revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function addCommentAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null }> {
  const user = await requireAppUser();
  const clubId = String(formData.get("clubId") ?? "");
  const bookId = String(formData.get("bookId") ?? "");
  const chapterLabel = String(formData.get("chapterLabel") ?? "").trim() || null;
  const body = String(formData.get("body") ?? "").trim();
  if (!clubId) return { error: "bookClubs.errors.notFound", ok: null };
  if (!bookId) return { error: "bookClubs.errors.bookNotFound", ok: null };

  try {
    await addComment(clubId, user.id, { bookId, chapterLabel, body });
    revalidateClubViews(clubId);
    return { error: null, ok: "bookClubs.commentAdded" };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function editCommentAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null }> {
  const user = await requireAppUser();
  const commentId = String(formData.get("commentId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const clubId = String(formData.get("clubId") ?? "");
  if (!commentId) return { error: "bookClubs.errors.commentNotFound", ok: null };

  try {
    await editOwnComment(commentId, user.id, body);
    if (clubId) revalidateClubViews(clubId);
    return { error: null, ok: "bookClubs.commentUpdated" };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function deleteOwnCommentAction(formData: FormData) {
  const user = await requireAppUser();
  const commentId = String(formData.get("commentId") ?? "");
  const clubId = String(formData.get("clubId") ?? "");
  if (!commentId) return;
  try {
    await deleteOwnComment(commentId, user.id);
    if (clubId) revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function ownerDeleteCommentAction(formData: FormData) {
  const user = await requireAppUser();
  const commentId = String(formData.get("commentId") ?? "");
  const clubId = String(formData.get("clubId") ?? "");
  if (!commentId) return;
  try {
    await ownerDeleteComment(commentId, user.id);
    if (clubId) revalidateClubViews(clubId);
  } catch {
    // ignore
  }
}

export async function enablePublicViewAction(clubId: string): Promise<{ url: string } | { error: ClubErrorCode }> {
  const user = await requireAppUser();
  if (!clubId) return { error: "bookClubs.errors.notFound" };
  try {
    const token = await enablePublicView(clubId, user.id);
    revalidateClubViews(clubId);
    revalidateShareView();
    return { url: await buildClubShareUrl(token) };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function rotatePublicTokenAction(clubId: string): Promise<{ url: string } | { error: ClubErrorCode }> {
  const user = await requireAppUser();
  if (!clubId) return { error: "bookClubs.errors.notFound" };
  try {
    const token = await rotatePublicToken(clubId, user.id);
    revalidateClubViews(clubId);
    revalidateShareView();
    return { url: await buildClubShareUrl(token) };
  } catch (error) {
    return handleClubError(error);
  }
}

export async function disablePublicViewAction(clubId: string) {
  const user = await requireAppUser();
  if (!clubId) return;
  try {
    await disablePublicView(clubId, user.id);
    revalidateClubViews(clubId);
    revalidateShareView();
  } catch {
    // ignore
  }
}

export async function enableExternalCommentingAction(clubId: string) {
  const user = await requireAppUser();
  if (!clubId) return;
  try {
    await enableExternalCommenting(clubId, user.id);
    revalidateClubViews(clubId);
    revalidateShareView();
  } catch {
    // ignore
  }
}

export async function disableExternalCommentingAction(clubId: string) {
  const user = await requireAppUser();
  if (!clubId) return;
  try {
    await disableExternalCommenting(clubId, user.id);
    revalidateClubViews(clubId);
    revalidateShareView();
  } catch {
    // ignore
  }
}

export async function addExternalCommentAction(
  _prev: { error: ClubErrorCode | null; ok: string | null },
  formData: FormData,
): Promise<{ error: ClubErrorCode | null; ok: string | null }> {
  const token = String(formData.get("token") ?? "");
  const nickname = String(formData.get("nickname") ?? "").trim();
  const bookId = String(formData.get("bookId") ?? "");
  const chapterLabel = String(formData.get("chapterLabel") ?? "").trim() || null;
  const body = String(formData.get("body") ?? "").trim();
  if (!token) return { error: "bookClubs.errors.notFound", ok: null };
  if (!nickname) return { error: "bookClubs.errors.emptyNickname", ok: null };

  try {
    await addExternalComment(token, nickname, {
      bookId: bookId || null,
      chapterLabel,
      body,
    });
    revalidateShareView();
    return { error: null, ok: "bookClubs.commentAdded" };
  } catch (error) {
    return handleClubError(error);
  }
}
