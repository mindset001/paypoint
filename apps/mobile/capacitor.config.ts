import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ng.paycen.app',
  appName: 'Paycen',
  webDir: 'www',
  // Loads the live Next.js app directly instead of bundling a static
  // export — the web app has no server routes/middleware to worry about
  // (every page is a client component calling the separate Express API),
  // so this is a thin native shell that always reflects the real deploy
  // with zero extra build step and no app-store resubmission for content
  // changes. Only an actual native-code change (new plugin, icon, etc.)
  // ever needs a new store submission.
  //
  // Starts at /login, not the marketing landing page — someone who
  // installed the app from the store doesn't need the pitch, and an
  // already-signed-in session (see login/page.tsx) bounces straight to
  // /home from here anyway.
  server: {
    url: 'https://paypoint-web.vercel.app/login',
    cleartext: false,
  },
  // No splash-screen plugin — just the OS-level launch screen every iOS/
  // Android app briefly shows (instant, unavoidable, uses the same dark
  // background so it doesn't clash), then straight into the remote page,
  // which shows its own animated splash (see components/AppSplash.tsx)
  // while it loads.
  //
  // Google's own Identity Services button (used on plain web) is blocked
  // inside an embedded WebView like this one — SocialLogin uses the real
  // native Google Sign-In SDK instead (see components/GoogleSignInButton.tsx),
  // which needs the real iOS/Android client IDs filled in below once they
  // exist (Google Cloud Console — OAuth client, type "iOS", bundle ID
  // ng.paycen.app) and the matching reversed-client-id URL scheme in
  // Info.plist (see ios/App/App/Info.plist).
  //
  // Apple is enabled too — required by App Store Review Guideline 4.8 (any
  // app offering a third-party login like Google must offer Sign in with
  // Apple as an equal alternative). Native iOS needs no client ID of its
  // own (AuthenticationServices uses the app's bundle ID automatically) —
  // just the "Sign in with Apple" capability/entitlement, added in
  // ios/App/App/App.entitlements. See components/AppleSignInButton.tsx.
  plugins: {
    SocialLogin: {
      // Explicit false on every other provider — leaving a key out
      // defaults it to enabled, which would link Facebook/Twitter SDKs
      // we haven't configured (and don't want) for no reason.
      providers: { google: true, facebook: false, apple: true, twitter: false },
    },
  },
};

export default config;
