import type { Metadata } from 'next';
import { PublicNav } from '@/components/marketing/PublicNav';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { SUPPORT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions — Paycen',
  description: 'How Paycen works: funding your wallet, buying airtime and data, paying bills, verification, refunds and account deletion.',
  alternates: { canonical: '/faq' },
};

// Plain-text answers: the same strings are shown on the page and given to
// search engines as structured data, so the two can't drift apart. Keep them
// consistent with the Terms of Use.
const FAQS = [
  {
    q: 'What is Paycen?',
    a: 'Paycen is a Nigerian bill-payment wallet. You add money in Naira and use it to buy airtime and data, pay electricity bills, renew cable TV and buy exam pins.',
  },
  {
    q: 'How do I create a Paycen account?',
    a: 'Sign up with your name, email address, phone number and a password, then enter the code sent to your email. You must be at least 18, and each person may hold one account.',
  },
  {
    q: 'How do I fund my wallet?',
    a: 'You can fund your Paycen wallet by card, bank transfer or USSD.',
  },
  {
    q: 'Which bills can I pay with Paycen?',
    a: 'Airtime and data (including bulk purchases), electricity, DStv, GOtv and StarTimes subscriptions, and exam pins.',
  },
  {
    q: 'Do I need to verify my identity?',
    a: 'Yes. You must verify with a valid BVN or NIN before you can spend from your wallet, transfer money or withdraw. An unverified account can still receive funds.',
  },
  {
    q: 'What happens if a purchase fails after my wallet is debited?',
    a: 'Your wallet is refunded automatically. Contact support if the refund does not appear.',
  },
  {
    q: 'Are there hidden fees?',
    a: 'No. Prices are shown before you confirm a purchase and include our service margin. Nothing is added after you confirm.',
  },
  {
    q: 'What is Ajo on Paycen?',
    a: 'Ajo is group savings. Members contribute on a set schedule and are paid out in the order fixed when the group is created.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Go to Profile, then Delete Account. Your wallet must be empty, with no active savings lock or unfinished Ajo plan. The account is deleted 7 days later and you can cancel before then.',
  },
  {
    q: 'How do I contact support?',
    a: `Email ${SUPPORT_EMAIL}.`,
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
};

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <PublicNav />
      <main className="max-w-3xl mx-auto px-5 py-12 lg:py-16">
        <h1 className="text-gray-900 text-3xl md:text-4xl font-black mb-10">Frequently asked questions</h1>
        <div className="flex flex-col gap-8">
          {FAQS.map(({ q, a }) => (
            <section key={q}>
              <h2 className="text-gray-900 text-lg font-bold mb-2">{q}</h2>
              <p className="text-gray-600 text-sm leading-relaxed">{a}</p>
            </section>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
