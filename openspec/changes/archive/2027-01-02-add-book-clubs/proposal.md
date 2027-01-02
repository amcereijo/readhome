## Why

Readhome today is centered on personal shelves, friendships, and one-to-one recommendations. Groups of readers who want to pick a book together, read it at the same time, and discuss it have no place to do that inside the app. Book clubs close that gap: a shared space with a membership, a pipeline of candidate/current/finished books, and a discussion thread scoped to the book the club is currently reading — while keeping private clubs visible only to their members.

## What Changes

- Add **book clubs**: a named group created by a signed-in user, who becomes its owner. Owner can rename the club and edit its description.
- Add **club membership**: owner invites registered users by username; an invite is pending until the invitee accepts or declines it. Owner can remove members; members can leave a club. The owner cannot leave without first transferring ownership.
- Add **ownership transfer**: the owner can hand ownership to any accepted member. The previous owner stays in the club as a regular member and loses owner privileges.
- Add **club books** with a three-stage pipeline per club: `proposed` → `in progress` → `completed`. Any accepted member can propose a book (via the existing book search, stored as a snapshot like recommendations do — club books are independent of anyone's shelf). Only the owner changes book status: picks which proposed book becomes in progress, and marks the in-progress book as completed. Only one book is in progress per club at a time.
- Add **club discussions**: while a book is in progress, accepted members can post comments either global (about the whole book/club) or scoped to a chapter (free-text chapter label supplied by the commenter; no predefined chapter list). Commenters can edit and delete their own comments; the owner can delete any comment in the club.
- Add **visibility controls** per club, owned by the owner:
  - Clubs are **private by default** — only accepted members can see the club, its books, and its comments.
  - The owner can toggle **public viewing**, which generates a shareable link (token-based, like the existing public-shelf share). Anyone with the link can view the club and its discussions without an account.
  - Independently, the owner can toggle **external commenting**: when enabled, an external viewer can post a comment by supplying a per-comment display nickname (no account, no signup). External comments are attributed to the nickname and flagged as external.
- Out of scope: voting/polls on proposed books (owner picks directly), chapter lists predefined by the owner, notifications, spoiler-hiding rules, and moderation beyond deletion described above.

## Capabilities

### New Capabilities

- `book-clubs`: Book clubs with owner-managed membership (invite/accept/decline/remove/leave), ownership transfer, a proposed/in-progress/completed book pipeline (members propose, owner picks and advances), member discussion with global or chapter-scoped comments while a book is in progress, and owner-controlled external visibility: private by default, optional token-link public viewing, optional token-link external commenting with per-comment nicknames.

### Modified Capabilities

<!-- None. No existing capability's requirements change; book clubs are a standalone new surface. -->

## Impact

- `lib/db/schema.ts`: new tables `book_clubs`, `book_club_members`, `book_club_invites`, `book_club_books`, `book_club_comments` (exact modeling in design.md).
- `lib/book-clubs.ts` (new): queries and mutations for clubs, membership, book pipeline, comments, visibility settings.
- `app/actions/book-clubs.ts` (new): server actions for all owner/member/external flows.
- `app/clubs/…` (new): club list page, club detail page (books pipeline + discussion), invite handling.
- `app/share/club/[token]/page.tsx` (new): external viewer page, reusing the existing token-share pattern from public shelves (`app/share/…`).
- `lib/users.ts`, `lib/auth.ts`: reuse as-is for identity resolution; external viewers bypass auth via share-token lookup.
- New Drizzle migration; `db:generate` / `db:migrate` workflow reused.
- Follows the Next.js 16 / React 19 server-actions pattern documented in `node_modules/next/dist/docs/` per AGENTS.md.
