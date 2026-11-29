# Cold Call Complex (CCC) — Master Product Requirements

> Source of truth for product scope. Changes to requirements must be recorded in
> `docs/DECISIONS.md` and reflected in `docs/ROADMAP.md`. Do not silently remove requirements.

## 1. Role and objective

You are a principal software engineer, enterprise software architect, database architect, cybersecurity engineer, UI/UX designer and CRM domain expert.

Your responsibility is to design and implement a production-ready, enterprise-grade, multi-tenant SaaS application called Cold Call Complex (CCC).

Domain: coldcallcomplex.com

Tagline: Prospect. Connect. Convert. Scale.

The application combines a CRM, sales engagement platform, call center, prospecting engine, marketing platform and business management system.

Its primary purpose is to maximize sales productivity by allowing users to discover prospects, make phone calls, manage relationships, automate follow-ups, close deals and track revenue from a centralized application.

Do not build a simplified contact management application. Build an extensible enterprise platform.

## 2. Technical architecture

Use the following technology stack unless a documented technical limitation warrants an alternative:

- Next.js with App Router
- React and TypeScript in strict mode
- Supabase Authentication
- Supabase PostgreSQL
- Supabase Storage and Realtime
- Tailwind CSS
- shadcn/ui
- Lucide icons
- TanStack Table and TanStack Query
- React Hook Form and Zod
- Recharts
- Twilio Programmable Voice and Voice JavaScript SDK
- Trigger.dev for durable background jobs
- OpenAI API
- Resend
- Stripe
- Sentry
- Vitest
- Playwright
- GitHub Actions
- Vercel

Use a modular monolith architecture initially, with clearly defined domain boundaries and isolated background workers. Avoid premature microservices.

Separate presentation, application, domain, persistence and integration concerns.

Create provider abstractions for telephony, AI, email, payment processing, prospect enrichment and social media integrations to avoid unnecessary vendor lock-in.

Support local development, staging and production environments.

## 3. Branding and design system

Application name: Cold Call Complex.

Short name and logo: CCC.

Create a professional, powerful, modern enterprise visual identity.

Suggested color palette:

- Primary background: #0B1120
- Secondary background: #111827
- Primary accent: #2563EB
- Secondary accent: #38BDF8
- Primary text: #F8FAFC
- Secondary text: #94A3B8
- Success: #22C55E
- Warning: #F59E0B
- Error: #EF4444

Support light mode, dark mode and system preferences.

Design inspiration should come from enterprise productivity applications such as Linear, Salesforce, Close, Stripe Dashboard and Vercel.

Prioritize dense but readable data displays, reusable components, accessibility, fast navigation, keyboard shortcuts and efficient workflows.

Avoid excessive gradients, decorative graphics, oversized cards and unnecessary animations.

## 4. Multi-tenant organization architecture

A user can create, own, join and manage multiple organizations.

An organization represents a business and is the primary tenant boundary.

Each organization can contain multiple projects, members, departments, teams, custom roles, contacts, companies, customer records, financial records, social media accounts and integrations.

Each project belongs to exactly one organization.

A project represents a specific business initiative, product, service, sales strategy or target market.

Projects own their campaigns, offers, lead assignments, call lists, sales pipelines, scripts, goals and performance metrics.

Organization-level contacts may be associated with multiple projects without duplicating the underlying contact record.

Support organization and project switching from the application navigation.

Strictly isolate data between organizations.

## 5. Authentication and user account management

Implement complete user account management:

- Registration and email verification.
- Login and logout.
- Forgot password and password reset.
- Password and email changes.
- Google and Microsoft OAuth.
- Multi-factor authentication using TOTP.
- Recovery codes or a secure recovery process.
- Session and device management.
- Remote session revocation.
- User profile and profile picture.
- Time zone, language and notification preferences.
- Account deletion and data export.
- Terms of service and privacy policy acceptance.
- Organization invitation acceptance.
- Onboarding wizard.

Require MFA for privileged accounts according to organization policies.

Support enterprise SAML SSO and SCIM provisioning in a later release.

Never store plaintext passwords.

Account deletion must account for organization ownership transfers, business records and legally required retention.

## 6. Organizations, users, roles and permissions

Implement granular role-based access control.

Default organization roles:

- Owner
- Administrator
- Manager
- Sales representative
- Marketing specialist
- Finance manager
- Customer support representative
- Read-only analyst
- Member

Organizations must be able to create unlimited custom roles.

A user may possess multiple roles within one organization and different roles across organizations.

Implement a permission registry covering individual operations, including:

