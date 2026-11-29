import type { Metadata } from "next";

import { LegalDocument } from "@/components/legal-document";
import { TERMS_VERSION } from "@/modules/identity/domain/legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalDocument title="Terms of Service" version={TERMS_VERSION}>
      <section className="space-y-2">
        <h2>1. The service</h2>
        <p>
          Cold Call Complex (&quot;CCC&quot;, &quot;we&quot;) provides a hosted workspace for sales teams.
          These terms govern your use of the service on behalf of yourself or the organization you represent.
        </p>
      </section>
      <section className="space-y-2">
        <h2>2. Accounts</h2>
        <ul>
          <li>You must provide accurate information and keep your credentials confidential.</li>
          <li>
            You are responsible for activity under your account. Enable two-step verification to protect it.
          </li>
          <li>Organization owners control membership, roles and access within their organization.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>3. Acceptable use</h2>
        <ul>
          <li>
            Comply with all laws that apply to your outreach, including telemarketing, consent, do-not-call
            and anti-spam rules.
          </li>
          <li>
            Do not upload data you have no right to process, or attempt to access other customers&apos; data.
          </li>
          <li>Do not interfere with, probe or overload the service.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2>4. Your data</h2>
        <p>
          Your organization owns the data it puts into CCC. We process it to provide the service as described
          in the Privacy Policy. You can export your personal data and delete your account at any time from
          your account settings.
        </p>
      </section>
      <section className="space-y-2">
        <h2>5. Availability and changes</h2>
        <p>
          The service is under active development. Features may change. We will give notice of material
          changes to these terms and ask you to accept updated versions.
        </p>
      </section>
      <section className="space-y-2">
        <h2>6. Termination</h2>
        <p>You may stop using the service at any time. We may suspend accounts that violate these terms.</p>
      </section>
      <section className="space-y-2">
        <h2>7. Disclaimers and liability</h2>
        <p>
          To the extent permitted by law, the service is provided &quot;as is&quot; without warranties, and
          our liability is limited.
        </p>
      </section>
    </LegalDocument>
  );
}
