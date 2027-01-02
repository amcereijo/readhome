## Context

See proposal.md – Why for motivation. Constraints from the current codebase that shape this design:

- Next.js 16.3.1 App Router + React 19; mutations are server actions (`app/actions/*.ts`, `"use server"`, `revalidatePath`). AGENTS.md requires checking `node_modules/next/dist/docs/` for the current conventions before coding (async `headers()`, etc.).
- Auth: Clerk via `requireAppUser()` in `lib/auth.ts` (signed-in + username claimed); internal identity is the `users` table, never `clerkId` in relations.
- DB: Drizzle ORM over libsql. Text PKs (`crypto.randomUUID()`), text `"0"/"1"` booleans, ISO text timestamps.
- Existing token-share pattern to copy: `publicShelfToken`/`publicShelfEnabled` on `users`, `mint/rotate/disable` in `lib/users.ts`, `buildShareUrl` in `app/actions/sharing.ts`, read-only route `app/share/[token]/page.tsx`.
- `friendships` stores pending/accepted state on the relation row — the closest precedent for club membership.

## Goals / Non-Goals

**Goals:**
- All owner/member/external behaviors in `specs/book-clubs/spec.md` implemented with thin pages over server actions; all authorization checks in `lib/book-clubs.ts + actions.
- Anonymous external viewing/commenting that never touches Clerk and never creates `users` rows.
- Schema additive-only: new tables, zero changes to existing tables/columns.

**Non-Goals:**
- No voting, notifications, spoiler handling, or predefined chapter lists (see proposal Out of scope).
- No rate limiting / anti-abuse infra beyond owner moderation + token rotation (documented risk).
- No sync between club books and members' personal shelves.

## Decisions

### 1. One `book_club_members` table for invites + membership (not two tables)
Columns: `id`, `clubId` (FK → book_clubs, cascade delete), `userId` (FK → users), `role` (`owner` | `member`), `status` (`pending` | `accepted` | `declined`), `invitedById`, `createdAt`, `respondedAt`; unique index on `(clubId, userId)`.
*Rationale:* mirrors `friendships` (request + relation in one row, status transitions in place). Invite-by-username is user-targeted, not token-based, so the `invite_links` pattern doesn't apply. Re-inviting after a decline updates the same row, which the unique index enforces. This refines the tentative `book_club_members` / `book_club_invites` split mentioned in the proposal's Impact section.
*Alternative:* separate invites table — rejected; dual-write sync bugs between invite and membership state.

### 2. Comment authorship: nullable `userId` + optional `externalNickname`, single table
`book_club_comments`: `id`, `clubId` (FK cascade), `bookId` (FK cascade), `chapterLabel` (text, nullable — null = global), `body`, `userId` (nullable FK → users) XOR `externalNickname` (text), `createdAt`, `editedAt` (nullable). External = `userId IS NULL`; "flagged as external" derives from that, not a stored boolean.
*Rationale:* one table, one chronology, one rendering path; attribution joins `users` only when `userId` set. XOR enforced in the mutation (exactly one author kind), matching SQLite's limited CHECK ergonomics — the app layer is already where invariants live in this codebase.
*Alternatives:* separate external-comments table (rejected: splits discussion ordering/moderation); stub `users` rows for anonymous commenters (rejected: pollutes accounts, breaks the "not accounts" rule).

### 3. No persistent identity for external viewers
External comments take a per-comment nickname; nothing is stored in cookies or sessions, and external viewers can never edit/delete (nothing to authorize them with).
*Rationale:* matches the confirmed "Share link + nickname" product decision; simplest honest model. Edit-with-cookie-token was considered and rejected as complexity with no product ask.

### 4. Share token lives on the club row
`book_clubs`: `id`, `name`, `description`, `ownerId` (FK → users), `publicToken` (nullable, unique-indexed), `publicViewEnabled` `"0"/"1"`, `externalCommentEnabled` `"0"/"1"`, `createdAt`. Mint/rotate/disable copied from `lib/users.ts` (`crypto.randomUUID()`). Enabling external commenting is blocked unless `publicViewEnabled = "1"`; disabling public viewing force-clears the comment flag.
*Rationale:* identical lifecycle to public-shelf share; owner already understands the mental model. Route `app/share/club/[token]/page.tsx` keeps `/share/[token]` (shelf) unambiguous.

### 5. Route + module layout
- `app/clubs/page.tsx` — my clubs (accepted) + pending invites list with accept/decline.
- `app/clubs/[id]/page.tsx` — club detail: current book + discussion, book pipeline sections (proposed / in progress / completed), member list, owner-only settings panel (rename, invites, visibility toggles, ownership transfer, delete club).
- `app/actions/book-clubs.ts` — server actions; each starts with `requireAppUser()` then an authorization check from the lib (owner-only / member / proposer), except external-comment action which is unauthenticated and looks up the club by token + flags.
- `app/share/club/[token]/page.tsx` — public read view + external comment form (visible only when both flags on).

### 6. Invariants enforced transactionally in the lib
"At most one `in_progress` book per club" is checked inside the status-change mutation (read count, then update) — libsql is single-writer so a transaction is sufficient; no partial-unique-index tricks. Ownership transfer = single update transaction flipping two rows' roles, guarded by `target.status = 'accepted'`.

### 7. Chapter labels are display grouping, not identity
Stored verbatim (trimmed), grouped case-insensitively for display. No normalization to a canonical chapter list — "Chapter 3" vs "Ch. 3" render as two groups; accepted as cosmetic.

## Risks / Trade-offs

- Anonymous comment spam/abuse on public links → owner can delete any comment, disable external commenting, or rotate the token (invalidates link); nicknames carry no reputation. No IP/auth-based rate limiting — documented as accepted scope cut.
- Link leakage exposes club content → rotation/disable immediately invalidates per spec; tokens are unguessable UUIDs.
- Member leaves after commenting → comment keeps `userId`; display falls back to stored username snapshot? **Simpler: join users at render; if the user row still exists (it does — leaving only deletes membership), name renders fine.** Same for deleted clubs: cascade removes comments.
- Nickname impersonation of members in external comments → external comments are visually flagged "external" in the UI; nicknames are not linked to accounts.
- Single `in_progress` race on double-submit → transaction check (Decision 6); UI disables the action while pending.

## Migration Plan

1. `npm run db:generate` → one new migration creating the four tables (`book_clubs`, `book_club_members`, `book_club_books`, `book_club_comments`) with FKs/indices. No backfill, no changes to existing rows.
2. `npm run db:migrate` on deploy (Turso), before/with the app deploy — additive schema is safe with old code (old code never reads new tables).
3. Rollback: revert app deploy; tables can be dropped later. Feature flags not needed (new surface, enabled by visibility).

## Open Questions

- Exact Spanish/English copy for the new screens (handled at implementation time under the existing i18n conventions; doesn't affect spec or task breakdown).
- Whether a future "add club's current book to my shelf" shortcut is wanted — intentionally left out; adding later is a small follow-up with no schema impact.
