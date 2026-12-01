import Link from 'next/link';
import Image from 'next/image';

// Shared top nav for every public (logged-out) page — landing, about,
// privacy, terms. Lighter than the landing page's own nav (no in-page
// anchor links like #services, since those sections don't exist here).
export function PublicNav() {
  return (
    <nav className="sticky top-0 z-50 bg-brand-dark/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-5 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="bg-white rounded-xl px-2.5 py-1.5 shadow-sm inline-block">
          <Image src="/icons/wordmark.png" alt="Paycen" width={128} height={33} className="h-[30px] w-auto" />
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/login" className="text-white/70 text-sm font-medium px-4 py-2 hover:text-white transition-colors">
            Sign in
          </Link>
          <Link href="/register"
            className="bg-brand-blue text-white text-sm font-semibold px-5 py-2 rounded-xl hover:bg-primary-700 transition-all hover:shadow-lg hover:shadow-blue-500/30 active:scale-95">
            Get started
          </Link>
        </div>
      </div>
    </nav>
  );
}