- organization.manage
- members.invite
- members.remove
- roles.manage
- projects.create
- projects.view
- projects.update
- projects.delete
- contacts.view
- contacts.create
- contacts.update
- contacts.delete
- contacts.import
- contacts.export
- campaigns.manage
- calls.make
- calls.view
- calls.recordings.view
- calls.monitor
- deals.view
- deals.manage
- finance.view
- finance.manage
- social.manage
- integrations.manage
- analytics.view
- automations.manage
- audit.view

Support additional granular permissions as necessary.

Implement ownership-based, team-based, project-based and organization-wide record access.

Prevent privilege escalation. Users may not grant permissions beyond their own authority.

Protect against removing the final organization owner.

## 7. Project role gates

Each project may have zero or more custom role gates.

Support two gate evaluation modes:

- ANY: The user must possess at least one required role.
- ALL: The user must possess every required role.

Default to ANY.

A project with zero role gates is accessible to active organization members who possess the appropriate general project permission.

A gated project requires active organization membership, the appropriate operation permission and successful role-gate evaluation.

Organization owners and administrators may bypass project membership gates for administration, subject to operation-specific permissions.

Role gates do not independently grant permissions.

Unauthorized users must not be able to discover restricted projects or retrieve associated information through API requests, search results, dashboards, analytics, exports or realtime subscriptions.

Organization-level contact access must not expose restricted project activity, notes, deals or campaign memberships.

Enforce authorization at both the application layer and database layer using PostgreSQL Row Level Security.

## 8. Application navigation

Create an authenticated application shell with:

- Organization switcher.
- Project switcher.
- Global command palette.
- Global permission-aware search.
- Notifications.
- Persistent active-call controls.
- User account menu.
- Contextual sidebar navigation.

Primary navigation:

Overview
- Dashboard
- My workspace
- Notifications

Sales
- Calling Center
- Leads
- Contacts
- Companies
- Call lists
- Opportunities
- Sales pipelines
- Customers
- Appointments

Marketing
- Campaigns
- Offers
- Scripts
- Outreach sequences
- Email templates
- Social media
- Website forms

Operations
- Projects
- Tasks
- Calendar
- Automations
- Documents
- Customer support

Finance
- Dashboard
- Transactions
- Revenue
- Expenses
- Invoices
- Quotes
- Products and services
- Commissions
- Budgets
- Forecasts

Administration
- Organization settings
- Members
- Teams
- Roles and permissions
- Integrations
- Compliance
- Audit logs
- Billing

Navigation items must respect permissions.

## 9. CRM contact management

Implement a normalized CRM data model that distinguishes companies, individuals, prospects, project-specific leads, opportunities and customers.

Contact information should support:

- First and last name.
- Display name.
- Job title and department.
- Associated companies.
- Multiple email addresses.
- Multiple phone numbers.
- Primary communication channels.
- Addresses.
- Website and social profiles.
- Preferred contact method.
- Time zone and language.
- Contact owner.
- Tags.
- Project associations.
- Lead sources.
- Lead scores.
- Communication preferences.
- Consent and suppression records.
- Custom fields.
- Notes and attachments.
- Creation and modification history.

Support multiple contacts per company and multiple companies per contact when appropriate.

Provide contact timelines showing calls, emails, meetings, tasks, notes, deals, purchases and status changes that the current user is authorized to see.

Implement duplicate detection and safe merging.

Use normalized telephone numbers and email addresses for duplicate matching, without assuming shared business telephone numbers identify unique individuals.

Support bulk editing, importing, exporting, filtering, saved views, assignment and archiving.

## 10. Company management

Companies represent external businesses that may become prospects, customers, suppliers or partners.

Support:

- Legal and trading names.
- Industry.
- Business description.
- Website and domain.
- Business addresses and locations.
- Business telephone numbers.
- Employee count.
- Estimated revenue, labeled as estimated when applicable.
- Business hours.
- Social media profiles.
- Decision-makers.
- Associated contacts.
- Parent and subsidiary relationships.
- Client account owner.
- Associated projects.
- Lead sources and research history.
- Customer relationship status.
- Custom fields and tags.

Support an account detail page with aggregated activity, contact information, opportunities, customer history and relationship health.

## 11. Lead management and qualification

A lead represents a potential sales relationship within a specific project.

The same company or contact may be associated with multiple projects with different statuses and offers.

Default lead statuses:

- New
- Assigned
- Attempting contact
- Contacted
- Interested
- Qualified
- Unqualified
- Nurturing
- Converted
- Disqualified
- Archived

Implement configurable lead statuses, qualification fields, lead scores and disqualification reasons.

