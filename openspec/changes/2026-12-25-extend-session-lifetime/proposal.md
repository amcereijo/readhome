## Why

Read Home signs people out after a fixed 7-day cap (Clerk's default maximum session lifetime), even for readers who came back the day before. A book shelf is a returning-use product, so the session should follow actual usage instead of a hard calendar limit: keep people signed in for 30 days, and slide that window forward every time they use the app.

## What Changes

- Configure the Clerk instance session policy with an **inactivity timeout of 30 days** (2,592,000 s) and **no maximum lifetime**, so a session survives 30 days of inactivity and every authenticated request refreshes the token that resets that window.
- Signing out still ends the session immediately; only inactivity (or an explicit sign-out) ends it.
- Apply the policy to the development instance now. The production instance is on the Clerk Hobby plan, which fixes the lifetime at 7 days and rejects `app:custom_session_duration` / `app:custom_session_inactivity_timeout`, so production stays at 7 days until the plan is upgraded — the same patch is reused then.
- No application code changes: the session cookie, `clerkMiddleware` and Clerk's token refresh loop already produce the sliding window.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: the "Signed-in session" requirement gains an explicit inactivity window (30 days) and sliding renewal on activity instead of an unbounded "until sign out" promise.

## Impact

- Clerk instance configuration (`session_settings`) for the `readhome` application: development instance changed, production instance blocked by the current plan.
- `openspec/specs/accounts/spec.md`: session lifetime requirement updated.
- No application source files, dependencies, database schema, or environment variables change.
