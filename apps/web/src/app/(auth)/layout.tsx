import Image from 'next/image';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden min-h-screen bg-gradient-to-b from-brand-dark via-indigo-950 to-brand-navy flex flex-col">
      {/* soft colour blobs */}
      <div className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div className="pointer-events-none absolute top-40 -left-24 w-72 h-72 rounded-full bg-blue-500/25 blur-3xl" />
      <div className="pointer-events-none absolute top-24 right-10 w-4 h-4 rounded-full bg-amber-300/80" />
      <div className="pointer-events-none absolute top-44 left-10 w-3 h-3 rounded-full bg-pink-300/80" />
      {/* Logo */}
      <div className="relative flex justify-center pt-[max(3rem,calc(env(safe-area-inset-top)+0.75rem))] pb-4 lg:pt-16">
        <div className="bg-white rounded-2xl px-4 py-2.5 shadow-lg">
          <Image src="/icons/wordmark.png" alt="Paycen" width={160} height={41} priority className="h-[38px] w-auto" />
        </div>
      </div>

      {/* Mobile: full-width slide-up card */}
      <div className="flex-1 bg-gray-50 rounded-t-[2.5rem] mt-4 px-6 pt-8 pb-6 overflow-y-auto lg:hidden relative shadow-[0_-12px_40px_rgba(0,0,0,0.25)]">
        {children}
      </div>

      {/* Desktop: centered card over gradient background */}
      <div className="hidden lg:flex flex-1 items-start justify-center pt-4 pb-16 px-6">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl shadow-black/20 px-8 py-10">
          {children}
        </div>
      </div>
    </div>
  );
}
