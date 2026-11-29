# Compliance

> Cold Call Complex provides tools that help organizations operate compliant outreach programs. The
> existence of these tools does **not** make any organization's calling, messaging or data handling
> legally compliant. Production dialing must not be enabled until a jurisdiction-specific legal
> review has been completed and recorded.

## Status

Phase 1 implements no outreach features, so no telemarketing compliance controls are active yet.
Phase 1 does implement the foundations later compliance work depends on:

- Immutable audit log (`audit_logs`, update/delete blocked by trigger).
- Strict tenant isolation and permission-gated access.
- Legal document acceptance records (`legal_acceptances`) with versions.
- Account data export and deletion workflows.

## Planned compliance system (Phase 3, foundational for calling)

| Control                  | Design                                                                                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Suppression lists        | `suppression_entries` scoped to organization, project or campaign; normalized E.164 / email; applied to queued items immediately via trigger + queue cancellation     |
| DNC screening            | `suppression_screening_events` records each registry check (source, result, timestamp); results cached with expiry; missing/expired result = ineligible (fail closed) |
| Recipient classification | Consumer / business / unknown per contact method; unknown treated conservatively                                                                                      |
| Consent                  | `communication_consents` per channel with evidence (source, timestamp, IP/form, text shown) and revocation history                                                    |
| Calling windows          | Destination time zone derived from number + address; policy windows per jurisdiction in `compliance_policies`; checked immediately before each call                   |
| Frequency limits         | Per contact/number rolling-window counts checked at dial time                                                                                                         |
| Caller ID                | Only organization-owned or verified numbers; no spoofing or deceptive rotation                                                                                        |
| Recording                | Disabled unless policy configures disclosure and consent mode (one-/two-party) for the destination; transcription follows recording                                   |
| Kill switches            | Organization and campaign flags checked at dial time                                                                                                                  |
| Spending limits          | Telephony usage limits per organization; enforced before token issuance and dialing                                                                                   |
| Eligibility check        | Single server-side function evaluated immediately before every call (including queued calls) returning a reason code; outcome stored with the call attempt            |
| Legal review gate        | Organization-level `production_dialing_approved_at` + approver + notes; required before live (non-simulated) dialing                                                  |

## Privacy

- Data export: users can export their personal data (Phase 1). Organization-wide exports are
  permission-gated (`contacts.export`, privileged) from Phase 2.
- Deletion: account deletion removes authentication data and profile; organization business records
  remain under the organization's control; audit records are retained.
- Retention policies (configurable per organization) arrive with Phase 2/3 data types.
- No regulatory certification (SOC 2, PCI DSS, GDPR, HIPAA, etc.) is claimed.
