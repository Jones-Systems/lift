// Reads the coach's replies aloud with the browser's own voice. Where there is none, the switch for it is not shown.
import { Platform } from 'react-native';

type Voice = { cancel: () => void; speak: (words: object) => void };
type Spoken = new (text: string) => object;
const voiceOf = () => (Platform.OS === 'web' ? (globalThis as { speechSynthesis?: Voice }).speechSynthesis : undefined);
const wordsOf = () => (globalThis as { SpeechSynthesisUtterance?: Spoken }).SpeechSynthesisUtterance;

export const canSpeak = () => !!voiceOf() && !!wordsOf();
export const hush = () => voiceOf()?.cancel();
export function speak(text: string) {
  const Words = wordsOf();
  hush();
  if (Words && text) voiceOf()?.speak(new Words(text));
}
