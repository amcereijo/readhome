## 1. Database schema

- [x] 1.1 Add `book_clubs` table to `lib/db/schema.ts` per design.md (id, name, description, ownerId FK → users, publicToken with unique index, publicViewEnabled `"0"/"1"`, externalCommentEnabled `"0"/"1"`, createdAt)
- [x] 1.2 Add `book_club_members` table (id, clubId FK cascade-delete, userId FK, role `owner`/`member`, status `pending`/`accepted`/`declined`, invitedById, createdAt, respondedAt; unique index on clubId+userId)
- [x] 1.3 Add `book_club_books` table (id, clubId FK cascade, snapshot title/author/metadata, status `proposed`/`in_progress`/`completed`, proposedById FK, timestamps)
- [x] 1.4 Add `book_club_comments` table (id, clubId FK cascade, bookId FK cascade, chapterLabel nullable text, body, userId nullable XOR externalNickname, createdAt, editedAt)
- [x] 1.5 Generate migration with `npm run db:generate`, review SQL, run `npm run db:migrate` locally and smoke-check

## 2. Library layer (lib/book-clubs.ts)

- [x] 2.1 Club CRUD: createClub (creator = owner + accepted member), updateClubDetails, deleteClub — owner-only guards
- [x] 2.2 Membership: inviteByUsername (reject self-invite, existing member, unknown username, duplicate pending), acceptInvite, declineInvite, cancelInvite, removeMember, leaveClub (reject owner without transfer)
- [x] 2.3 transferOwnership: single transaction flipping roles, requires target status `accepted`
- [x] 2.4 Book pipeline: proposeBook (snapshot from search result), startBook (owner-only; transaction enforcing one `in_progress` per club), completeBook (discussion becomes read-only), withdrawProposal (proposer or owner, only while `proposed`)
- [x] 2.5 Member comments: addComment (in-progress window enforced, global or free-text chapterLabel), editOwnComment, deleteOwnComment, ownerDeleteComment (any comment incl. external)
- [x] 2.6 Visibility: enablePublicView (mint UUID token), rotatePublicToken, disablePublicView (also clears externalCommentEnabled), enableExternalCommenting (requires public view on), disableExternalCommenting, getClubByPublicToken
- [x] 2.7 External commenting: addExternalComment(token, nickname, chapterLabel?, body) — validates token, both flags, in-progress book, XOR author rule
- [x] 2.8 Queries: listMyClubs, listMyPendingInvites, getClubDetailForMember (books by status + comments + members), getPublicClubByToken (read-only projection)

## 3. Server actions (app/actions/book-clubs.ts)

- [x] 3.1 Owner actions: create, update details, invite, cancel invite, remove member, transfer ownership, delete club, propose/remove books, start/complete book — each `requireAppUser()` + owner/role check + `revalidatePath`
- [x] 3.2 Invitee actions: accept invite, decline invite
- [x] 3.3 Member actions: comment, edit own comment, delete own comment, leave club
- [x] 3.4 Share actions: mint/rotate/disable public link (reuse `buildShareUrl` pattern from `app/actions/sharing.ts`), toggle external commenting — return shareable URL
- [x] 3.5 External comment action: unauthenticated, token-gated, no Clerk session touched

## 4. Member UI

- [x] 4.1 `app/clubs/page.tsx`: list my clubs, pending invites with accept/decline, create-club form
- [x] 4.2 `app/clubs/[id]/page.tsx` — club header and settings: name/description (owner-editable), members list (owner can remove), invite-by-username, leave-club (hidden for owner), transfer-ownership, delete-club
- [x] 4.3 Book pipeline UI: propose via existing book-search component; proposed list (owner Start button disabled when a book is in progress; withdraw/remove); in-progress card with Mark-completed (owner); completed list
- [x] 4.4 Discussion UI: composer (body + optional chapter label), chapter-grouped comment rendering, edit/delete on own comments, owner delete-on-any, read-only state when book completed
- [x] 4.5 Add `/clubs` nav entry and en/es i18n strings following existing conventions

## 5. External share UI

- [x] 5.1 `app/share/club/[token]/page.tsx`: read-only club view (name, description, books by status, comments grouped by chapter); 404/closed state for invalid or disabled tokens
- [x] 5.2 External comment form (nickname + body + optional chapter label) rendered only when public view AND external commenting are enabled; submits to the unauthenticated action
- [x] 5.3 Flag external comments visually in both member and public views

## 6. Verification

- [x] 6.1 Walk every `#### Scenario` in `specs/book-clubs/spec.md` against the implementation and confirm each passes (incl. negative cases: non-owner actions rejected, second in-progress rejected, external gates enforced)
- [x] 6.2 `npm run lint`, `npm run build`, run existing `db:smoke`; deploy migration (`db:migrate`) per design.md Migration Plan
