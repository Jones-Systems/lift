import { Linking } from 'react-native';

/**
 * Opens this app's page in iOS Settings (microphone, speech recognition, notifications).
 * A failure is swallowed on purpose: every caller keeps a non-Settings way to continue, so there is nothing to retry.
 */
export function openAppSettings(): void {
  void Promise.resolve().then(() => Linking.openSettings()).catch(() => undefined);
}
