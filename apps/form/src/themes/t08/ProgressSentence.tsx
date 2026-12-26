// A sentence with words you can change. It is the filter on Progress and in the history: each coloured word opens a slip
// of pencilled choices laid over the page, so nothing below it moves.
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useThemeText } from '../core/useFormApp';
import { blot, c, layer, paint, PaperCard, PencilCircle, Reveal, size, sp, Tap, Txt, Underline, type PaintName } from './kit';

export type Choice = {
  key: string;
  /** Heading of the slip and what a screen reader hears before the word: `What to show`. */
  title: string;
  value: string;
  options: readonly { id: string; label: string; /** What the sentence says, when it differs from the choice. */ word?: string; tone?: PaintName }[];
  onPick: (id: string) => void;
};

export function Sentence({ parts, tone = 'plum' }: { parts: readonly (string | Choice)[]; tone?: PaintName }) {
  const [open, setOpen] = useState<string | null>(null);
  const { width, height } = useWindowDimensions();
  // At large text the heading size is capped, so a choice of two words keeps to one line.
  const role = useThemeText().large ? 'heading' : 'lead';
  const close = () => setOpen(null);
  const place = useRef<View>(null);
  // On the web, Escape or a press anywhere else closes the slip, and the keyboard goes back to the word it came from.
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return undefined;
    const before = document.activeElement;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(null); };
    const press = (event: PointerEvent) => { const here = place.current as unknown as HTMLElement | null; if (event.target instanceof Node && here && !here.contains(event.target)) setOpen(null); };
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', press);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', press); if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); };
  }, [open]);
  const choice = parts.find((part): part is Choice => typeof part !== 'string' && part.key === open);
  return (
    <View ref={place} style={styles.sentence}>
      {choice ? <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={close} style={[styles.behind, { width, top: -height, height: height * 3 }]} /> : null}
      <View style={styles.words}>
        {parts.map((part) => {
          if (typeof part === 'string') return <Txt key={part} role={role}>{part}</Txt>;
          const picked = part.options.find((option) => option.id === part.value) ?? part.options[0];
          const word = picked.word ?? picked.label;
          const here = open === part.key;
          return (
            <Tap key={part.key} accessibilityLabel={`${part.title}: ${word}`} accessibilityHint="Opens the choices" accessibilityState={{ expanded: here }}
              onPress={() => setOpen(here ? null : part.key)} style={styles.word}>
              <Underline key={word} color={paint[tone].deep} seed={part.key.length + word.length} width={2.4} double={here} style={styles.inked}>
                <Txt role={role} color={paint[tone].deep}>{word}</Txt>
              </Underline>
              <Svg width={11} height={10} viewBox="0 0 12 10"><Path d={here ? 'M1.5 7.6C3.4 5.8 4.8 4 6 2C7.4 4 8.8 5.8 10.6 7.4' : 'M1.5 2.4C3.4 4.2 4.8 6 6 8C7.4 6 8.8 4.2 10.6 2.6'} fill="none" stroke={paint[tone].deep} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </Tap>
          );
        })}
      </View>
      {choice ? (
        <View style={styles.slipPlace}>
          <Reveal key={choice.key} tilt={-3} rise={-16}>
            <PaperCard seed={choice.key.length + 2} tilt={-0.5} tape="right" style={styles.slip}>
              <Txt role="handSmall" color={c.pencil}>{choice.title}</Txt>
              <View accessibilityRole="radiogroup" accessibilityLabel={choice.title} style={styles.options}>
                {choice.options.map((option, i) => {
                  const on = option.id === choice.value;
                  return (
                    <Tap key={option.id} accessibilityRole="radio" aria-checked={on} accessibilityState={{ checked: on }} accessibilityLabel={option.label} onPress={() => { choice.onPick(option.id); close(); }} style={styles.option}>
                      <PencilCircle on={on} seed={i + 3} spread={3} color={c.ink} style={styles.ringed}>
                        {option.tone ? <Svg width={16} height={16} viewBox="-1 -1 16 16"><Path d={blot(14, 14, i + 2, 0.1, 9)} fill={paint[option.tone].mid} stroke={paint[option.tone].deep} strokeWidth={1} /></Svg> : null}
                        <Txt role="label" style={styles.shrink}>{option.label}</Txt>
                      </PencilCircle>
                    </Tap>
                  );
                })}
              </View>
            </PaperCard>
          </Reveal>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sentence: { zIndex: layer.nav },
  behind: { position: 'absolute', left: -size.page },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp[4] },
  word: { flexDirection: 'row', alignItems: 'center', gap: sp[2], flexShrink: 1, maxWidth: '100%' },
  inked: { alignSelf: 'center', flexShrink: 1 },
  shrink: { flexShrink: 1 },
  slipPlace: { position: 'absolute', left: 0, right: 0, top: '100%', paddingTop: sp[6] },
  slip: { paddingHorizontal: sp[16], paddingTop: sp[14], paddingBottom: sp[12] },
  options: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[4] },
  option: { justifyContent: 'center', maxWidth: '100%' },
  ringed: { flexDirection: 'row', flexShrink: 1, gap: sp[6], paddingHorizontal: sp[10], paddingVertical: sp[8] },
});
