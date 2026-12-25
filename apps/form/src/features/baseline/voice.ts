// The guide's voice, behind a port so recorded clips can replace it later. Every line is also on screen, and
// nothing in the check ever waits for the voice. No words leave the device: only voices installed on it are used.
import { AccessibilityInfo, Platform } from 'react-native';
import type { GuideLine } from './protocol';

export type Spoken = 'spoken' | 'failed';
export interface GuideVoice {
  /** Names the voice in use, for example when a recorded one replaces it. */
  readonly id: string;
  /** Resolves when the line ends. `stop` may leave it unresolved. */
  speak(line: GuideLine): Promise<Spoken>;
  stop(): void;
}

export type ReaderState = { readonly status: 'idle' | 'speaking' | 'paused'; readonly at: number; readonly failed: boolean };
/** A voice that never reports back is treated as broken after this long. */
export const LINE_LIMIT_MS = 20_000;

/** Reads lines in order. Pausing keeps the place; resuming starts the unfinished line again. */
export class GuideReader {
  private run = 0;
  private lines: readonly GuideLine[] = [];
  private watch: ReturnType<typeof setTimeout> | null = null;
  state: ReaderState = { status: 'idle', at: 0, failed: false };

  constructor(private readonly voice: GuideVoice, private readonly onChange: (state: ReaderState) => void = () => undefined) {}

  say(lines: readonly GuideLine[]): void {
    this.cut();
    this.lines = lines;
    void this.play(0);
  }
  repeat(): void { this.say(this.lines); }
  pause(): void {
    if (this.state.status !== 'speaking') return;
    this.cut();
    this.put({ ...this.state, status: 'paused' });
  }
  resume(): void { if (this.state.status === 'paused') void this.play(this.state.at); }
  /** Ends speech for good. Nothing starts again by itself. */
  stop(): void {
    this.cut();
    this.lines = [];
    this.put({ status: 'idle', at: 0, failed: this.state.failed });
  }

  private cut(): void {
    this.run += 1;
    if (this.watch) clearTimeout(this.watch);
    this.watch = null;
    try { this.voice.stop(); } catch { /* A voice that cannot stop has nothing left to say. */ }
  }
  private put(state: ReaderState): void { this.state = state; this.onChange(state); }
  private async play(from: number): Promise<void> {
    const run = ++this.run;
    for (let at = from; at < this.lines.length; at++) {
      this.put({ status: 'speaking', at, failed: false });
      const outcome = await this.speak(this.lines[at]!);
      if (run !== this.run) return;
      if (outcome === 'failed') { this.cut(); this.put({ status: 'idle', at, failed: true }); return; }
    }
    this.put({ status: 'idle', at: 0, failed: false });
  }
  private async speak(line: GuideLine): Promise<Spoken> {
    let watch: ReturnType<typeof setTimeout> | null = null;
    const late = new Promise<Spoken>((resolve) => { watch = this.watch = setTimeout(() => resolve('failed'), LINE_LIMIT_MS); });
    try { return await Promise.race([this.voice.speak(line), late]); }
    catch { return 'failed'; }
    finally { if (watch) clearTimeout(watch); }
  }
}

/** How long to wait for word that a line ended. None comes if, say, the screen reader is turned off halfway. */
const unheard = (text: string) => Math.min(2_000 + text.length * 100, LINE_LIMIT_MS - 1_000);

/**
 * Uses the phone's screen reader when one is on, so two voices never talk over each other. The app cannot cut it off,
 * so it gets one line at a time: after Stop or Pause it can finish the line it has, and nothing else is waiting.
 */
export function screenReaderVoice(): GuideVoice {
  let finish: (() => void) | null = null;
  return {
    id: 'screen-reader',
    speak: (line) => new Promise((resolve) => {
      const heard = AccessibilityInfo.addEventListener('announcementFinished', ({ announcement }) => { if (announcement === line.text) done(); });
      const late = setTimeout(() => done(), unheard(line.text));
      const done = () => { heard.remove(); clearTimeout(late); finish = null; resolve('spoken'); };
      finish = done;
      AccessibilityInfo.announceForAccessibilityWithOptions(line.text, { queue: true });
    }),
    stop() { finish?.(); },
  };
}

type Synth = Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>;
/** The browser's own voice. A voice that is not installed on this device would send the words to a service, so it is not used. */
export function browserVoice(synth: Synth, Utterance: typeof SpeechSynthesisUtterance): GuideVoice | null {
  const installed = () => synth.getVoices().find((voice) => voice.localService && voice.lang.toLowerCase().startsWith('en')) ?? null;
  if (!installed()) return null;
  return {
    id: 'browser',
    speak: (line) => new Promise((resolve) => {
      const voice = installed();
      if (!voice) { resolve('failed'); return; }
      const words = new Utterance(line.text);
      words.voice = voice;
      words.lang = voice.lang;
      words.onend = () => resolve('spoken');
      words.onerror = () => resolve('failed');
      synth.speak(words);
    }),
    stop: () => synth.cancel(),
  };
}

/** Browsers may load their voices only after the first question about them. */
const voicesLoaded = (synth: SpeechSynthesis) => new Promise<void>((resolve) => {
  if (synth.getVoices().length) { resolve(); return; }
  const done = () => { clearTimeout(late); synth.removeEventListener?.('voiceschanged', done); resolve(); };
  const late = setTimeout(done, 1_000);
  synth.addEventListener?.('voiceschanged', done);
});

/** The voice for this device right now, or null when it has none and the words on screen carry the guide. */
export async function deviceVoice(): Promise<GuideVoice | null> {
  // Only phones are asked about a screen reader: the web build cannot tell, and always answers yes.
  if (Platform.OS !== 'web') return await AccessibilityInfo.isScreenReaderEnabled().catch(() => false) ? screenReaderVoice() : null;
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance !== 'function') return null;
  await voicesLoaded(window.speechSynthesis);
  return browserVoice(window.speechSynthesis, SpeechSynthesisUtterance);
}
