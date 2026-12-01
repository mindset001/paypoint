'use client';
import { useEffect, useState } from 'react';

// Apple requires offering "Sign in with Apple" as an equal alternative any
// time an app offers a third-party login like Google (App Store Review
// Guideline 4.8) — this only needs to exist inside the native app (the one
// thing actually submitted for review), not on plain web, so unlike
// GoogleSignInButton there is no web fallback here: outside the Capacitor
// shell this renders nothing.
function NativeAppleButton({ onCredential }: { onCredential: (idToken: string, fullName?: { givenName?: string | null; familyName?: string | null }) => void }) {
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    setLoading(true);
    try {
      const { SocialLogin } = await import('@capgo/capacitor-social-login');
      await SocialLogin.initialize({
        // Native iOS Sign in with Apple uses the app's own bundle ID
        // automatically (AuthenticationServices) — no separate client ID to
        // register, unlike Google. Empty redirectUrl per the plugin's own
        // docs: "use empty string for iOS to prevent redirect".
        apple: { redirectUrl: '' },
      });
      const { result } = await SocialLogin.login({ provider: 'apple', options: { scopes: ['name', 'email'] } });
      if ('idToken' in result && result.idToken) {
        onCredential(result.idToken, { givenName: result.profile?.givenName, familyName: result.profile?.familyName });
      }
    } catch {
      // User cancelled, or a real failure — either way nothing actionable
      // to show beyond just not being signed in.
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handlePress}
      disabled={loading}
      className="w-full flex items-center justify-center gap-2.5 border border-gray-300 rounded-lg py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
    >
      <svg width="16" height="16" viewBox="0 0 814 1000" aria-hidden="true" fill="currentColor">
        <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-163.9-39.5c-76.4 0-103.5 40.8-165.9 40.8s-105.8-57-156-124.8C45.6 787.1 0 689 0 596.4c0-165.9 110.9-253.9 219.8-253.9 66.9 0 122.4 41.4 164.3 41.4 39.9 0 102.4-43.8 178.6-43.8 29.1 0 134 2.6 225.4 100.8zM496.8 176.3c32.3-38.2 55.1-91.3 55.1-144.4 0-7.4-.6-14.9-1.9-21-52.5 1.9-115 35.2-152.5 79.6-29.5 34-56.8 86.9-56.8 140.8 0 8.1 1.3 16.2 1.9 18.8 3.2.6 8.4 1.3 13.6 1.3 47.1 0 106.4-31.4 140.6-74.9z"/>
      </svg>
      {loading ? 'Signing in…' : 'Continue with Apple'}
    </button>
  );
}

export function AppleSignInButton({ onCredential }: { onCredential: (idToken: string, fullName?: { givenName?: string | null; familyName?: string | null }) => void }) {
  const [isNative, setIsNative] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    import('@capacitor/core')
      .then(({ Capacitor }) => setIsNative(Capacitor.isNativePlatform()))
      .finally(() => setChecked(true));
  }, []);

  if (!checked || !isNative) return null;
  return <NativeAppleButton onCredential={onCredential} />;
}
