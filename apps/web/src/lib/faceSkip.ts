// "Do this later" on the face verification screen. New accounts are sent to it
// after sign-in, but can skip and use the app: the server still refuses
// buying, transferring and withdrawing until it's done. After skipping, the
// screen stays out of the way for a day; the banner on Home remains.
const KEY = 'face-setup-skipped-at';
const QUIET_MS = 24 * 60 * 60 * 1000;

export const skipFaceSetup = () => {
  try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage unavailable: it just asks again */ }
};

export const faceSetupSkipped = () => {
  try {
    const at = Number(localStorage.getItem(KEY));
    return at > 0 && Date.now() - at < QUIET_MS;
  } catch {
    return false;
  }
};
