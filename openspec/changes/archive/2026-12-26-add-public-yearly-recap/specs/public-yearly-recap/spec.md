## Purpose

Lets the owner share a public, token-gated "yearly recap" page listing every book they finished in a chosen year — with synopsis, dates, and their own comments — minted from the Statistics page and controlled through an independent token they can rotate or disable at any time.

## ADDED Requirements

### Requirement: Owner navigates to a dedicated recap page from the Statistics page

The system SHALL provide a `View my yearly recap` control on the statistics page (`/stats`). The control SHALL be visible only to the owner and SHALL NOT be rendered to any other viewer. Activating the control SHALL navigate the owner to a dedicated recap page at `/stats/recap` that shows the owner&apos;s recap for a selected year, lets the owner pick a different year, and offers a way to create, rotate, disable, and copy the public recap link. Minting creates an unguessable token (UUID) on the owner&apos;s `users` row, separate from the shelf share token, and enables recap sharing. The system SHALL display, in a copyable form, the resulting public recap URL for the year selected on the recap page.

#### Scenario: Owner navigates to the recap page

- **WHEN** the owner opens the statistics page
- **THEN** the `View my yearly recap` control is rendered
- **WHEN** the owner activates the control
- **THEN** the system navigates to `/stats/recap`
- **AND** the recap page shows the recap for the default selected year
- **AND** the page offers a way to create or copy the public link for that year

#### Scenario: Owner mints the recap link from the recap page

- **WHEN** the owner activates `Create public link` on the recap page while the year `2025` is selected
- **THEN** the system stores a UUID recap token on the owner&apos;s row and marks recap sharing enabled
- **AND** the page shows the public recap URL for the year `2025` in a copyable form
- **AND** the system surfaces a localized notice that anyone with the link can view the recap

#### Scenario: Non-owner never sees the control

- **WHEN** any visitor who is not the owner views any page
- **THEN** the `View my yearly recap` control is not rendered
- **AND** the owner-only `/stats/recap` route is not reachable by non-owners through the navigation

### Requirement: Public recap URL resolves to a read-only yearly recap view

The system SHALL resolve a public recap URL containing a recap token and a four-digit year to the owner&apos;s recap for that year when the token matches a row whose recap sharing flag is enabled. The page SHALL be reachable without authentication. The system SHALL NOT resolve the route and SHALL return a not-found response when the token does not exist, when recap sharing has been disabled, or when the year segment is not a valid four-digit year.

#### Scenario: Valid token and year shows the recap

- **WHEN** a visitor opens a recap URL with a valid token and the year `2025`
- **AND** the owner has recap sharing enabled
- **THEN** the system renders the owner&apos;s recap for the year `2025`
- **AND** no authentication is required

#### Scenario: Disabled recap sharing yields a 404

- **WHEN** a visitor opens a recap URL and the owner has disabled recap sharing
- **THEN** the system returns a not-found response

#### Scenario: Unknown token yields a 404

- **WHEN** a visitor opens a recap URL with a token that does not exist
- **THEN** the system returns a not-found response

#### Scenario: Invalid year segment yields a 404

- **WHEN** a visitor opens a recap URL whose year segment is not a valid four-digit year
- **THEN** the system returns a not-found response

### Requirement: Owner can rotate the recap token

The system SHALL let the owner rotate their recap token. Rotation SHALL replace the stored recap token with a new UUID and SHALL leave recap sharing enabled. Any prior recap URL that used the old token SHALL stop resolving and SHALL return a not-found response immediately after rotation.

#### Scenario: Owner rotates the recap link

- **WHEN** the owner activates `Rotate link` while recap sharing is enabled
- **THEN** the system replaces the stored recap token with a new UUID
- **AND** recap sharing remains enabled
- **AND** the system shows the new public recap URL
- **AND** every previously shared recap URL no longer resolves

### Requirement: Owner can disable recap sharing

