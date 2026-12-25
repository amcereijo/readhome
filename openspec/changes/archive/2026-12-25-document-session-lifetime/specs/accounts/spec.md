## REMOVED Requirements

### Requirement: Signed-in session
**Reason**: It promised a 30-day inactivity window that slides forward on activity, which the current Clerk plan does not allow in production — the plan fixes the session lifetime at 7 days.
**Migration**: Replaced by the "Session lifetime" requirement, which states the effective 7-day lifetime and points at the configuration that enables the 30-day policy on a plan that allows it.

## ADDED Requirements

### Requirement: Session lifetime
The system SHALL keep a signed-in person authenticated across requests until they sign out or until the session lifetime configured on the authentication instance expires. With the plan the instances currently run, a session lasts up to 7 days, so a person who has not used the app for 7 days is asked to sign in again.

#### Scenario: Signed-in person stays signed in
- **WHEN** a signed-in person returns to the app within the session lifetime
- **THEN** the system treats them as authenticated without requiring signup again

#### Scenario: Session expires after the configured lifetime
- **WHEN** a signed-in person has not used the app for 7 days
- **THEN** the system ends the session
- **AND** subsequent requests treat them as unauthenticated

#### Scenario: Sign out
- **WHEN** a signed-in person signs out
- **THEN** the system ends the session
- **AND** subsequent requests treat them as unauthenticated