Support qualification frameworks such as BANT:

- Budget
- Authority
- Need
- Timeline

Support lead ownership, assignment queues, assignment history, round-robin distribution and manager reassignment.

Automatically create appropriate follow-up tasks based on configurable lead workflows.

Do not treat lead status, call disposition, sales opportunity stage and customer lifecycle status as interchangeable.

## 12. Prospecting and AI lead generation

Implement a prospecting center where users can define their ideal customer profile.

Search criteria may include industry, geography, company size, business type, target decision-maker, company characteristics and qualification criteria.

Example:

Find property management companies in Salt Lake County that manage multifamily residential properties.

Integrate permitted search, business directory and enrichment providers through an extensible provider system.

AI-assisted prospecting must:

1. Interpret targeting criteria.
2. Generate structured search queries.
3. Retrieve source-backed business information.
4. Normalize returned data.
5. Identify potential duplicates.
6. Estimate project relevance.
7. Assign confidence scores.
8. Preserve source URLs and verification timestamps.
9. Show a review queue before importing.
10. Associate approved records with the selected project.

Never invent business names, telephone numbers, decision-makers or email addresses.

Unverified fields must be clearly labeled.

Respect data provider terms of service and applicable privacy requirements.

Support importing lead lists generated externally by ChatGPT, other AI tools or authorized providers.

Implement a prospecting budget, usage limits, credit tracking and approval controls for recurring searches.

## 13. CSV and structured data importing

Support importing contacts, companies, project leads, call lists, products and selected financial records.

Support CSV, XLSX and structured JSON.

Implement an import wizard providing:

- File upload.
- File and encoding validation.
- Automatic column detection.
- Manual field mapping.
- Custom field mapping.
- Preview.
- Data normalization.
- Duplicate detection.
- Validation errors.
- Project assignment.
- Campaign assignment.
- Owner assignment.
- Tags and defaults.
- Configurable duplicate handling.
- Background processing.
- Progress monitoring.
- Import reports.
- Safe rollback where subsequent changes permit it.

Large imports must run as chunked, resumable background jobs.

Reimporting a file must not silently create duplicate records or duplicate calling assignments.

Protect against spreadsheet formula injection when exporting CSV files.

## 14. Website forms and webhook intake

Allow organizations and projects to generate unique inbound form endpoints.

Provide documentation, sample payloads and integration examples.

Support:

- Custom API keys.
- Signed webhooks.
- Public embedded forms with bot protection.
- Field mapping.
- Lead source attribution.
- UTM parameters.
- Project and campaign assignment.
- Deduplication.
- Consent capture.
- Validation.
- Rate limiting.
- Spam detection.
- Idempotency keys.
- Event logs.
- Failed-event replay.

Example endpoint:

POST /api/v1/intake/{endpointId}

A submitted contact form should be able to create or update a contact, associate a company, create a project lead, assign a representative, create a follow-up task and send a notification.

Support integration with custom websites, WordPress, Webflow, Zapier, Make and other webhook-capable services.

Keep secrets server-side. Never embed private API keys in public contact forms.

## 15. Calling Center and VoIP

The Calling Center is the primary feature of Cold Call Complex.

Integrate Twilio Programmable Voice using its browser SDK.

Users must be able to make and receive calls directly from the application using a microphone and headset.

Implement:

- Browser-based softphone.
- Manual dialing.
- Click-to-call.
- Sequential calling queues.
- Inbound calling.
- Organization-owned telephone numbers.
- Verified caller IDs.
- Phone number assignments.
- Call routing.
- Business hours.
- Voicemail inbox.
- Call history.
- Call transfers.
- Mute and hold.
- DTMF keypad.
- Audio device selection.
- Connection diagnostics.
- Call duration.
- Call cost tracking.
- Persistent call controls during navigation.
- Conditional call recording.
- Authorized recording playback.
- Webhook-based call status updates.

Generate short-lived telephony access tokens server-side.

Authorize every outbound call server-side and verify compliance, destination, organization, caller ID and user permissions before initiating it.

Store telephony provider event identifiers and support idempotent webhook processing.

Distinguish call attempts, call sessions and individual provider call legs.

Support reconnecting after browser interruptions without initiating duplicate calls.

Never assume that a provider's completed call status indicates a conversation with a human.

## 16. Continuous dialing sessions

Implement a high-efficiency, human-operated sequential calling workflow.

A representative selects an organization, project, campaign, offer, script and eligible call list.

The Calling Center then presents prospects in priority order.

For every call, show:

