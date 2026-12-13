import type { Metadata, Viewport } from 'next';
import { type ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';
import { AppSplash } from '@/components/AppSplash';
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  // Resolves canonical and preview-image URLs to the real domain, so copies on
  // other hostnames (e.g. *.vercel.app) point search engines back to it.
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_NG' },
  twitter: { card: 'summary_large_image' },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Paycen',
  },
  // No explicit `icons` override here — Next's file-based convention
  // (app/icon.png, app/apple-icon.png) already covers this, and each needs
  // different treatment: the browser-tab favicon can be fully transparent,
  // but the apple touch icon needs a solid background (iOS renders
  // transparency as black on the home screen).
};

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Needed for env(safe-area-inset-*) to be non-zero on iOS (notch / Dynamic Island).
  viewportFit: 'cover',
};

// Runs before paint so the page never flashes the wrong theme on load.
const THEME_INIT_SCRIPT = `
  try {
    var t = localStorage.getItem('theme');
    if (t === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
`;

// The marketing landing page only makes sense for a first-time visitor in a
// browser tab — someone opening the installed PWA already knows what the
// app is, so skip straight to their dashboard (if still signed in) or the
// login screen. Runs before paint, same as the theme script, so there's no
// landing-page flash before the redirect.
const PWA_ENTRY_SCRIPT = `
  try {
    var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (standalone && window.location.pathname === '/') {
      var hasToken = !!localStorage.getItem('accessToken');
      window.location.replace(hasToken ? '/home' : '/login');
    }
  } catch (e) {}
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PWA_ENTRY_SCRIPT }} />
      </head>
      <body>
        <AppSplash />
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