The system SHALL let the owner disable recap sharing. Disabling SHALL mark recap sharing disabled on the owner&apos;s row and SHALL clear the stored recap token. While disabled, every previously shared recap URL SHALL return a not-found response. The owner&apos;s shelf, statistics, and every other view SHALL remain unchanged. Re-enabling SHALL mint a new UUID token.

#### Scenario: Owner disables recap sharing

- **WHEN** the owner disables recap sharing while it is enabled
- **THEN** the system clears the stored recap token and marks recap sharing disabled
- **AND** every previously shared recap URL returns a not-found response
- **AND** the recap share control no longer renders the on-indicator

#### Scenario: Owner re-enables recap sharing

- **WHEN** the owner activates `Create recap link` while recap sharing is disabled
- **THEN** the system mints a new UUID recap token and marks recap sharing enabled
- **AND** the system shows the new public recap URL

### Requirement: Recap sharing is independent from shelf sharing

The recap share token and its enabled flag SHALL be stored and managed independently of the existing shelf share token and flag. Minting, rotating, or disabling the recap link SHALL NOT change the shelf share token, its enabled flag, or the resolution of any shelf share URL, and vice versa.

#### Scenario: Disabling recap sharing leaves the shelf link working

- **WHEN** the owner has both shelf sharing and recap sharing enabled
- **AND** the owner disables recap sharing
- **THEN** the shelf share URL still resolves to the public shelf
- **AND** every recap URL returns a not-found response

#### Scenario: Rotating the shelf token leaves recap links working

- **WHEN** the owner has both shelf sharing and recap sharing enabled
- **AND** the owner rotates their shelf share token
- **THEN** every recap URL still resolves to the yearly recap view

### Requirement: Recap preview panel opens with the recent reading year as default and lets the owner select a year

The recap preview panel SHALL open with a default year. The default year SHALL be the previous calendar year when the current month is January or February, and SHALL be the current calendar year when the current month is March or later. The panel SHALL let the owner select any year from the list of years in which the owner has finished books, plus the default year. When the owner selects a different year, the panel SHALL update the preview and the copyable public URL to target the selected year.

#### Scenario: Default year is the previous year in January or February

- **WHEN** the current date is in January or February of `2026`
- **AND** the owner opens the recap preview panel
- **THEN** the default selected year is `2025`

#### Scenario: Default year is the current year from March onwards

- **WHEN** the current date is in December of `2026`
- **AND** the owner opens the recap preview panel
- **THEN** the default selected year is `2026`

#### Scenario: Owner switches the year in the preview panel

- **WHEN** the owner opens the recap preview panel with the default year `2026` selected
- **AND** the owner selects the year `2025` from the year selector
- **THEN** the preview updates to show the books finished in `2025`
- **AND** the copyable public URL shown in the panel targets the year `2025`

### Requirement: Recap page lists every book finished in the selected year

The recap page SHALL list exactly the books whose status is `read` AND whose `finishedAt` date falls inside the selected year. Books in any other status, and books in status `read` without a `finishedAt`, SHALL NOT be listed. Books SHALL be sorted by `finishedAt`, newest first. The page SHALL display the selected year as its heading together with a localized count of the listed books. A year with zero finished books SHALL render a localized empty-state message and SHALL NOT return a not-found response.

#### Scenario: Only books finished in the year are listed

- **WHEN** the owner has two books with `status = 'read'`, one with `finishedAt` in `2025` and one with `finishedAt` in `2024`, plus a book with status `reading`
- **AND** a visitor opens the recap URL for the year `2025`
- **THEN** only the book finished in `2025` is listed
- **AND** the book finished in `2024` and the `reading` book do not appear

#### Scenario: Read book without a finish date is never listed

- **WHEN** the owner has a book with `status = 'read'` and `finishedAt` null
- **THEN** that book does not appear on any yearly recap page

#### Scenario: Books sort newest first

- **WHEN** the recap for a year lists books finished in `March` and in `November` of that year
- **THEN** the book finished in `November` appears before the book finished in `March`

#### Scenario: Year with no finished books renders an empty state

