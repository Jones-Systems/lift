// Counting out loud, so that a set can be filmed from across the room. Whatever is spoken is also the large words on
// the screen, so nothing depends on hearing it. On the web this uses only a voice that is stored on the device itself,
// so no words are sent anywhere, and only after the person has pressed something here. Everywhere else it stays quiet.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

type LocalVoice = Readonly<{ lang: string; localService: boolean; default: boolean }>;
type Speech = { getVoices: () => readonly LocalVoice[]; speak: (utterance: object) => void; cancel: () => void };
type Utterance = { voice: LocalVoice | null; lang: string };
type Scope = { speechSynthesis?: Speech; SpeechSynthesisUtterance?: new (text: string) => Utterance };

const scope = (): Scope | null => (Platform.OS === 'web' ? (globalThis as Scope) : null);

/** A voice that lives on this device, or null. A voice that would need a network is never used. */
function localVoice(speech: Speech): LocalVoice | null {
  const here = speech.getVoices().filter((voice) => voice.localService === true && /^en/i.test(voice.lang));
  return here.find((voice) => voice.default) ?? here[0] ?? null;
}

function hush() { scope()?.speechSynthesis?.cancel(); }

export type ScanVoice = Readonly<{
  on: boolean;
  setOn: (on: boolean) => void;
  /** Call from the person's own press: nothing is spoken before one. */
  allow: () => void;
  say: (words: string) => void;
  hush: () => void;
}>;

export function useScanVoice(): ScanVoice {
  const [on, setOnState] = useState(true);
  const wanted = useRef(true);
  const allowed = useRef(false);

  const allow = useCallback(() => {
    allowed.current = true;
    // Some browsers only start loading their voices when they are first asked for them.
    scope()?.speechSynthesis?.getVoices();
  }, []);
  const setOn = useCallback((next: boolean) => {
    wanted.current = next;
    setOnState(next);
    if (next) allow();
    else hush();
  }, [allow]);
  const say = useCallback((words: string) => {
    const { speechSynthesis: speech, SpeechSynthesisUtterance: Utter } = scope() ?? {};
    if (!speech || !Utter || !wanted.current || !allowed.current) return;
    const voice = localVoice(speech);
    if (!voice) return;
    const utterance = new Utter(words);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    speech.cancel();
    speech.speak(utterance);
  }, []);
  useEffect(() => hush, []);
  return useMemo(() => ({ on, setOn, allow, say, hush }), [allow, on, say, setOn]);
}