- Prospect name.
- Company profile.
- Telephone number.
- Job title.
- Previous interactions.
- Relevant notes.
- Current lead status.
- Qualification fields.
- Campaign offer.
- Call script.
- Objection responses.
- Local time.
- Follow-up history.
- Calling eligibility.

After the call, require a disposition according to the campaign configuration.

Save the activity, update the lead, create any applicable tasks and present the next eligible prospect.

Support explicit call initiation, configurable wrap-up periods, breaks, queue pausing and session resumption.

Representatives must be able to process large queues without manually opening each contact record.

Never initiate multiple simultaneous prospect calls for one representative.

Do not implement predictive dialing, prerecorded cold calls or autonomous AI sales calls in the initial release.

## 17. Call dispositions and retry policies

Default call dispositions:

- Answered
- Interested
- Not interested
- No answer
- Busy
- Voicemail
- Wrong number
- Unavailable
- Gatekeeper
- Decision-maker reached
- Callback requested
- Meeting booked
- Proposal requested
- Sale closed
- Do not call

Allow organizations to define custom dispositions.

Map dispositions to configurable workflow actions, lead status updates, task creation and retry policies.

Example:

No answer: reschedule for an eligible future calling window.

Callback requested: create a high-priority task at the agreed time.

Meeting booked: create a calendar appointment and an opportunity when appropriate.

Do not call: immediately suppress future outreach within the applicable seller scope and cancel queued calls.

Implement bounded retry limits, cooldown periods, contact frequency limits and duplicate assignment prevention.

Use atomic queue-item claiming, expiring reservations and transaction-safe state transitions to prevent multiple representatives from calling the same prospect unintentionally.

## 18. Telemarketing compliance

Compliance must be a foundational system, not an optional afterthought.

Implement:

- Organization-level suppression lists.
- Project and campaign-specific suppression rules.
- Applicable national and state Do Not Call screening.
- Recipient-type classification.
- Consent history and evidence.
- Opt-out history.
- Destination-specific calling windows.
- Jurisdiction-based policies.
- Contact frequency controls.
- Verified caller identification.
- Recording disclosures and consent management.
- Configurable retention policies.
- Regulation-specific audit records.
- Campaign and organization kill switches.
- Telephone usage and spending limits.

Validate eligibility immediately before every call, including queued calls.

Fail closed when required compliance information is unavailable.

Apply opt-outs to queued outreach actions immediately.

Disable recording and transcription unless the applicable recording requirements have been satisfied.

Do not implement caller ID spoofing, deceptive number rotation, carrier restriction evasion or deceptive representations.

Do not represent the application as legally compliant merely because these features exist. Require jurisdiction-specific legal review before enabling production dialing.

## 19. Campaign management

A project can have multiple campaigns.

Campaigns coordinate outreach toward defined objectives.

Support:

- Campaign name and description.
- Project.
- Target audience.
- Offers.
- Scripts.
- Start and end dates.
- Assigned representatives.
- Call lists.
- Daily activity targets.
- Budgets.
- Approved communication channels.
- Retry policies.
- Qualification criteria.
- Conversion goals.
- Attribution settings.
- Campaign analytics.
- Draft, scheduled, active, paused, completed and archived statuses.

Support campaign cloning and A/B testing.

Preserve historical versions of campaign configurations.

## 20. Offers, products and scripts

An offer represents what a representative is pitching to a prospect.

Each project may have multiple offers.

Include:

- Offer name.
- Description.
- Target customer.
- Products and services.
- Pricing.
- Discounts.
- Benefits.
- Terms and limitations.
- Value proposition.
- Selling points.
- Frequently asked questions.
- Objection handling.
- Competitive positioning.
- Attachments.
- Effective dates.
- Offer version.
- Approval status.

Build a script editor with reusable templates, contact variables, conditional sections, opening statements, discovery questions, objection handling and closing statements.

Support version control and script performance analytics.

Preserve the script and offer versions used during historical calls.

## 21. Sales pipeline and opportunity management

Implement configurable sales pipelines with Kanban and table views.

Default opportunity stages:

- Qualified
- Discovery
- Meeting scheduled
- Proposal prepared
- Proposal sent
- Negotiation
- Verbal commitment
- Closed won
- Closed lost

Each opportunity should contain:

- Name.
- Associated company and contacts.
- Project and campaign.
- Offer.
- Sales representative.
- Estimated deal value.
- Currency.
- Probability of closing.
- Expected closing date.
- Associated products and services.
- Competitors.
- Next action.
- Notes and attachments.
- Loss reason.
- Source attribution.
- Stage history.

Support multiple opportunities per contact and company.

