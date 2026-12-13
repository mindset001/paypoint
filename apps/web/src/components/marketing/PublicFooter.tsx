import Link from 'next/link';
import Image from 'next/image';

// Extracted from the landing page so /about, /privacy and /terms share the
// exact same footer instead of three more copies — and so the Company
// column's links (previously plain unclickable <p> text) actually go
// somewhere.
const PRODUCT_LINKS = [
  { label: 'Airtime', href: '/airtime' },
  { label: 'Data', href: '/data' },
  { label: 'Electricity', href: '/electricity' },
  { label: 'Cable TV', href: '/cable' },
  { label: 'Exam Pins', href: '/exam' },
];

const COMPANY_LINKS = [
  { label: 'About', href: '/about' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Use', href: '/terms' },
  { label: 'Delete Account', href: '/delete-account' },
];

export function PublicFooter() {
  return (
    <footer className="bg-brand-dark border-t border-white/10 px-5 py-12">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div className="col-span-2 md:col-span-1">
            <div className="bg-white rounded-xl px-2.5 py-1.5 inline-block mb-4">
              <Image src="/icons/wordmark.png" alt="Paycen" width={112} height={29} className="h-[27px] w-auto" />
            </div>
            <p className="text-white/40 text-sm leading-relaxed">
              Nigeria&apos;s fastest digital payments platform. Pay bills, buy airtime and data instantly.
            </p>
          </div>

          <div>
            <p className="text-white/40 text-xs font-semibold uppercase tracking-wide mb-3">Product</p>
            {PRODUCT_LINKS.map(({ label, href }) => (
              <Link key={label} href={href} className="block text-white/60 text-sm py-0.5 hover:text-white/80 transition-colors">{label}</Link>
            ))}
          </div>

          <div>
            <p className="text-white/40 text-xs font-semibold uppercase tracking-wide mb-3">Company</p>
            {COMPANY_LINKS.map(({ label, href }) => (
              <Link key={label} href={href} className="block text-white/60 text-sm py-0.5 hover:text-white/80 transition-colors">{label}</Link>
            ))}
          </div>

          <div>
            <p className="text-white/40 text-xs font-semibold uppercase tracking-wide mb-3">Support</p>
            <a href="mailto:support@paycen.ng" className="block text-white/60 text-sm py-0.5 hover:text-white/80 transition-colors">Contact us</a>
            <p className="text-white/60 text-sm py-0.5">support@paycen.ng</p>
          </div>
        </div>

        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row justify-between gap-2">
          <p className="text-white/30 text-xs">© {new Date().getFullYear()} Paycen. All rights reserved. Powered by Demlinks Digital Innovations.</p>
          <p className="text-white/20 text-xs">A digital payments platform operating in Nigeria.</p>
        </div>
      </div>
    </footer>
  );
}
