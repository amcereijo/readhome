"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { INVITE_COOKIE } from "@/lib/auth-constants";
import { requireClaimableUser } from "@/lib/auth";
import { consumeInviteForNewUser } from "@/lib/friendships";
import { claimUsername, clearPendingInvite, getUserByClerkId, getUserByUsername, isValidUsername, normalizeUsername } from "@/lib/users";

export async function claimUsernameAction(
  _prev: { error: string | null; success?: boolean },
  formData: FormData,
): Promise<{ error: string | null; success?: boolean }> {
  const { user } = await requireClaimableUser();
  const username = String(formData.get("username") ?? "");
  const normalized = normalizeUsername(username);

  if (!isValidUsername(username)) {
    return { error: "errors.invalidUsername", success: false };
  }

  // Idempotent: if the current user already owns this username, succeed.
  if (user.username === normalized) {
    return finishClaim(user.id, user.pendingInviteToken);
  }

  const taken = await getUserByUsername(username);
  if (taken && taken.id !== user.id) {
    return { error: "errors.usernameTaken", success: false };
  }

  try {
    await claimUsername(user.id, username);
  } catch {
    return { error: "errors.usernameTaken", success: false };
  }

  // Re-read to confirm the update persisted and avoid stale-read loops.
  const refreshed = await getUserByClerkId(user.clerkId);
  if (!refreshed?.username) {
    return { error: "errors.usernameTaken", success: false };
  }

  return finishClaim(refreshed.id, refreshed.pendingInviteToken);
}

async function finishClaim(userId: string, pendingInviteToken: string | null): Promise<{ error: null; success: true }> {
  if (pendingInviteToken) {
    await consumeInviteForNewUser(pendingInviteToken, userId);
    await clearPendingInvite(userId);
  }

  const jar = await cookies();
  if (jar.get(INVITE_COOKIE)) {
    jar.delete(INVITE_COOKIE);
  }

  redirect("/");
}
