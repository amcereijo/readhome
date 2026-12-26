## Why

The Statistics page already shows the owner how many books they finished in a given year, but there is no way to share that year's reading with anyone. Owners want a public, link-shareable "yearly recap" page — a compilation of every book finished in a chosen year, with synopsis, dates, and their own comments — that they can send to friends or post anywhere, without exposing their whole shelf or requiring visitors to have an account.

## What Changes

- Add an owner-only `Share recap` control on the Statistics page (`/stats`), anchored to the currently selected year, that mints, rotates, and disables a **new, independent recap share token** (separate from the existing shelf share token) and displays the resulting public URL for the selected year.
- Add a new public route (under the already-public `/share(.*)` tree, exact path decided in design) that resolves `<recap-token>/<year>` to a read-only page listing every book the owner finished that year — status `read` with `finishedAt` inside the year — sorted by finish date.
- Each public recap entry shows: cover (or localized placeholder), title, author when present, synopsis (`metadata.description`) when present, started/finished dates when present, and the owner's note ("my comments") when present.
- The recap link is controlled independently from the shelf share link: minting, rotating, or disabling one never affects the other; disabling the recap link makes all recap URLs 404 without touching the shelf.
- The public recap page is reachable without authentication, localized in the active locale, hides `metadata` other than the synopsis, renders no mutation actions, and shows a sign-up call to action to signed-out visitors.

## Capabilities

### New Capabilities

- `public-yearly-recap`: Owner-controlled, token-gated public page that lists the books finished in a chosen year (cover, title, author, synopsis, dates, note), minted from the Statistics page with independent rotate/disable, reachable without authentication and fully localized.

### Modified Capabilities

<!-- None: existing requirements in `book-statistics` and `public-shelf-share` do not change; the new share control and route are net-new behavior owned by the new capability. -->

## Impact

- **Database**: two new columns on `users` (recap token + enabled flag), mirroring `public_shelf_token` / `public_shelf_enabled`; new Drizzle migration.
- **Backend/lib**: `lib/users.ts` gains recap token helpers (mint, rotate, disable, resolve) analogous to the shelf ones; year-filtered finished-book listing reuses the period logic from `lib/statistics.ts`.
- **Routes/UI**: new public recap route and view component; new share-recap control on `app/stats/page.tsx`. No `proxy.ts` change expected if the route lives under `/share(.*)` (to be confirmed in design).
- **i18n**: new dictionary keys in all locales for the control, popover, page labels, empty state, and sign-up CTA.
- **No breaking changes**: existing `/share/[token]` behavior, the shelf share token, and all `/stats` metrics remain unchanged.
