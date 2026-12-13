import type { Metadata } from 'next';
import Link from 'next/link';
import { Shield, Zap, Users, TrendingUp, Heart, Target, ArrowRight } from 'lucide-react';
import { PublicNav } from '@/components/marketing/PublicNav';
import { PublicFooter } from '@/components/marketing/PublicFooter';

export const metadata: Metadata = {
  title: 'About — Paycen',
  description: 'Paycen is Nigeria\'s fastest digital payments platform — pay bills, buy airtime and data, and manage your money in one wallet.',
  alternates: { canonical: '/about' },
};

const VALUES = [
  { icon: Zap, title: 'Speed', desc: 'Every purchase lands instantly — no waiting, no "processing" screens that never resolve.' },
  { icon: Shield, title: 'Trust', desc: 'Your money and your identity are protected with bank-grade security and real identity verification.' },
  { icon: Heart, title: 'Fairness', desc: 'Transparent pricing, honest markups, and a referral program that rewards real usage — not abuse.' },
  { icon: Target, title: 'Reliability', desc: 'If a purchase ever fails on our end, your wallet is refunded automatically. No chasing support for days.' },
];

const STATS = [
  { icon: Users, value: '100+', label: 'Accounts created' },
  { icon: TrendingUp, value: '5', label: 'Bill services' },
  { icon: Zap, value: 'Instant', label: 'Delivery on every purchase' },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicNav />

      {/* Hero */}
      <section className="relative bg-brand-dark overflow-hidden">
        <div className="absolute top-10 right-0 w-96 h-96 bg-brand-blue/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-green-500/10 rounded-full blur-3xl" />
        <div className="relative max-w-4xl mx-auto px-5 lg:px-8 py-20 lg:py-28 text-center">
          <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-full px-3 py-1 mb-6">
            <span className="w-2 h-2 bg-green-400 rounded-full" />
            <span className="text-white/80 text-xs font-medium">About Paycen</span>
          </div>
          <h1 className="text-white font-black text-4xl md:text-5xl leading-tight mb-6">
            Nigeria&apos;s money, <span className="text-brand-blue">made simple.</span>
          </h1>
          <p className="text-white/60 text-base lg:text-lg leading-relaxed max-w-2xl mx-auto">
            Paycen started with a simple frustration: paying for airtime, data, electricity and cable TV in Nigeria
            meant juggling five different apps, USSD codes that time out, and agents who close early. We built one
            wallet that does all of it, instantly, at a fair price.
          </p>
        </div>
      </section>

      {/* Story */}
      <section className="px-5 py-16 lg:py-24">
        <div className="max-w-3xl mx-auto">
          <p className="text-brand-blue text-xs font-bold uppercase tracking-widest mb-3">Our story</p>
          <h2 className="text-gray-900 text-2xl md:text-3xl font-black mb-6">Built for how Nigerians actually pay</h2>
          <div className="text-gray-600 leading-relaxed space-y-4">
            <p>
              Paycen is operated by Demlinks Digital Innovations, built to solve a problem every Nigerian has run into:
              recharging a phone or paying a DStv subscription shouldn&apos;t require three apps and a trip to a
              roadside agent. We partner directly with licensed payment processors and telecom aggregators so that
              every airtime top-up, data bundle, electricity token and cable subscription lands in seconds, at
              transparent, published rates — no hidden markup, no &quot;try again later.&quot;
            </p>
            <p>
              As we&apos;ve grown, we&apos;ve had to grow up fast on the things that matter in a money app: real
              identity verification (BVN/NIN) before anyone can move money off the platform, fraud monitoring on
              every transaction, and a support team that actually resolves issues instead of forwarding tickets.
              Those aren&apos;t features we added for show — they&apos;re the reason you can trust a wallet with your
              money in the first place.
            </p>
            <p>
              Today, Paycen supports airtime and data across all major Nigerian networks, electricity tokens for
              every DisCo, cable TV subscriptions, exam pins, a savings and group-savings (Ajo) product, and a
              referral program that rewards people for genuinely introducing friends to the platform — not for
              gaming it.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="bg-gray-50 px-5 py-16 lg:py-24">
        <div className="max-w-6xl mx-auto">
          <p className="text-brand-blue text-xs font-bold uppercase tracking-widest mb-3 text-center">What we stand for</p>
          <h2 className="text-gray-900 text-2xl md:text-3xl font-black mb-12 text-center">The principles behind every feature</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {VALUES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center mb-4">
                  <Icon size={20} />
                </div>
                <h3 className="text-gray-900 font-bold mb-2">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="px-5 py-16 lg:py-20">
        <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
          {STATS.map(({ icon: Icon, value, label }) => (
            <div key={label}>
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center mx-auto mb-3">
                <Icon size={22} />
              </div>
              <p className="text-gray-900 text-3xl font-black">{value}</p>
              <p className="text-gray-500 text-sm mt-1">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-dark px-5 py-16 lg:py-20">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-white text-2xl md:text-3xl font-black mb-4">Ready to simplify your bills?</h2>
          <p className="text-white/60 mb-8">Join Paycen and pay for everything from one wallet.</p>
          <Link href="/register"
            className="inline-flex items-center gap-2 bg-brand-blue text-white font-semibold px-7 py-3.5 rounded-xl hover:bg-primary-700 transition-all hover:shadow-lg hover:shadow-blue-500/30 active:scale-95">
            Create free account <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
