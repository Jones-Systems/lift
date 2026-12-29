// Lets someone who is standing up and down know that a timed check-in has started or ended, without looking at the phone.
import { Platform, Vibration } from 'react-native';

type Tones = { ctx: AudioContext };
let tones: Tones | null = null;
/** Browsers allow sound only after a tap, so this runs on the tap that starts the check-in. */
export function readyCue(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return;
  try { tones ??= { ctx: new window.AudioContext() }; void tones.ctx.resume(); } catch { tones = null; }
}
/** One low note to begin, two to end, with a short vibration where the device has one. */
export function cue(kind: 'start' | 'end'): void {
  if (Platform.OS !== 'web') { Vibration.vibrate(kind === 'start' ? 120 : [0, 160, 120, 160]); return; }
  try { navigator.vibrate?.(kind === 'start' ? 120 : [160, 120, 160]); } catch { /* No vibration on this device. */ }
  if (!tones) return;
  const { ctx } = tones, notes = kind === 'start' ? [392] : [392, 294];
  notes.forEach((hz, i) => {
    const at = ctx.currentTime + i * 0.32, tone = ctx.createOscillator(), level = ctx.createGain();
    tone.type = 'sine'; tone.frequency.value = hz; level.gain.setValueAtTime(0, at); level.gain.linearRampToValueAtTime(0.16, at + 0.03); level.gain.exponentialRampToValueAtTime(0.0008, at + 0.55);
    tone.connect(level).connect(ctx.destination); tone.start(at); tone.stop(at + 0.6);
  });
}