- **WHEN** a visitor opens a valid recap URL for a year in which the owner finished zero books
- **THEN** the page renders a localized empty-state message
- **AND** the system does NOT return a not-found response
- **AND** no books are listed

### Requirement: Recap entry shows cover, title, author, synopsis, dates, and note

Each recap entry SHALL display, in the active locale: the cover thumbnail (or the localized cover placeholder when no cover URL is set); the title; the author when present; the synopsis when present; the started date when present; the finished date; and the owner&apos;s note when present. Only `metadata.description` MAY be surfaced as the synopsis; every other `metadata` key SHALL NOT be rendered. Optional fields SHALL be omitted when absent.

#### Scenario: Full fields when present

- **WHEN** a recap entry has a title, an author, a synopsis, both dates, a note, and a cover URL
- **THEN** the entry renders all of those fields, each labeled in the active locale

#### Scenario: Optional fields are hidden when absent

- **WHEN** a recap entry has no author, no synopsis, no started date, and no note
- **THEN** those fields are not rendered
- **AND** the title, cover placeholder, and finished date still render

#### Scenario: Metadata other than the synopsis is never shown

- **WHEN** a recap entry has values stored under `metadata` beyond `description`
- **THEN** none of those keys or values are rendered

### Requirement: Recap page is read-only and hides owner actions

The recap page SHALL NOT render any owner-only or friend-only actions (change status, edit, delete, recommend, add to my shelf, share controls, sort or view-mode toggles). No button, link, or form on the page SHALL mutate the owner&apos;s account, the listed books, or the visitor&apos;s account.

#### Scenario: No mutation actions on the recap view

- **WHEN** a visitor views any entry on a recap page
- **THEN** no button, link, or form on that entry can change a book, the owner&apos;s account, or the visitor&apos;s account

### Requirement: Recap page shows a sign-up call to action for signed-out visitors

When the visitor viewing the recap page is not signed in, the page SHALL display a localized call to action inviting them to sign up. The call to action SHALL link to `/sign-up`. Signed-in visitors SHALL NOT see this call to action.

#### Scenario: Signed-out visitor sees the call to action

- **WHEN** a visitor who is not signed in opens a valid recap URL
- **THEN** the page renders a localized sign-up prompt that links to `/sign-up`

#### Scenario: Signed-in visitor does not see the call to action

- **WHEN** a visitor who is signed in opens a valid recap URL
- **THEN** the page does not render the sign-up prompt

### Requirement: Recap page and share control are localized

The recap page and the owner&apos;s recap share control SHALL render every label, button, date, count, call to action, and notice in the active locale. The recap route SHALL respect the same locale resolution as the rest of the app.

#### Scenario: Locale propagates to the recap page

- **WHEN** a visitor opens a valid recap URL with a locale preference of `es`
- **THEN** every visible string on the page is rendered in Spanish

#### Scenario: Owner control is localized

- **WHEN** the owner opens the statistics page with a locale preference of `es`
- **THEN** every visible string in the recap share control is rendered in Spanish

### Requirement: Recap route is reachable without authentication

The system SHALL treat the recap route as a public route. Visiting it SHALL NOT trigger a sign-in redirect, regardless of whether the visitor is signed in, signed out, or has a Clerk session cookie.

#### Scenario: Signed-out visitor reaches the recap page

- **WHEN** a visitor who is not signed in opens a valid recap URL
- **THEN** the system renders the recap page without redirecting to `/sign-in`

#### Scenario: Signed-in visitor reaches the recap page

- **WHEN** a visitor who is signed in opens a valid recap URL
- **THEN** the system renders the recap page without redirecting

### Requirement: Statistics page exposes the recap share control without changing existing metrics

The statistics page SHALL render the recap share control for the owner alongside the existing metrics. Rendering the control SHALL NOT change any statistic, the period selector behavior, or any existing element of the page.

#### Scenario: Metrics are unchanged by the control

- **WHEN** the owner opens the statistics page for a period with finished books
- **THEN** every metric, warning, and the period selector render exactly as before
- **AND** the recap share control is rendered for the owner
