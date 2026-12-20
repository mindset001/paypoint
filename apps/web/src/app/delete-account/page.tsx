import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicNav } from '@/components/marketing/PublicNav';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { LegalDocument, type LegalSectionData } from '@/components/marketing/LegalDocument';

export const metadata: Metadata = {
  title: 'Delete Your Account — Paycen',
  description: 'How to delete your Paycen account and what happens to your data.',
  alternates: { canonical: '/delete-account' },
};

const EFFECTIVE_DATE = 'December 9, 2026';

const sections: LegalSectionData[] = [
  {
    id: 'how-to-delete',
    title: 'How to delete your account',
    body: (
      <ol>
        <li>Open the Paycen app (or <Link href="/login">sign in on the web</Link>).</li>
        <li>Go to <strong>Profile → Delete Account</strong>.</li>
        <li>Enter your password (or your transaction PIN if you sign in with Google or Apple), type DELETE, and confirm.</li>
      </ol>
    ),
  },
  {
    id: 'grace-period',
    title: '7-day grace period',
    body: (
      <p>
        Your account is not deleted immediately. It is permanently deleted <strong>7 days</strong> after you confirm.
        If you change your mind, sign in and tap <strong>Keep my account</strong> on the same page before that date.
      </p>
    ),
  },
  {
    id: 'before-you-delete',
    title: 'Before you delete',
    body: (
      <ul>
        <li>Your wallet balance must be zero — withdraw or spend any remaining funds first.</li>
        <li>You must have no active savings lock, and no Ajo plan that is still forming or running.</li>
        <li>If funds arrive or a plan starts during the 7 days, the deletion is cancelled automatically so nothing is lost.</li>
      </ul>
    ),
  },
  {
    id: 'what-is-deleted',
    title: 'What is deleted',
    body: (
      <ul>
        <li>Your name, email address, phone number, profile picture and face verification photo.</li>
        <li>Your BVN/NIN and other identity-verification details.</li>
        <li>Saved bank accounts and in-app notifications.</li>
        <li>Your password, PIN, Google/Apple sign-in links, and the IP addresses we recorded.</li>
        <li>All active sessions are signed out.</li>
      </ul>
    ),
  },
  {
    id: 'what-is-kept',
    title: 'What we keep',
    body: (
      <p>
        Nigerian financial regulation requires us to keep transaction records. These are kept with no name, email,
        phone number or other detail that identifies you. See our <Link href="/privacy">Privacy Policy</Link> for
        details.
      </p>
    ),
  },
  {
    id: 'cant-sign-in',
    title: 'Can’t sign in?',
    body: (
      <p>
        Email <a href="mailto:privacy@paycen.ng">privacy@paycen.ng</a> from the address on your account and we will
        help you delete it.
      </p>
    ),
  },
];

export default function DeleteAccountPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />
      <LegalDocument
        title="Delete Your Account"
        effectiveDate={EFFECTIVE_DATE}
        intro={<p>You can delete your Paycen account and its personal data at any time. Here is how it works.</p>}
        sections={sections}
      />
      <PublicFooter />
    </div>
  );
}
