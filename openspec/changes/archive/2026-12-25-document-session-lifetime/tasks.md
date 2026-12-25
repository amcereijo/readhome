## 1. Session lifetime configuration

- [x] 1.1 Keep `scripts/clerk-session-settings-30-days.json` in the repo with the 30-day sliding policy (inactivity timeout enabled at 2592000 s, maximum lifetime disabled), ready to apply on a plan that allows custom session durations.
- [x] 1.2 Verify both instances run `inactivity_timeout` disabled and `maximum_lifetime` enabled at 604800 s (7 days), and leave the development instance aligned with production.
- [x] 1.3 Confirm with the Clerk API that the 30-day policy is rejected on the production instance (`unsupported_subscription_plan_features`) and that the limit comes from the plan, not from the configuration.

## 2. Documentation

- [x] 2.1 Rewrite the README session lifetime section: the effective 7-day cap, the plan constraint, and the exact steps to apply the 30-day policy.
- [x] 2.2 Update the `accounts` capability's "Signed-in session" requirement with the actual lifetime and the session-expiry scenario (delta in this change).
