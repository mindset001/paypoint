import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Signed-in and one-off account screens have nothing to index. Everything else
// is open to all crawlers, AI assistants' crawlers included.
const PRIVATE_PATHS = [
  '/admin', '/home', '/wallet', '/profile', '/transactions', '/notifications', '/receipt',
  '/services', '/airtime', '/data', '/bulk-airtime', '/bulk-data', '/cable', '/electricity',
  '/exam', '/esim', '/savings', '/ajo',
  '/add-phone', '/face-setup', '/set-pin', '/verify-otp', '/forgot-password',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
