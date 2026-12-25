## MODIFIED Requirements

### Requirement: Signed-in session
The system SHALL keep a signed-in person authenticated across requests until they sign out or until the session expires after 30 days of inactivity. The system SHALL extend the inactivity window on every authenticated use, so the 30 days are counted from the person's last activity, and SHALL NOT impose a separate maximum lifetime on a session that keeps being used.

#### Scenario: Signed-in person stays signed in
- **WHEN** a signed-in person returns to the app in the same session
- **THEN** the system treats them as authenticated without requiring signup again

#### Scenario: Activity extends the session
- **WHEN** a signed-in person uses the app and comes back later
- **THEN** the system treats them as authenticated as long as the gap is under 30 days
- **AND** the system restarts the 30-day window from that last use

#### Scenario: Session expires after inactivity
- **WHEN** a signed-in person has not used the app for 30 days
- **THEN** the system ends the session
- **AND** subsequent requests treat them as unauthenticated

#### Scenario: Sign out
- **WHEN** a signed-in person signs out
- **THEN** the system ends the session
- **AND** subsequent requests treat them as unauthenticated
