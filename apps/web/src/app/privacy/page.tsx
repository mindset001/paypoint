import type { Metadata } from 'next';
import { PublicNav } from '@/components/marketing/PublicNav';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { LegalDocument, type LegalSectionData } from '@/components/marketing/LegalDocument';

export const metadata: Metadata = {
  title: 'Privacy Policy — Paycen',
  description: 'How Paycen collects, uses, and protects your personal data.',
  alternates: { canonical: '/privacy' },
};

const EFFECTIVE_DATE = 'December 20, 2026';

const sections: LegalSectionData[] = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    body: (
      <p>
        Paycen (&quot;Paycen&quot;, &quot;we&quot;, &quot;us&quot;) is a digital payments platform operated by
        Demlinks Digital Innovations, offering airtime, data, electricity, cable TV, exam pins, savings, group
        savings (Ajo) and eSIM purchases to users in Nigeria. This policy explains what personal data we collect,
        why we collect it, and the rights you have over it, in line with the Nigeria Data Protection Act 2023 (NDPA)
        and the regulations of the Nigeria Data Protection Commission (NDPC).
      </p>
    ),
  },
  {
    id: 'information-we-collect',
    title: 'Information we collect',
    body: (
      <>
        <p><strong>Account information</strong> you give us directly: your name, email address, phone number, and a password (stored as an irreversible hash, never in plain text).</p>
        <p><strong>Face verification selfie</strong>: sent to our verification partner to confirm it is a live person. We store your first successful selfie so later ones can be compared with it, for example before a large payment. It is not shown in the app and is deleted when your account is deleted.</p>
        <p><strong>Profile picture</strong>, only if you choose to add one. You can remove it at any time from your profile.</p>
        <p><strong>Identity verification data</strong>, only if you choose to verify your identity to unlock withdrawals and transactions: your BVN or NIN, verified through our licensed verification partner, and the name on file with that record. We never store this to display it back to you or anyone else — it exists solely to confirm you are who you say you are.</p>
        <p><strong>Financial and transaction data</strong>: your wallet balance, transaction history, the bank accounts you add for withdrawals (account number, bank name, account holder name), and metadata about each purchase (network, amount, recipient number).</p>
        <p><strong>Sign-in data</strong>, if you use &quot;Continue with Google&quot; or &quot;Sign in with Apple&quot;: the email address and name associated with that account, and a stable identifier from Google or Apple so we can recognize your account on a later sign-in.</p>
        <p><strong>Fingerprint / Face ID</strong>: if you turn it on, the scan is handled entirely by your phone. We never receive or store your biometric data.</p>
        <p><strong>Device and usage data</strong>: your IP address and timestamp when you sign up and when you log in, used for fraud prevention (including limiting the number of accounts created from one network) and security monitoring — never for advertising.</p>
        <p><strong>Information you choose to share</strong>: if you use the contact picker to fill in a recipient&apos;s phone number, that number is read only for that one action and is not uploaded to or stored on our servers.</p>
      </>
    ),
  },
  {
    id: 'how-we-use-it',
    title: 'How we use your information',
    body: (
      <ul>
        <li>To create and maintain your account, and authenticate you when you sign in.</li>
        <li>To process the transactions you request — airtime, data, bill payments, transfers, withdrawals, savings and eSIM purchases.</li>
        <li>To verify your identity before enabling withdrawals or other transactions, as required by Nigerian anti-money-laundering (AML) regulations.</li>
        <li>To detect and prevent fraud, including abuse of our referral program, duplicate-account farming, and suspicious transfer patterns.</li>
        <li>To send you transactional messages (OTPs, receipts, security alerts) and, where you haven&apos;t opted out, service updates.</li>
        <li>To comply with our legal and regulatory obligations, including record-keeping requirements for financial transactions.</li>
      </ul>
    ),
  },
  {
    id: 'legal-basis',
    title: 'Our legal basis for processing',
    body: (
      <p>
        We process your data under one or more of the following lawful bases recognized by the NDPA: your
        <strong> consent</strong> (for example, when you choose to verify your identity or sign in with Google/Apple);
        the <strong>performance of a contract</strong> with you (processing a purchase you&apos;ve requested); our
        <strong> legal obligations</strong> (identity verification and transaction record-keeping under Nigerian
        financial regulation); and our <strong>legitimate interests</strong> in keeping the platform secure and free
        of fraud, balanced against your right to privacy.
      </p>
    ),
  },
  {
    id: 'sharing',
    title: 'Who we share information with',
    body: (
      <>
        <p>We never sell your personal data. We share it only with the service providers who help us operate Paycen, each bound to use it only for the purpose we engage them for:</p>
        <ul>
          <li><strong>Payment processors</strong> (such as Paystack), to move money into and out of your wallet.</li>
          <li><strong>Telecom and bill-payment aggregators</strong> (such as AidaPay), to fulfil airtime, data, electricity, cable TV and exam pin purchases.</li>
          <li><strong>eSIM providers</strong> (such as eSIM Access), to provision eSIM data plans you purchase.</li>
          <li><strong>Identity verification providers</strong> (such as Dojah), to confirm a BVN or NIN matches the name on your account.</li>
          <li><strong>Google and Apple</strong>, only if you choose to sign in with those providers — they confirm your identity to us; we don&apos;t share your Paycen activity with them.</li>
          <li><strong>Cloud infrastructure providers</strong>, who host our servers and database under contractual confidentiality and security obligations.</li>
        </ul>
        <p>We may also disclose information where required by law, court order, or a lawful request from a Nigerian regulatory or law enforcement body.</p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'How we protect your data',
    body: (
      <p>
        Passwords and transaction PINs are stored as salted cryptographic hashes — we cannot see or recover them,
        even internally. Sensitive identity fields (BVN, NIN) are stored with restricted access and never returned
        in any API response by default. Every transaction that moves money runs through fraud and velocity checks,
        and accounts without verified identity are blocked from transacting at all. No system is perfectly secure,
        but we treat your financial data with the same seriousness a bank would.
      </p>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep your data',
    body: (
      <p>
        We retain your account and transaction data for as long as your account is active, and for a further period
        afterward as required by Nigerian financial record-keeping regulations. If you delete your account
        (Profile → Delete Account, see <a href="/delete-account">how deletion works</a>), we will remove or anonymize personal data that we are not legally required to retain, and keep the
        minimum transaction records regulation requires.
      </p>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your rights',
    body: (
      <>
        <p>Under the NDPA, you have the right to:</p>
        <ul>
          <li>Access the personal data we hold about you.</li>
          <li>Correct inaccurate or incomplete data.</li>
          <li>Request deletion of your data, subject to our legal retention obligations.</li>
          <li>Object to or restrict certain processing of your data.</li>
          <li>Request a copy of your data in a portable format.</li>
          <li>Lodge a complaint with the Nigeria Data Protection Commission (NDPC) if you believe we have mishandled your data.</li>
        </ul>
        <p>To exercise any of these rights, contact us at <a href="mailto:privacy@paycen.ng">privacy@paycen.ng</a>.</p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children’s privacy',
    body: (
      <p>
        Paycen is a financial service and is not intended for anyone under 18. We do not knowingly collect data from
        children. If we learn an account belongs to someone under 18, we will suspend and remove it.
      </p>
    ),
  },
  {
    id: 'international-transfers',
    title: 'International data transfers',
    body: (
      <p>
        Most of our infrastructure and service providers operate in or serve Nigeria. Where a provider (such as
        Google or Apple, for sign-in) is based outside Nigeria, we rely on that provider&apos;s own compliance with
        internationally recognized data protection standards, and only share the minimum data necessary for the
        sign-in to work.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: (
      <p>
        We may update this policy as our services change. We&apos;ll update the effective date above, and for
        material changes, we&apos;ll notify you in-app or by email before they take effect.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />
      <LegalDocument
        title="Privacy Policy"
        effectiveDate={EFFECTIVE_DATE}
        intro={<p>This policy explains how Paycen collects, uses, shares, and protects your personal data when you use our app and website.</p>}
        sections={sections}
      />
      <PublicFooter />
    </div>
  );
}
