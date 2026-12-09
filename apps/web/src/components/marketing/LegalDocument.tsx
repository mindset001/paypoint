import Link from 'next/link';

export interface LegalSectionData {
  id: string;
  title: string;
  body: React.ReactNode;
}

// Shared shell for /privacy and /terms — a sticky in-page table of contents
// on desktop (hidden on mobile, where a long anchor list just adds noise)
// and consistent prose styling so legal copy doesn't have to repeat its own
// heading/paragraph classes section by section.
export function LegalDocument({ title, effectiveDate, intro, sections }: {
  title: string;
  effectiveDate: string;
  intro: React.ReactNode;
  sections: LegalSectionData[];
}) {
  return (
    <div className="bg-brand-dark">
      <div className="max-w-5xl mx-auto px-5 lg:px-8 py-16 lg:py-20">
        <p className="text-brand-blue text-xs font-bold uppercase tracking-widest mb-3">Legal</p>
        <h1 className="text-white font-black text-3xl md:text-4xl mb-3">{title}</h1>
        <p className="text-white/40 text-sm mb-8">Effective {effectiveDate}</p>
        <div className="text-white/60 leading-relaxed max-w-3xl">{intro}</div>
      </div>

      <div className="bg-white">
        <div className="max-w-5xl mx-auto px-5 lg:px-8 py-12 lg:py-16 grid lg:grid-cols-[220px_1fr] gap-12">
          {/* Table of contents — desktop only */}
          <nav className="hidden lg:block sticky top-20 self-start">
            <p className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-3">On this page</p>
            <ul className="space-y-2">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-gray-500 text-sm hover:text-brand-blue transition-colors">{s.title}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0 space-y-10">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-20">
                <h2 className="text-gray-900 text-lg font-bold mb-3">{i + 1}. {s.title}</h2>
                <div className="text-gray-600 text-sm leading-relaxed space-y-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1.5 [&_strong]:text-gray-900 [&_strong]:font-semibold [&_a]:text-brand-blue [&_a]:underline">
                  {s.body}
                </div>
              </section>
            ))}

            <div className="border-t border-gray-100 pt-8 text-sm text-gray-500">
              Questions about this {title.toLowerCase()}? Contact us at{' '}
              <a href="mailto:privacy@paycen.ng" className="text-brand-blue underline">privacy@paycen.ng</a>, or see our{' '}
              <Link href="/about" className="text-brand-blue underline">About</Link> page.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
