import type { Metadata } from 'next';
import { PublicNav } from '@/components/marketing/PublicNav';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { LegalDocument, type LegalSectionData } from '@/components/marketing/LegalDocument';

export const metadata: Metadata = {
  title: 'Terms of Use — Paycen',
  description: 'The terms that govern your use of the Paycen app and wallet.',
  alternates: { canonical: '/terms' },
};

const EFFECTIVE_DATE = 'December 1, 2026';

const sections: LegalSectionData[] = [
  {
    id: 'acceptance',
    title: 'Acceptance of these terms',
    body: (
      <p>
        By creating a Paycen account or using our app, you agree to these Terms of Use and our{' '}
        <a href="/privacy">Privacy Policy</a>. If you don&apos;t agree, please don&apos;t use Paycen. We may update
        these terms from time to time; continuing to use Paycen after an update means you accept the revised terms.
      </p>
    ),
  },
  {
    id: 'eligibility',
    title: 'Eligibility',
    body: (
      <ul>
        <li>You must be at least 18 years old and able to form a legally binding contract under Nigerian law.</li>
        <li>You must provide accurate, current information when registering, and keep it up to date.</li>
        <li>One person may hold only one Paycen account. Accounts created to work around this — including to farm referral bonuses — may be suspended under the Prohibited Conduct section below.</li>
      </ul>
    ),
  },
  {
    id: 'account-security',
    title: 'Your account and its security',
    body: (
      <p>
        You&apos;re responsible for keeping your password and transaction PIN confidential, and for every action
        taken from your account. Tell us immediately at <a href="mailto:support@paycen.ng">support@paycen.ng</a> if
        you suspect unauthorized access. We offer sign-in through Google and Apple as a convenience — you remain
        responsible for securing whichever method you use.
      </p>
    ),
  },
  {
    id: 'identity-verification',
    title: 'Identity verification is required to transact',
    body: (
      <p>
        To comply with Nigerian anti-money-laundering regulation and to protect every user on the platform, you must
        verify your identity with a valid BVN or NIN before you can spend from your wallet, transfer funds, or
        withdraw to a bank account — this applies to <strong>every</strong> type of transaction, not just
        withdrawals. An unverified account can still receive funds, but cannot move money out. We built this rule
        after confirming real abuse of unverified, throwaway accounts; it exists to keep the platform safe for
        everyone, not as a formality.
      </p>
    ),
  },
  {
    id: 'wallet-and-fees',
    title: 'Your wallet, pricing and fees',
    body: (
      <>
        <p>
          Your Paycen wallet holds a balance in Naira that you fund via card, bank transfer, or USSD. Prices for
          airtime, data, electricity, cable TV and exam pins are shown to you before you confirm a purchase, and
          include our service margin — there are no hidden fees added after you confirm.
        </p>
        <p>
          Purchases are generally final once the underlying service has been delivered (airtime credited, data
          activated, token generated). If a purchase fails on the provider&apos;s side after your wallet has been
          debited, we automatically refund your wallet — you should never need to ask for that refund, but contact
          support if one doesn&apos;t appear.
        </p>
      </>
    ),
  },
  {
    id: 'referrals',
    title: 'Referral program',
    body: (
      <>
        <p>
          When someone registers using your referral code, both of you receive a bonus — but only once the new
          account completes a real, qualifying purchase above our published minimum amount. Bonuses are not paid
          simply for registering, and are not transferable or redeemable for cash outside normal wallet use.
        </p>
        <p>
          We actively monitor the referral program for abuse — mass account creation, transferring bonus funds
          between accounts to cash out, or any other pattern designed to extract value without genuine platform
          use. We may withhold or reverse referral bonuses, freeze related transactions, and suspend or terminate
          any account involved in this kind of abuse, without prior notice.
        </p>
      </>
    ),
  },
  {
    id: 'savings',
    title: 'Savings and group savings (Ajo)',
    body: (
      <p>
        Funds you lock into a savings plan are held until the maturity date you choose when creating the plan and
        cannot be withdrawn early — review the lock period carefully before confirming. Group savings (Ajo) plans
        follow the contribution schedule and payout order set when the group is created; missed contributions can
        delay a group&apos;s payout for every member, not just the one who missed it.
      </p>
    ),
  },
  {
    id: 'prohibited-conduct',
    title: 'Prohibited conduct',
    body: (
      <ul>
        <li>Creating multiple accounts to claim bonuses, promotions, or referral rewards more than once.</li>
        <li>Using Paycen for money laundering, terrorism financing, or any other unlawful purpose.</li>
        <li>Providing false identity information, or using a BVN/NIN that isn&apos;t your own.</li>
        <li>Attempting to reverse-engineer, scrape, or interfere with the platform&apos;s normal operation.</li>
        <li>Using another person&apos;s account or payment details without authorization.</li>
      </ul>
    ),
  },
  {
    id: 'suspension',
    title: 'Suspension and termination',
    body: (
      <p>
        We may suspend or terminate your account, with or without notice, if we reasonably suspect fraud, a
        violation of these terms, a legal or regulatory requirement to do so, or activity that puts other users or
        the platform at risk. Where an account is suspended, funds that aren&apos;t connected to the suspected
        violation remain yours and can be recovered by contacting support once the matter is resolved.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    body: (
      <p>
        Paycen integrates with third-party providers (telecom aggregators, payment processors, identity verification
        services) to deliver its services, and isn&apos;t liable for delays or failures caused by an outage or error
        on their end beyond our reasonable control — though as noted above, a failed purchase is still refunded to
        your wallet. To the fullest extent permitted by Nigerian law, our liability for any claim relating to your
        use of Paycen is limited to the amount involved in the transaction giving rise to the claim.
      </p>
    ),
  },
  {
    id: 'governing-law',
    title: 'Governing law',
    body: (
      <p>
        These terms are governed by the laws of the Federal Republic of Nigeria. Any dispute arising from your use
        of Paycen will be subject to the exclusive jurisdiction of the Nigerian courts.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about these terms can be sent to <a href="mailto:support@paycen.ng">support@paycen.ng</a>.
      </p>
    ),
  },
];

export default function TermsOfUsePage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />
      <LegalDocument
        title="Terms of Use"
        effectiveDate={EFFECTIVE_DATE}
        intro={<p>These terms govern your use of the Paycen app, website, and wallet. Please read them carefully before you create an account.</p>}
        sections={sections}
      />
      <PublicFooter />
    </div>
  );
}
