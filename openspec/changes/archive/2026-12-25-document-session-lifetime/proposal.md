## Why

Read Home signs people out after a fixed 7-day cap: Clerk's default maximum session lifetime on the Hobby plan. The desired behavior was a session that survives 30 days of inactivity and slides forward on every use, but the Clerk plan the instances run on fixes the session lifetime at 7 days and rejects custom durations in production (`app:custom_session_duration`, `app:custom_session_inactivity_timeout` are paid-plan features). The lifetime is instance configuration, not application code, so the honest outcome is to keep the 7-day cap, document it in the spec, and leave the 30-day policy ready to apply for whoever upgrades the plan.

## What Changes

- Document the session lifetime in the `accounts` capability: a session lasts up to 7 days and ends earlier on sign-out, instead of the previous unbounded "until sign out" wording.
- Document in the README how session lifetime is configured on the Clerk instance, what the current plan allows, and the exact steps to get a 30-day sliding session.
- Keep `scripts/clerk-session-settings-30-days.json` in the repo as the ready-to-apply policy for a plan that allows custom session durations (inactivity timeout of 30 days, no maximum lifetime).
- Keep the development instance on the same 7-day configuration as production, so both environments behave identically.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `accounts`: the "Signed-in session" requirement states the actual session lifetime (7 days on the current plan) instead of an unbounded promise, and adds the scenario for the session expiring.

## Impact

- Clerk instance configuration: unchanged in both instances (`inactivity_timeout` disabled, `maximum_lifetime` enabled at 604800 s).
- `openspec/specs/accounts/spec.md`: session lifetime requirement rewritten.
- `README.md`: session lifetime section rewritten.
- No application source files, dependencies, database schema, or environment variables change.
