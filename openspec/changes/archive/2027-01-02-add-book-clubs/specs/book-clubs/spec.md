## Purpose

Lets groups of readers form private book clubs: a creator invites other users, members propose books, the owner picks what the club reads, and members discuss the current book with global or chapter-scoped comments. Clubs are private to their members unless the owner opens them to external viewers through a shareable link, optionally letting those viewers comment under a nickname.

## ADDED Requirements

### Requirement: Book club data model
The system SHALL store each book club as a row containing `id`, `name`, `description` (nullable), `ownerId`, visibility settings (public viewing flag, external commenting flag), an optional share token, and `createdAt`. The system SHALL store club membership as rows referencing the club and a user, each with a `joinedAt` timestamp. The system SHALL store club books as rows containing `id`, `clubId`, snapshotted book fields (`title`, `author`, optional cover/metadata), `status` (`proposed`, `in_progress`, or `completed`), `proposedById`, and timestamps. The system SHALL store club comments as rows containing `id`, `clubId`, `bookId`, scope (global or a free-text chapter label), body, author identity (a signed-in member, or an external nickname), moderation flags, and timestamps. Club books SHALL NOT reference or alter any user's personal shelf.

#### Scenario: Club book stores a snapshot
- **WHEN** a member proposes a book to a club
- **THEN** the system stores the title, author, and available metadata captured at proposal time
- **AND** no row is created or modified on any user's personal shelf

#### Scenario: Source data changes later
- **WHEN** book metadata in a user's shelf is edited or deleted after a club book was proposed from similar search data
- **THEN** the club book's snapshotted fields remain unchanged

### Requirement: Create and configure a book club
The system SHALL allow a signed-in user to create a book club with a name and optional description. The creator SHALL become the owner and an accepted member of the club. The system SHALL allow only the owner to rename the club or edit its description. The system SHALL allow only the owner to delete the club, which deletes its memberships, invites, club books, and comments.

#### Scenario: Create a club
- **WHEN** a signed-in user submits a club name (and optional description)
- **THEN** the system creates the club with that user as owner and member
- **AND** the club defaults to private viewing and external commenting disabled

#### Scenario: Non-owner cannot edit settings
- **WHEN** a signed-in member who is not the owner tries to rename the club or change its description
- **THEN** the system MUST NOT change the club
- **AND** the system informs the member that only the owner can edit the club

#### Scenario: Owner deletes the club
- **WHEN** the owner deletes the club
- **THEN** the club and all its memberships, pending invites, club books, and comments are removed

### Requirement: Club invitations and membership
The system SHALL allow only the owner to invite a registered user by username. The system SHALL store each invite with `status` (`pending`, `accepted`, `declined`) and resolve it only when the invitee accepts or declines it. The system MUST NOT create an invite to the club owner, to an existing member, to a username that does not exist, or a duplicate pending invite to the same user. The system SHALL allow only the owner to remove an accepted member, and only the owner to cancel a pending invite. The system SHALL allow any accepted member to leave the club, except the owner, who MUST transfer ownership first.

#### Scenario: Invite a user by username
- **WHEN** the owner invites a registered username
- **THEN** the system creates a pending invite for that user
- **AND** the invitee sees the pending invite in their club invites

#### Scenario: Invitee accepts
- **WHEN** the invitee accepts a pending invite
- **THEN** the invite becomes accepted and the user becomes an accepted member of the club

#### Scenario: Invitee declines
- **WHEN** the invitee declines a pending invite
- **THEN** the invite becomes declined and the user gains no access to the club

#### Scenario: Invite to existing member is rejected
- **WHEN** the owner invites a username that is already an accepted member of the club
- **THEN** the system MUST NOT create an invite
- **AND** the system informs the owner the user is already a member

#### Scenario: Non-owner cannot invite
- **WHEN** an accepted member who is not the owner tries to invite a user
- **THEN** the system MUST NOT create an invite

#### Scenario: Member leaves the club
- **WHEN** an accepted member who is not the owner leaves the club
- **THEN** the system removes their membership
- **AND** their past comments remain visible, attributed to them

#### Scenario: Owner cannot leave
- **WHEN** the current owner tries to leave the club without transferring ownership
- **THEN** the system MUST NOT remove their membership
- **AND** the system informs them ownership must be transferred first

### Requirement: Ownership transfer
The system SHALL allow only the current owner to transfer ownership to an accepted member of the club. After transfer, the new owner gains all owner privileges, and the previous owner SHALL remain in the club as a regular accepted member with no owner privileges. The system MUST NOT allow transferring ownership to a non-member or to a user with only a pending invite.

#### Scenario: Transfer ownership to a member
- **WHEN** the owner transfers ownership to an accepted member
- **THEN** that member becomes the owner
- **AND** the previous owner becomes a regular member

#### Scenario: Transfer to non-member is rejected
- **WHEN** the owner tries to transfer ownership to a user who is not an accepted member of the club
- **THEN** the system MUST NOT change the club's owner

### Requirement: Club book pipeline
The system SHALL allow any accepted member to propose a book to the club via book search. The system SHALL track each club book's status as exactly one of `proposed`, `in_progress`, or `completed`. The system SHALL allow only the owner to move a proposed book to `in_progress`, and only when the club has no other book in progress. The system SHALL allow only the owner to mark the in-progress book as `completed`. The system SHALL allow a book's proposer to withdraw their own proposal, and the owner to remove any proposed book, but only while it is in `proposed` status. Completed and in-progress books SHALL remain visible in the club.

