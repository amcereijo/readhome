## 1. Session policy configuration

- [x] 1.1 Add `scripts/clerk-session-settings.json` with the target policy: inactivity timeout enabled at 2592000 s (30 days) and no maximum lifetime.
- [x] 1.2 Apply the patch to the development instance: `clerk config patch --file scripts/clerk-session-settings.json`.
- [x] 1.3 Verify the development instance with `clerk config pull --keys session_settings`.
- [ ] 1.4 Apply the same patch to the production instance with `clerk config patch --instance prod --file scripts/clerk-session-settings.json` and verify with `clerk config pull --instance prod --keys session_settings`. Blocked until the Clerk production instance is on a plan that allows `app:custom_session_duration` / `app:custom_session_inactivity_timeout`.

## 2. Documentation

- [x] 2.1 Document the session policy, the apply command, the verification step and the rollback values in the README operational section.
- [x] 2.2 Update the `accounts` capability's "Signed-in session" requirement with the 30-day inactivity window and the sliding renewal scenarios (delta in this change).
