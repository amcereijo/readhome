## Context

ReadHome is a Next.js 16 + Drizzle/Turso app. Two existing capabilities define the patterns this change follows (see proposal.md — Why for motivation):

- `public-shelf-share`: `/share/[token]` resolves a UUID token stored as `users.public_shelf_token` / `users.public_shelf_enabled` (text `"0"/"1"` columns) to a read-only public view. The owner manages it through `share-shelf-popover.tsx` + `share-shelf-panel.tsx` backed by server actions in `app/actions/sharing.ts`, which build absolute URLs from `x-forwarded-host`/`host` headers. `proxy.ts` already whitelists `/share(.*)` as a public route.
- `book-statistics`: `/stats` (owner-only) reads `year`/`month` from `searchParams` via `parsePeriod` and aggregates books with `status = 'read'` and `finishedAt` matching the `YYYY-` prefix (`lib/statistics.ts`). The year selector is already URL-driven, which the share control can read directly.

Synopsis lives in `metadata.description` (populated from Google Books); owner comments live in `note`; covers are exposed through the existing `BookCover` component with its localized placeholder.

## Goals / Non-Goals

**Goals:**

- One independent recap token per user, controlled from `/stats`, covering any year via the URL.
- Public route that renders a localized, read-only list of books finished in the requested year.
- Zero changes to existing shelf sharing, stats metrics, and auth gating of private routes.

**Non-Goals:**

- Per-year tokens or restricting which years a valid token can resolve (one token covers all years).
- Including books not finished in the year (no `reading`, `to-read`, or `abandoned` entries).
- Editing or annotating the recap from the public page (read-only; the note shown is the existing per-book `note`).
- OG-image/social-card generation or a downloadable format (e.g. PDF/image export).

## Decisions

### 1. Route: `/share/recap/[token]/[year]`

The recap page lives at `app/share/recap/[token]/[year]/page.tsx`, inside the `/share(.*)` tree that `proxy.ts` already treats as public — no auth-middleware change. Next.js gives the static `recap` segment precedence over the sibling dynamic `[token]` segment, so there is no collision with `/share/[token]`; additionally, `recap` can never be a valid UUID, so even a stray match against the shelf route would 404.

- *Alternative:* top-level `/recap/[token]/[year]`. Rejected: it would require a new public-route entry in `proxy.ts` and splits the "public share" surface across two roots for no gain.

### 2. Year travels in the URL; one token covers all years

The token identifies the owner and gates access; the year segment selects the compilation. The stats control simply appends the currently selected year when presenting the copyable URL, so the owner can share 2024 and 2025 links without extra management UI. Validation is `^\d{4}$` + integer parse; anything else renders `notFound()`.

- *Alternative:* mint one token per year. Rejected: more columns/state, a more complex management UI, and no meaningful privacy gain — the token model already assumes "anyone with the link".

### 3. Storage mirrors the shelf columns

Add `public_recap_token` (text, nullable, unique index) and `public_recap_enabled` (text, `notNull`, default `"0"`) to `users`, matching the existing `public_shelf_token` / `public_shelf_enabled` representation (text booleans). `AppUser` gains `publicRecapToken` / `publicRecapEnabled`. A single additive Drizzle migration ships both columns; no backfill is needed (new columns default to disabled).

- *Alternative:* one shared token with per-feature flags. Rejected: it couples revocation (disabling recap would kill the shelf link), which the owner explicitly did not want.

### 4. Lib helpers mirror the shelf ones

`lib/users.ts` gains `mintPublicRecapToken`, `rotatePublicRecapToken`, `disablePublicRecap`, and `getPublicRecapByToken(token, year)` — the latter resolves the owner row (token match + enabled) and loads the year's books. Book filtering goes into `lib/statistics.ts` as `listBooksFinishedInYear(ownerId, year)`, reusing the `finishedAt` `YYYY-` prefix logic from `getReadingStats` and sorting by `finishedAt` descending. Sharing the filter between stats and recap keeps "what counts as finished in a year" defined once.

### 5. Server actions extend `app/actions/sharing.ts`

Add `mintRecapTokenAction`, `rotateRecapTokenAction`, and `disableRecapAction`, following the existing actions: `requireAppUser()` → lib call → `revalidatePath("/stats")` → return the absolute URL built from request headers (`buildShareUrl` generalizes to accept a path, or a sibling `buildRecapUrl(token, year)` is added).

### 6. UI: popover on `/stats`, new public view component

- Owner side: a new dedicated page at `/stats/recap` reached from a `View my yearly recap` link on `/stats`. The page is a server component that loads the default-year snapshot and renders a client component (`recap-page-client.tsx`) for interactivity. The client component renders the full-width `PublicRecapView`, a year selector, and a share card to create/rotate/disable and copy the public link. The default year is the previous calendar year in January/February and the current calendar year from March onward; `availableYears` from `listFinishedYears` populates the selector.
- Public side: new `public-recap-view.tsx` (year heading + localized count + entry list + empty state + sign-up CTA), reusing `BookCover` and the dictionary-driven labeled-field pattern of `public-shelf-view.tsx`. Fields per entry: cover, title, author, synopsis (`metadata.description` only), started/finished dates, note — everything else in `metadata` stays private.

### 7. i18n follows the existing dictionary split

Add a `recap` section to `lib/i18n/en.json` and `es.json` (typed through `dictionaries.ts`) covering the popover, panel, page labels, empty state, and CTA, the same way `share.*` is structured today.

## Risks / Trade-offs

- [The token gates every year at once: anyone with the link can enumerate years by editing the URL] → Accepted; documented in the panel notice ("anyone with the link can view your yearly recaps"). Rotation revokes all years in one step, matching the shelf link's exposure model.
- [Books imported without `metadata.description` render without synopsis] → Same graceful-degradation pattern as the shelf view (field omitted); nothing to fix in this change.
- [Route precedence regression if `/share/[token]` handling changes in a Next upgrade] → The static `recap` segment can never be a UUID, so worst case it 404s on the shelf route; add a smoke check for `/share/recap/<uuid>/<year>` when the page is built.
- [Stats page is owner-only while the popover needs client interactivity] → Follows the shelf popover pattern: server component passes `enabled`/`token` down to a client popover; no new auth surface.

## Migration Plan

1. Add the two `users` columns via `drizzle-kit generate` + `db:migrate` (additive, default `"0"`; existing rows become "recap disabled").
2. Ship lib helpers, actions, popover, and the public route behind the new columns.
3. Rollback: revert the deploy; the columns are inert if unused, and can be dropped in a later migration if desired.
