// Fingerprint / Face ID — native app only. The website, and app builds that
// predate the plugin, report unsupported and show none of this.
import { Capacitor } from '@capacitor/core';
import { NativeBiometric, AccessControl } from '@capgo/capacitor-native-biometric';

const PIN_SERVER = 'ng.paycen.app.pin';
const lockKey = (userId: string) => `bio:lock:${userId}`;
const payKey = (userId: string) => `bio:pay:${userId}`;

export const PAY_DISABLED_EVENT = 'paycen:biometric-pay-disabled';

const hasPlugin = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('NativeBiometric');

export const isBiometricSupported = async () => {
  if (!hasPlugin()) return false;
  try {
    return (await NativeBiometric.isAvailable()).isAvailable;
  } catch {
    return false;
  }
};

export const isLockEnabled = (userId: string) => hasPlugin() && localStorage.getItem(lockKey(userId)) === '1';
export const isPayEnabled = (userId: string) => hasPlugin() && localStorage.getItem(payKey(userId)) === '1';

// Resolves false if the user cancels or the scan fails.
export const verifyBiometric = async (reason: string) => {
  try {
    await NativeBiometric.verifyIdentity({ reason, title: 'Paycen', subtitle: reason });
    return true;
  } catch {
    return false;
  }
};

export const setLockEnabled = (userId: string, on: boolean) => {
  if (on) localStorage.setItem(lockKey(userId), '1');
  else localStorage.removeItem(lockKey(userId));
};

// The PIN goes into the Keychain / Keystore behind a key that only unlocks
// after a biometric scan, and is dropped if the enrolled fingerprints change.
export const enableBiometricPay = async (userId: string, pin: string) => {
  await NativeBiometric.setCredentials({
    server: PIN_SERVER,
    username: userId,
    password: pin,
    accessControl: AccessControl.BIOMETRY_CURRENT_SET,
  });
  localStorage.setItem(payKey(userId), '1');
};

export const disableBiometricPay = async (userId?: string) => {
  if (userId) localStorage.removeItem(payKey(userId));
  if (!hasPlugin()) return;
  window.dispatchEvent(new Event(PAY_DISABLED_EVENT));
  try { await NativeBiometric.deleteCredentials({ server: PIN_SERVER }); } catch {}
};

// Returns null if cancelled or unavailable; the user can still type the PIN.
export const readPinWithBiometric = async (userId: string) => {
  try {
    const saved = await NativeBiometric.getSecureCredentials({
      server: PIN_SERVER,
      title: 'Confirm payment',
      reason: 'Confirm this payment',
    });
    return saved.username === userId ? saved.password : null;
  } catch {
    return null;
  }
};

// An expired session is not a sign-out: drop the stored login but keep this
// phone's fingerprint settings, so they work again after the password.
export const clearStorageKeepingBiometrics = () => {
  Object.keys(localStorage)
    .filter((key) => !key.startsWith('bio:'))
    .forEach((key) => localStorage.removeItem(key));
};

// Someone else signing in on this phone must not inherit the previous
// person's settings or stored PIN.
export const forgetOtherAccounts = (userId: string) => {
  const others = Object.keys(localStorage).filter((key) => key.startsWith('bio:') && !key.endsWith(`:${userId}`));
  if (!others.length) return;
  const hadStoredPin = others.some((key) => key.startsWith('bio:pay:'));
  others.forEach((key) => localStorage.removeItem(key));
  if (hadStoredPin) disableBiometricPay();
};