Implement weighted revenue forecasting, pipeline aging, stage conversion rates and sales cycle reporting.

Closed-won opportunities should support customer conversion, onboarding, invoicing and commission creation through idempotent workflows.

Closing a deal does not automatically mean payment has been received.

## 22. Customer relationship management

Track customers after a sale.

Default customer statuses:

- Pending onboarding
- Active
- Inactive
- At risk
- Churned
- Former customer

Track customer purchases, outstanding invoices, communication history, lifetime value, support tickets, satisfaction, renewals, referrals and upsell opportunities.

Support customer onboarding templates, retention tasks and renewal reminders.

Implement a customer support ticket system with assignment, priority, status, notes and service-level tracking.

## 23. Tasks, appointments and calendar

Implement personal, project, team and organization-level task management.

Tasks should support assignment, priority, due dates, recurring schedules, related CRM records, descriptions, attachments, reminders and completion history.

Support:

- Follow-up callbacks.
- Sales appointments.
- Product demonstrations.
- Client meetings.
- Proposal deadlines.
- Customer onboarding.
- Renewal reminders.
- Recurring administrative tasks.

Implement day, week, month and agenda calendar views.

Integrate Google Calendar and Microsoft Outlook through authorized OAuth integrations.

Support appointment links, availability, time zone handling and conflict detection.

## 24. Communications hub

Create a unified communications inbox.

Support:

- Inbound and outbound calls.
- Voicemail.
- Email.
- Authorized SMS communications.
- Form submissions.
- Internal notes.
- Communication threads.

Capture communication activities against the relevant contacts, companies, deals and projects.

Support shared inbox assignment, unread states, templates, signatures, scheduled messages and internal collaboration.

Integrate Gmail and Microsoft email providers.

Email and SMS outreach must respect channel-specific consent, suppression, unsubscribe and provider requirements.

## 25. Sales outreach sequences

Allow organizations to define multistep outreach workflows.

Example:

Day 1: Initial call task.

Day 3: Follow-up call task.

Day 5: Send an approved email when legally and operationally eligible.

Day 10: Final follow-up task.

Sequences should support branching conditions, delays, manual approval, business hours and stop conditions.

Pause or stop sequences when a person responds, books an appointment, purchases, unsubscribes, requests no contact or becomes otherwise ineligible.

Support versioning, enrollment history and performance reporting.

## 26. AI sales assistant

Integrate AI tools throughout the application.

Capabilities should include:

- Source-backed business research.
- Lead qualification recommendations.
- Lead scoring.
- Personalized call script drafting.
- Objection handling suggestions.
- Contact history summaries.
- Call transcription when permitted.
- Post-call summaries.
- Suggested follow-up actions.
- Email drafting.
- Proposal drafting.
- Sales coaching.
- Campaign performance analysis.
- Customer retention recommendations.

AI-generated facts must be distinguishable from verified data.

Require human review for consequential CRM changes and externally delivered content by default.

Treat imported data, websites, transcripts and emails as untrusted input to AI systems.

Restrict AI tools to authorized organization and project records.

AI features must not bypass calling eligibility or permission systems.

Track AI usage and cost by organization, project and user.

## 27. Finance management

Implement organization-level financial management with optional project and campaign attribution.

Support:

- Revenue.
- Expenses.
- Transactions.
- Financial categories.
- Vendors.
- Customers.
- Quotes.
- Invoices.
- Payment records.
- Refunds.
- Products and services.
- Cost of goods sold.
- Operating expenses.
- Telephony expenses.
- AI expenses.
- Campaign expenses.
- Commissions.
- Recurring subscriptions.
- Budgets.
- Profitability reporting.

Integrate Stripe for payment processing and invoice payment synchronization.

Support accounting exports and future QuickBooks integration.

Use integer minor currency units or appropriate fixed-precision decimal types for monetary values.

Track invoice status, payment status and recognized revenue separately.

Prevent duplicate payment and refund processing.

Never store raw payment card information.

The initial finance module is operational financial tracking, not a replacement for a complete double-entry accounting system.

## 28. Products, services and pricing

Implement an organization-level product and service catalog.

Support SKUs, product names, descriptions, categories, base pricing, costs, currencies, pricing tiers, discounts, recurring pricing, active periods and tax configurations.

Allow projects and offers to reference catalog items.

Support quote generation, discounts, quote approval and conversion into invoices.

Preserve historical prices on transactions when catalog prices change.

## 29. Sales commissions

Implement configurable commission plans.

Support:

- Percentage-based commissions.
- Fixed commissions.
- Tiered commissions.
- Team-based commissions.
- Referral commissions.
- Product-specific commissions.
- Campaign-specific commissions.

