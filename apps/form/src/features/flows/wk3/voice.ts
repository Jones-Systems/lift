// Says the cue aloud with the browser's own voice. Nothing is recorded or sent. Where there is no voice, it stays quiet.
import { Platform } from 'react-native';

const voice = (): SpeechSynthesis | null => (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
export const canSpeak = (): boolean => voice() !== null;
/** Only the newest cue matters, so it cuts off whatever was being said. */
export function say(words: string): void { const v = voice(); if (!v) return; v.cancel(); const u = new SpeechSynthesisUtterance(words); u.lang = 'en-US'; u.rate = 0.95; v.speak(u); }
export function hush(): void { voice()?.cancel(); }

/** Keeps the screen lit while the phone lies on the floor. Browsers that cannot do it simply let it dim. */
export function stayAwake(): () => void {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return () => undefined;
  let lock: WakeLockSentinel | null = null, over = false;
  const ask = () => { if (!document.hidden) navigator.wakeLock.request('screen').then((l) => { if (over) void l.release(); else lock = l; }).catch(() => undefined); };
  ask(); document.addEventListener('visibilitychange', ask);
  return () => { over = true; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => undefined); };
}
