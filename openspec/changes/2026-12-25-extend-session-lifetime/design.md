## Context

Authentication is delegated to Clerk (`@clerk/nextjs` 7.7.6). `proxy.ts` runs `clerkMiddleware` on every non-static request and `app/layout.tsx` calls `auth()`, so the session token is refreshed on the server side for essentially every page view; ClerkJS also refreshes it while a tab is open.

Clerk v7 exposes **no code-level session duration option**. `clerkMiddleware` options and the backend `AuthenticateRequestOptions` carry no `sessionDuration`/`updateAge` field — session lifetime is instance configuration (`session_settings`, owned by the Platform API). Today both instances of the `readhome` application run with `inactivity_timeout` disabled and `maximum_lifetime` enabled at 604800 s (7 days), which is what signs returning readers out.

## Goals / Non-Goals

**Goals:**

- A signed-in person stays signed in for 30 days of inactivity, with the window sliding forward on every use.
- No new application code paths, dependencies, or database state.
- The configuration is scripted and reviewable instead of Dashboard clicks, so it can be re-applied (and rolled back) reproducibly.

**Non-Goals:**

- Replacing Clerk or building an app-level session store.
- Revoking existing sessions (decision: leave them; they keep the 7-day cap until the person signs out and back in).
- Upgrading the Clerk production plan (billing decision taken separately).
- Changing sign-in UX (Clerk v7 has no "stay signed in" checkbox to reconcile).

## Decisions

**1. Express the policy with Clerk's inactivity timeout, not a custom cookie.**

Clerk expires a session after N seconds without activity and refreshes the token on activity, which is exactly "30 days from the last use". A home-grown sliding cookie was rejected: it cannot extend a Clerk session past Clerk's own lifetime, and it would duplicate auth state we do not own.

**2. Disable `maximum_lifetime` instead of setting it to 30 days.**

Clerk requires at least one of the two limits to stay enabled, and the inactivity timeout already satisfies that. Keeping a 30-day maximum would still sign out a continuously active person at day 30, which contradicts "30 days from the last use".

**3. Apply through the Platform API (`clerk config patch`) instead of the Dashboard.**

The patch is a reviewed JSON file in the repo, so applying it to another instance later is one command and the intent is visible in version control. Dashboard clicks are not reproducible or auditable.

**4. Add no refresh/heartbeat code.**

The middleware already runs on every request and ClerkJS keeps refreshing the token while the app is open; an app-level heartbeat would duplicate work Clerk already does.

**5. Ship the production instance on the Hobby cap for now.**

The Hobby plan fixes the lifetime at 7 days and rejects `app:custom_session_duration` / `app:custom_session_inactivity_timeout`. The patch file is committed so the same command applies the moment the plan is upgraded; until then, production keeps today's behavior.

## Risks / Trade-offs

- **Production does not meet the new requirement yet** → the requirement is live on the development instance only; the production patch is one command away and is documented in the README's operational section.
- **Existing sessions keep the old 7-day cap** → accepted by decision; the cap disappears the next time each person signs in.
- **A tab left open keeps the session alive indefinitely** (the token keeps refreshing) → this is the intended meaning of "last use", and explicit sign-out plus Clerk's device revocation still end the session.
- **Browser cookie limits** → Chrome caps cookie `Max-Age` at 400 days; at 30 days this is not a factor, but cookies cleared by the user still end the session early.

## Migration Plan

1. Commit `scripts/clerk-session-settings.json` with the target policy.
2. Apply to the development instance: `clerk config patch --file scripts/clerk-session-settings.json`.
3. Verify: `clerk config pull --keys session_settings` shows `inactivity_timeout` enabled at 2592000 s and `maximum_lifetime` disabled.
4. Production: after the Clerk plan upgrade, run the same command with `--instance prod` and verify with `clerk config pull --instance prod --keys session_settings`.
5. Rollback: patch back to `inactivity_timeout` disabled and `maximum_lifetime` enabled at 604800 s (the previous values), using the same command.

## Open Questions

None.