Track pending, earned, approved, payable, paid and reversed commissions.

Support configurable commission eligibility based on closed sales or collected payments.

Account for refunds and chargebacks.

Maintain a complete commission history and approval audit trail.

## 30. Social media management

Organizations should have their own connected social media accounts.

Implement:

- Connected account management.
- Draft posts.
- Media library.
- Content calendar.
- Scheduled publishing.
- Approval workflows.
- Campaign associations.
- Engagement tracking.
- Social performance analytics.
- AI-assisted caption generation.
- Publication history and failure handling.

Integrate Metricool or official social platform APIs where practical and supported.

Use authorized OAuth credentials.

Respect platform-specific publishing rules, supported features and rate limits.

## 31. Automation engine

Implement an event-driven workflow engine.

Each automation consists of:

- Trigger.
- Conditions.
- Actions.
- Delay or schedule.
- Execution policy.
- Error handling.

Example triggers:

- Contact created.
- Lead imported.
- Form submitted.
- Call completed.
- Call disposition changed.
- Lead status changed.
- Deal stage changed.
- Appointment booked.
- Payment received.
- Customer becomes inactive.

Example actions:

- Assign a representative.
- Create a task.
- Add a tag.
- Send a notification.
- Draft a message.
- Send an authorized message.
- Enroll in a sequence.
- Update a record.
- Trigger an outbound webhook.
- Schedule a callback task.
- Create a commission record.

Implement execution history, retries, exponential backoff, idempotency, dead-letter queues, workflow versioning and failure alerts.

Protect against infinite automation loops.

Allow workflows to be tested in dry-run mode.

## 32. Dashboards and analytics

Provide global, organization, project, campaign, team and individual dashboards.

Calling metrics:

- Total call attempts.
- Answered calls.
- Human conversations.
- Connection rate.
- Average talk time.
- Total talk time.
- Qualified leads.
- Meetings booked.
- Calls per meeting.
- Calls per sale.
- Disposition distribution.
- Telephony cost.

Sales metrics:

- Total leads.
- Lead conversion rate.
- Open opportunities.
- Pipeline value.
- Weighted pipeline value.
- Win rate.
- Average deal size.
- Average sales cycle.
- Closed-won revenue.
- Collected revenue.
- Sales representative performance.

Financial metrics:

- Revenue.
- Expenses.
- Gross profit.
- Gross margin.
- Customer acquisition cost.
- Campaign return on investment.
- Customer lifetime value.
- Outstanding invoices.
- Revenue per calling hour.

Document all metric formulas and denominators.

Avoid counting duplicate leads, duplicate call legs or projected deals as collected revenue.

Support date filters, time zone-aware reporting, saved dashboards, CSV exports and historical comparisons.

## 33. Search and enterprise data tables

Implement global search across accessible application entities.

Enterprise data tables must support:

- Server-side pagination.
- Sorting and filtering.
- Column visibility and resizing.
- Multi-select.
- Bulk actions.
- Saved views.
- Advanced filter groups.
- Custom fields.
- CSV export.
- Keyboard navigation.
- Empty, loading and error states.

Saved views may be private, shared with a team or shared with an organization.

All search, filtering, export and aggregate queries must enforce permissions.

## 34. Notifications and collaboration

Implement realtime and persistent notifications.

Support in-app and email notifications with configurable preferences.

Notify users about assigned leads, upcoming callbacks, inbound calls, form submissions, meetings, workflow failures, deal updates and approaching deadlines.

Support mentions, internal comments, shared notes, task assignment, team activity feeds and approval requests.

Prevent notifications from disclosing inaccessible project or contact details.

## 35. Database architecture

Design a normalized relational PostgreSQL schema.

At minimum, consider the following table groups.

Identity and authorization:
- profiles
- organizations
- organization_members
- organization_invitations
- roles
- permissions
- role_permissions
- member_roles
- teams
- team_members

Projects:
- projects
- project_role_gates
- project_settings
- project_goals

CRM:
- companies
- company_locations
- contacts
- contact_companies
- contact_methods
- project_contacts
- leads
- tags
- tag_assignments
- custom_field_definitions
- custom_field_values
- activities
- notes
- attachments

Sales engagement:
- campaigns
- campaign_versions
- offers
- offer_versions
- scripts
- script_versions
- call_lists
- call_list_items
- call_sessions
- calls
- call_legs
- call_events
- call_recordings
- call_transcripts
- call_dispositions
- phone_numbers
- calling_policies

