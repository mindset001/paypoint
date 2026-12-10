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
