## Context

Authentication is delegated to Clerk (`@clerk/nextjs` 7.7.6). `proxy.ts` runs `clerkMiddleware` on every non-static request and `app/layout.tsx` calls `auth()`, so the session token is refreshed on the server side for essentially every page view; ClerkJS also refreshes it while a tab is open.

Clerk v7 exposes **no code-level session duration option**: neither `clerkMiddleware` options nor the backend `AuthenticateRequestOptions` carry a `sessionDuration`/`updateAge` field. Session lifetime is instance configuration (`session_settings`, owned by the Platform API) and is expressed as two independent limits:

- **Inactivity timeout** — expires the session after N seconds without activity; the window slides forward on every refresh, so it measures time since last use.
- **Maximum lifetime** — expires the session regardless of activity.

Both instances of the `readhome` application run on the Hobby plan, which fixes the maximum lifetime at 7 days and rejects `app:custom_session_duration` / `app:custom_session_inactivity_timeout` in production. The 7-day cap is enforced by Clerk server-side and the token refresh respects it, so no client-side cookie or application code can stretch a session beyond it.

## Goals / Non-Goals

**Goals:**

- The spec and the README describe the session lifetime the product actually has.
- A reader knows exactly what to do to get a 30-day sliding session, with a ready-to-apply configuration file.
- Development and production behave identically.

**Non-Goals:**

- Replacing Clerk or building an app-level session store.
- Revoking existing sessions (they keep the lifetime they were created with either way).
- Upgrading the Clerk plan (billing decision, out of scope).
- Changing sign-in UX.

## Decisions

**1. Keep the 7-day maximum lifetime and disable nothing that the plan controls.**

The Hobby plan fixes the lifetime, so the only choice was between leaving the default and pointing the app at a different auth provider. Replacing Clerk would mean rebuilding signup, sign-in, verification, session refresh and password reset, and re-keying the `users` table away from `clerk_id` — a large, risky change to buy a longer session on a free plan. Rejected for now; the 30-day policy is kept ready to apply instead.

**2. Describe the lifetime as an instance setting, and document the 30-day policy as a configuration step.**

The session lifetime is not a property of the codebase, so the spec states the effective behavior (up to 7 days, ending earlier on sign-out) and the README documents how to change it. `scripts/clerk-session-settings-30-days.json` holds the exact patch for a plan that allows it: `inactivity_timeout` enabled at 2592000 s and `maximum_lifetime` disabled, which is what produces the sliding "30 days from last use" window.

**3. Keep the development instance on the same configuration as production.**

The development instance accepts paid-plan features for free, so it could run a 30-day window while production runs 7. That divergence made the spec ambiguous and would have hidden environment differences during testing, so the development instance was returned to the production configuration.

**4. Add no refresh/heartbeat code.**

The middleware already runs on every request and ClerkJS keeps refreshing the token while the app is open; an app-level heartbeat would duplicate work Clerk already does.

## Risks / Trade-offs

- **A reader has to sign in again every 7 days** → sign-in is by email code or password; no OAuth connection is configured on the production instance, so the re-login is a one-time code sent by email.
- **The 30-day behavior stays unverified in production** → it is verified only by the configuration schema and the development instance; the first application after a plan upgrade is the real test.
- **Session lifetime changes never affect existing sessions** → a person keeps the lifetime their session was created with, so a change only reaches people at their next sign-in.

## Migration Plan

1. Commit `scripts/clerk-session-settings-30-days.json` with the 30-day policy.
2. Keep both instances on `inactivity_timeout` disabled and `maximum_lifetime` enabled at 604800 s.
3. To get 30-day sessions later: upgrade the Clerk plan, then run
   `clerk config patch --instance prod --file scripts/clerk-session-settings-30-days.json`
   and verify with `clerk config pull --instance prod --keys session_settings`.
4. Rollback for that step: patch `inactivity_timeout` back to `{ "enabled": false, "duration_seconds": 0 }` and `maximum_lifetime` back to `{ "enabled": true, "duration_seconds": 604800 }`.

## Open Questions

None.