#### Scenario: Member proposes a book
- **WHEN** an accepted member picks a book from search and proposes it to the club
- **THEN** the system creates a club book with `status = proposed`, attributed to that member

#### Scenario: Owner starts a proposed book
- **WHEN** the owner moves a proposed book to `in_progress` and no book is currently in progress
- **THEN** the book's status becomes `in_progress` and its discussion opens

#### Scenario: Starting a second book is rejected
- **WHEN** the owner moves a proposed book to `in_progress` while another book is already in progress
- **THEN** the system MUST NOT change the proposed book's status
- **AND** the system informs the owner the current book must be completed first

#### Scenario: Non-owner cannot change book status
- **WHEN** an accepted member who is not the owner tries to change a club book's status
- **THEN** the system MUST NOT change the status

#### Scenario: Owner completes the current book
- **WHEN** the owner marks the in-progress book as completed
- **THEN** the book's status becomes `completed`
- **AND** its discussion becomes read-only and stays visible in the club

#### Scenario: Proposer withdraws their proposal
- **WHEN** the member who proposed a book removes it while it is still `proposed`
- **THEN** the system deletes that proposed club book

### Requirement: Club discussion comments
While a club book is in progress, the system SHALL allow any accepted member to post a comment scoped either globally to the book or to a chapter. A chapter-scoped comment SHALL carry a free-text chapter label supplied by the commenter; the system SHALL NOT require the chapter label to come from a predefined list. The system MUST NOT accept new member comments on proposed or completed books. The system SHALL allow a commenter to edit or delete their own comments. The system SHALL allow only the owner to delete any comment in the club, including comments made by external viewers. A comment body MUST NOT be empty.

#### Scenario: Post a global comment
- **WHEN** an accepted member posts a comment on the in-progress book without a chapter label
- **THEN** the comment is stored as global and shown in the book's discussion

#### Scenario: Post a chapter-scoped comment
- **WHEN** an accepted member posts a comment with a chapter label such as "Chapter 3"
- **THEN** the comment is stored with that label and grouped under the chapter in the discussion

#### Scenario: Commenting on a completed book is rejected
- **WHEN** an accepted member tries to post a new comment on a completed book
- **THEN** the system MUST NOT create the comment
- **AND** the discussion remains readable

#### Scenario: Edit own comment
- **WHEN** a member edits their own comment
- **THEN** the system stores the updated body for that comment

#### Scenario: Cannot edit another member's comment
- **WHEN** a member tries to edit a comment written by someone else and is not the club owner
- **THEN** the system MUST NOT change the comment

#### Scenario: Owner moderates
- **WHEN** the owner deletes any comment in the club
- **THEN** the comment is removed from the discussion for everyone

### Requirement: Private by default with opt-in public viewing
The system SHALL treat every club as private by default: only accepted members (including the owner) can view the club, its books, and its comments. The system SHALL allow only the owner to enable public viewing, which generates a shareable link containing an unguessable token. Anyone presenting a valid link SHALL be able to view the club's name, description, books, and comments without an account. The system SHALL allow only the owner to disable public viewing or regenerate the link; doing either SHALL invalidate the previous token immediately.

#### Scenario: Private club is hidden from non-members
- **WHEN** a signed-in user who is not a member of a private club, or an unauthenticated visitor, tries to view the club
- **THEN** the system MUST NOT show the club's books or comments

#### Scenario: Enable public viewing
- **WHEN** the owner enables public viewing
- **THEN** the system creates a shareable link
- **AND** anyone opening the link sees the club in read-only form without signing in

#### Scenario: Disable public viewing
- **WHEN** the owner disables public viewing
- **THEN** the shareable link stops working
- **AND** the club is private again

#### Scenario: Regenerate the link
- **WHEN** the owner regenerates the shareable link
- **THEN** the old link stops working and the new link works

### Requirement: External commenting with nickname
The system SHALL allow external commenting only when public viewing is enabled AND the owner has separately enabled external commenting. When both are enabled, the system SHALL let an external viewer post a comment on the in-progress book by supplying a display nickname and a comment body, without creating an account. The system SHALL attribute the comment to the nickname, flag it as external, and MUST NOT let external viewers edit or delete comments. The system MUST NOT accept external comments when either public viewing or external commenting is disabled. External viewers SHALL follow the same scope rules as members (global or chapter label) and the in-progress-only discussion window.

#### Scenario: External viewer comments with a nickname
- **WHEN** an external viewer with the valid share link supplies a nickname and body on the in-progress book and external commenting is enabled
- **THEN** the system creates the comment, attributed to the nickname and flagged as external
- **AND** it appears in the club discussion for members and external viewers

#### Scenario: External commenting requires public viewing
- **WHEN** the owner tries to enable external commenting while public viewing is disabled
- **THEN** the system MUST NOT enable external commenting
- **AND** the system informs the owner public viewing must be enabled first

#### Scenario: Comment rejected when external commenting is off
- **WHEN** an external viewer tries to comment while external commenting is disabled
- **THEN** the system MUST NOT create the comment

#### Scenario: Owner deletes an external comment
- **WHEN** the owner deletes an external comment
- **THEN** the comment is removed from the discussion for everyone

#### Scenario: External commenter cannot edit
- **WHEN** an external viewer tries to edit or delete an existing comment
- **THEN** the system MUST NOT change or remove the comment