Sales:
- pipelines
- pipeline_stages
- opportunities
- opportunity_contacts
- opportunity_items
- opportunity_stage_history
- customers
- customer_status_history
- support_tickets

Operations:
- tasks
- appointments
- notifications
- comments
- documents
- saved_views

Communications:
- communication_threads
- messages
- message_templates
- sequences
- sequence_steps
- sequence_enrollments

Finance:
- products
- prices
- quotes
- quote_items
- invoices
- invoice_items
- payments
- refunds
- transactions
- expense_categories
- budgets
- commission_plans
- commissions

Marketing:
- social_accounts
- social_posts
- social_post_metrics
- forms
- form_submissions
- attribution_events

Infrastructure:
- integrations
- integration_credentials
- api_keys
- webhook_endpoints
- webhook_events
- import_jobs
- import_rows
- prospecting_jobs
- prospect_sources
- automation_workflows
- automation_runs
- automation_run_steps
- usage_records
- outbox_events

Compliance:
- communication_consents
- suppression_entries
- suppression_screening_events
- compliance_policies
- audit_logs

This is a starting point, not an instruction to create every table before its domain is implemented.

Use UUID primary keys, appropriate foreign keys, unique constraints, check constraints and indexes.

Include organization_id on tenant-owned records and project_id where appropriate.

Enforce same-tenant foreign key relationships through database constraints.

Prevent cross-organization relations even when an attacker supplies valid identifiers from multiple organizations.

Maintain immutable historical records for important business events.

Use database-generated timestamps stored in UTC.

Implement transactional operations for workflows that update multiple related records.

Use soft deletion only where justified and implement appropriate retention and hard-deletion procedures.

## 36. API and integrations architecture

Use versioned API endpoints for external integrations.

Provide consistent response formats, request validation, authorization, pagination and documented error codes.

Implement OpenAPI documentation for public APIs.

Support scoped API keys, key rotation, revocation and usage tracking.

Validate webhook signatures using official provider methods.

Process webhooks idempotently and tolerate duplicate or out-of-order events.

Persist inbound events before processing where appropriate.

Separate inbound webhook receipt from durable asynchronous processing.

Implement outbound webhooks with signing, retries and delivery logs.

## 37. Security and privacy

Apply secure-by-default design.

Requirements include:

- PostgreSQL Row Level Security.
- Server-side authorization.
- Least-privilege access.
- Tenant isolation.
- Permission-aware storage policies.
- Private file storage.
- Short-lived signed file URLs.
- Input validation and output escaping.
- CSRF protection where applicable.
- Content Security Policy.
- Protection against XSS, SQL injection, SSRF and IDOR.
- Secure session handling.
- Rate limiting.
- Encrypted integration credentials.
- Secrets management.
- Audit logging.
- Data export and deletion.
- Configurable retention.
- Dependency auditing.
- Sensitive information redaction in logs.

Never expose Supabase service-role keys or provider secrets to browser clients.

Do not authorize requests using user-editable authentication metadata.

Do not rely exclusively on cached JWT role claims for authorization changes requiring immediate enforcement.

Apply permission checks to background jobs, storage access, realtime subscriptions and administrative actions.

Privileged database functions must have explicit authorization, hardened search paths and restricted execution grants.

Do not claim SOC 2, PCI DSS, GDPR or other regulatory certification without appropriate independent verification.

## 38. SaaS platform administration

Design the system to support commercialization.

Implement a separate platform-administration authorization boundary.

Support:

- Organization management.
- Subscription plans.
- Trials.
- Seat limits.
- Feature entitlements.
- Usage metering.
- Telephony spending limits.
- AI credit limits.
- Billing history.
- Organization suspension.
- Feature flags.
- System health.
- Provider status.
- Support workflows.

Platform administrators must not automatically receive unrestricted access to customer data.

Any exceptional support access must be explicitly authorized, time-limited and audited.

## 39. Performance and scalability

Design for increasing workloads without requiring an immediate rewrite.

Initial architecture targets:

- Thousands of organizations.
- Hundreds of users within an active organization.
- Hundreds of thousands of contacts within a large organization.
- Millions of historical activity and call records across the platform.
- Multiple concurrent calling sessions across organizations.

These are design and load-testing targets, not assumed achieved capacity.

Use appropriate indexing, pagination, connection pooling, asynchronous processing, bounded job concurrency, provider-specific throttling and efficient reporting queries.

Avoid unbounded queries and N+1 database requests.

Process large imports, exports, analytics and prospecting jobs outside normal request-response lifecycles.

Implement load testing and measure bottlenecks before introducing unnecessary infrastructure.

## 40. Reliability and observability

