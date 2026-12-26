## 1. Database schema

- [x] 1.1 Add `public_recap_token` (text, nullable, unique index) and `public_recap_enabled` (text, notNull, default `"0"`) to the `users` table in `lib/db/schema.ts`
- [x] 1.2 Run `npm run db:generate` to produce the Drizzle migration and apply it with `npm run db:migrate`
- [x] 1.3 Extend `AppUser` in `lib/types.ts` with `publicRecapToken: string | null` and `publicRecapEnabled: boolean`, and map the new columns in `lib/users.ts` row mapping

## 2. Lib helpers

- [x] 2.1 Add `mintPublicRecapToken`, `rotatePublicRecapToken`, and `disablePublicRecap` to `lib/users.ts`, mirroring the shelf helpers (UUID token, `"0"/"1"` flag, rotate keeps the enabled flag)
- [x] 2.2 Add `listBooksFinishedInYear(ownerId, year)` to `lib/statistics.ts`: reuse the `finishedAt` `YYYY-` prefix logic, include only `status = 'read'`, sort by `finishedAt` descending
- [x] 2.3 Add `getPublicRecapByToken(token, year)` to `lib/users.ts`: resolve the owner row on token match + enabled flag (return `null` otherwise) and return the owner identity plus `listBooksFinishedInYear` results for the requested year

## 3. Public recap route

- [x] 3.1 Create `app/share/recap/[token]/[year]/page.tsx`: await params, validate the year segment (`^\d{4}$`, integer parse, `notFound()` on failure), call `getPublicRecapByToken` (`notFound()` on `null`), load locale via `getDictionaryForLocale`, and detect the visitor session via `auth()` for the CTA flag — all without requiring authentication
- [x] 3.2 Create `app/components/public-recap-view.tsx`: year heading + localized book count, entry list reusing `BookCover`, per-entry fields (title; author, synopsis from `metadata.description`, started/finished dates, and note only when present), localized empty state, and the `/sign-up` CTA for signed-out visitors; render no other `metadata` keys and no mutation UI
- [x] 3.3 Verify manually: valid token + year renders; disabled sharing, unknown token, and malformed year each 404; `/share/[token]` still resolves normally (static `recap` segment precedence)

## 4. Owner share control on /stats

- [x] 4.1 Add recap server actions in `app/actions/recap.ts`: `getMyRecapForYearAction(year)`, `mintRecapTokenAction(year)`, `rotateRecapTokenAction(year)`, and `disableRecapAction()` — all using `requireAppUser()` and `revalidatePath("/stats")`
- [x] 4.2 Create dedicated recap page `app/stats/recap/page.tsx` and client `app/stats/recap/components/recap-page-client.tsx`: page renders a full-width recap preview via `PublicRecapView`, includes a year selector, and exposes create/rotate/disable plus copy for the public link
- [x] 4.3 Add a `View my yearly recap` link on `app/stats/page.tsx` next to the period selector, owner-only, that navigates to `/stats/recap`
- [x] 4.4 Implement default year logic in `lib/statistics.ts` (`defaultRecapYear`) and use it in the recap page and `/stats` page

## 5. Internationalization

- [x] 5.1 Add a `recap` section to `lib/i18n/en.json` covering the `View my yearly recap` button, panel title/description, year selector labels, public-link actions (create/rotate/disable/copy), page labels (year heading with username, count, date/synopsis/note labels), empty state, notice, and sign-up CTA
- [x] 5.2 Add the Spanish translations to `lib/i18n/es.json` (`Ver mi resumen anual`, `Tu resumen anual`, etc.) and ensure `lib/i18n/dictionaries.ts` types the new section

## 6. Verification

- [x] 6.1 Exercise the full owner flow: open panel from `View my yearly recap` → preview shows default year → change year and confirm preview updates → create link → copy link → rotate (old URLs 404) → disable (all recap URLs 404, re-enable mints a fresh token)
- [x] 6.2 Confirm independence: disabling recap leaves `/share/<shelf-token>` working, and rotating the shelf token leaves recap URLs working
- [x] 6.3 Confirm content rules on the public page and the preview panel: only `read` books with `finishedAt` inside the year; `read` books without `finishedAt` absent; newest-first order; year with zero books shows the localized empty state (not a 404); no `metadata` beyond `description` and no action controls rendered
- [x] 6.4 Confirm auth, locale, and default-year behavior: signed-out visitor reaches the public page (no `/sign-in` redirect) and sees the CTA; signed-in visitor does not; default year is previous year in Jan/Feb and current year otherwise; both locales render correct strings
- [x] 6.5 Run `npm run lint` and `npm run build`
