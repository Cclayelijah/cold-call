import type { Metadata } from "next";

import { LegalDocument } from "@/components/legal-document";
import { PRIVACY_VERSION } from "@/modules/identity/domain/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy" version={PRIVACY_VERSION}>
      <section className="space-y-2">
        <h2>1. What we collect</h2>
        <ul>
          <li>Account data: name, email address, time zone, profile photo and authentication settings.</li>
          <li>Workspace data: organizations, memberships, roles, teams and projects you create or join.</li>
          <li>
            Security data: sign-in sessions (device and IP address), and an audit history of security-relevant
            actions.
          </li>
          <li>
            Diagnostics: error reports that exclude cookies, request bodies and personal identifiers where
            possible.
          </li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>2. How we use it</h2>
        <p>
          To provide and secure the service, authenticate you, enforce your organization&apos;s access rules,
          send service emails such as verification and invitations, and investigate errors. We do not sell
          personal data.
        </p>
      </section>
      <section className="space-y-2">
        <h2>3. Processors</h2>
        <p>
          We use infrastructure providers to operate the service, including database and authentication
          hosting (Supabase), application hosting (Vercel), transactional email (Resend) and error monitoring
          (Sentry).
        </p>
      </section>
      <section className="space-y-2">
        <h2>4. Your choices and rights</h2>
        <ul>
          <li>Download a copy of your personal data from Account, Privacy &amp; data.</li>
          <li>
            Delete your account from the same page. Organization records you created remain with that
            organization.
          </li>
          <li>Control in-app notifications from Account, Preferences.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>5. Security</h2>
        <p>
          Data is isolated per organization with database-level access policies, encrypted in transit, and
          protected by optional two-step verification. No system is perfectly secure; report concerns to the
          contact listed in the repository security policy.
        </p>
      </section>
      <section className="space-y-2">
        <h2>6. Changes</h2>
        <p>When this policy changes materially we will update its version and ask you to review it.</p>
      </section>
    </LegalDocument>
  );
}