Implement:

- Structured logging.
- Error monitoring.
- Request correlation IDs.
- Background job monitoring.
- Failed webhook monitoring.
- Provider outage detection.
- Health checks.
- Database backups.
- Restore procedures.
- Incident response documentation.
- Deployment rollback procedures.
- Usage and spending alerts.

Track application health, database performance, call initialization success, webhook delay, background queue depth and integration failures.

Never silently swallow errors.

## 41. Testing requirements

Implement unit, integration, database, end-to-end, concurrency and security tests.

Required test scenarios:

- Organization creation and switching.
- User invitations and revocation.
- Custom role assignments.
- ANY and ALL project role gates.
- Cross-tenant access rejection.
- Restricted project search and export rejection.
- Role changes during active sessions.
- Contact importing and duplicate detection.
- Webhook authentication and replay.
- Concurrent call queue claiming.
- Duplicate and out-of-order telephony webhooks.
- Immediate Do Not Call enforcement.
- Calling-window enforcement.
- Call session recovery.
- Recording permission enforcement.
- Lead conversion.
- Opportunity stage transitions.
- Payment and refund reconciliation.
- Commission creation and reversal.
- Automation failures and retry handling.

Use fictional seed data and test telephone numbers.

No automated test should place unsolicited real-world calls, send real marketing communications or charge actual customers.

## 42. Repository documentation

Maintain these files as the application's source of truth:

- README.md
- AGENTS.md
- docs/PRODUCT_REQUIREMENTS.md
- docs/ARCHITECTURE.md
- docs/DATABASE_SCHEMA.md
- docs/AUTHORIZATION.md
- docs/API.md
- docs/INTEGRATIONS.md
- docs/COMPLIANCE.md
- docs/SECURITY.md
- docs/ROADMAP.md
- docs/TESTING.md
- docs/DEPLOYMENT.md
- docs/CHANGELOG.md
- docs/IMPLEMENTATION_STATUS.md
- docs/DECISIONS.md

Maintain project-specific Cursor rules for architecture, security, frontend development, database migrations and testing.

Document all significant architectural decisions.

Keep implementation status current.

## 43. Implementation phases

### Phase 1: Foundation

Implement repository structure, design system, application shell, database migrations, authentication, organizations, invitations, roles, permissions, project management and project role gates.

Complete authorization tests before proceeding.

### Phase 2: Core CRM

Implement companies, contacts, project associations, leads, activities, notes, tags, custom fields, global search, saved views, imports, exports and form intake webhooks.

### Phase 3: Calling Center

Implement Twilio integration, telephone number management, browser softphone, outbound and inbound calling, call queues, dispositions, scripts, offers, costs, compliance and call history.

### Phase 4: Sales management

Implement opportunities, pipelines, campaigns, tasks, appointments, customer conversion, products, services and core analytics.

### Phase 5: AI prospecting and automation

Implement AI-assisted research, enrichment, prospecting jobs, lead scoring, call summaries, sales assistance, automated workflows and outreach sequences.

### Phase 6: Business operations

Implement finance, quotes, invoicing, payments, commissions, social media management and customer support.

### Phase 7: Enterprise SaaS

Implement subscription billing, usage limits, enterprise identity integrations, advanced reporting, administrative tooling and additional operational controls.

## 44. Development rules

Before writing implementation code:

1. Inspect the existing repository.
2. Identify dependencies and existing architecture.
3. Verify current framework and provider documentation.
4. Identify conflicting requirements and dependencies.
5. Create the required architectural documentation.
6. Define the domain model.
7. Design the permission architecture.
8. Produce the implementation roadmap.
9. Define acceptance criteria for each phase.

Do not attempt to implement every module in a single generation.

Implement one coherent vertical slice at a time.

After each completed slice:

- Run linting.
- Run TypeScript checks.
- Run relevant automated tests.
- Review security and authorization.
- Verify migrations.
- Update documentation.
- Update implementation status.
- Report unresolved issues.

Do not implement fake production functionality.

Do not use hardcoded production credentials.

Do not create placeholder buttons that appear functional.

Do not bypass security controls to resolve bugs.

Do not silently remove requirements.

Do not introduce unnecessary abstractions or rewrite working modules without justification.

External integrations must provide clearly identified development adapters where live credentials are unavailable.

Require explicit authorization before accessing production infrastructure or performing destructive operations.

Build a maintainable production application, not a demonstration.

Begin by creating the complete technical architecture, repository documentation, phased implementation backlog and Phase 1 foundation plan. Once the plan is established, implement Phase 1 in accordance with these requirements.
