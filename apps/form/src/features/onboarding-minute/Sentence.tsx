// The sentence that is the whole form: plain words with tappable ones in between. A dashed word is a guess,
// a solid one was told to us. When an answer lands, a pen line is drawn under its word.
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { depths, pen } from './flowtokens';
import { chipFor, wordFor, type Draft, type Field } from './model';
import { color, layout, radius, space, stroke, target } from './tokens';
import { Bubble, Pop, T, Tap, useLook } from './ui';

export type Part = string | Field;
const FIELD: Record<Field, string> = {
  goal: 'What you want', experience: 'Experience', minutes: 'Minutes', days: 'Days a week', place: 'Where', kit: 'What you have', ease: 'Go easy on',
};
const isField = (part: Part): part is Field => part in FIELD;

/* ---------------- words ---------------- */

/** The same tappable words in one sideways row, guesses first, each saying enough to stand alone. */
export function WordRow({ draft, order, active, onPick, testID }: { draft: Draft; order: readonly Field[]; active: Field | null; onPick: (field: Field) => void; testID?: string }) {
  const row = useRef<ScrollView | null>(null);
  const at = useRef<Partial<Record<Field, number>>>({});
  const { still } = useLook();
  useEffect(() => { if (active) row.current?.scrollTo({ x: Math.max(0, (at.current[active] ?? 0) - layout.gutter), animated: !still }); }, [active, still]);
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rowWords} testID={testID}>
      {order.map((field, i) => (
        <View key={field} onLayout={(e) => { at.current[field] = e.nativeEvent.layout.x; }}>
          <Word field={field} order={i} draft={draft} active={active === field} onPick={onPick} small says={chipFor(field, draft.answers)} />
        </View>
      ))}
    </ScrollView>
  );
}

export function Sentence({ draft, parts, active, onPick, small, onPicture, testID }: {
  draft: Draft; parts: readonly Part[]; active: Field | null; onPick: (field: Field) => void; small?: boolean;
  /** Over the sky, words that are guesses get a pale wash so they stay easy to read. */
  onPicture?: boolean; testID?: string;
}) {
  const role = small ? 'sentenceSmall' : 'sentence';
  return (
    <View testID={testID} style={s.sentence}>
      {parts.flatMap((part, i) => {
        if (isField(part)) {
          const after = parts[i + 1];
          return [<Word key={part} field={part} order={parts.slice(0, i).filter(isField).length} draft={draft} active={active === part} onPick={onPick} small={small} onPicture={onPicture}
            tail={after && !isField(after) && /^[.,]/.test(after) ? after[0] : undefined} />];
        }
        const text = i > 0 && isField(parts[i - 1]) ? part.replace(/^[.,]\s*/, '') : part;
        return text ? text.split(' ').map((word, w) => <T key={`${i}-${w}`} role={role}>{word}</T>) : [];
      })}
    </View>
  );
}

function Word({ field, order, draft, active, onPick, small, onPicture, tail, says }: {
  field: Field; order: number; draft: Draft; active: boolean; onPick: (field: Field) => void; small?: boolean; onPicture?: boolean; tail?: string;
  /** What is shown when there is no sentence around it. */
  says?: string;
}) {
  const look = useLook();
  const word = wordFor(field, draft.answers);
  const told = !!draft.told[field];
  const height = small ? layout.wordSmall : layout.word;
  return (
    <Bubble order={order} depth={depths.words[order % depths.words.length]} style={s.most}>
      <Pop when={word} style={s.wordWrap}>
        <View style={s.shrink}>
          <Tap testID={`minute-word-${field}`} accessibilityRole="button" accessibilityState={{ expanded: active }}
            accessibilityLabel={`${FIELD[field]}: ${word}. ${told ? 'You told us.' : 'Our guess.'}`} accessibilityHint="Changes this answer"
            onPress={() => onPick(field)}
            style={s.touch}>
            <View style={[s.word, { minHeight: height, borderColor: look.ink },
              told ? { backgroundColor: look.easy ? look.creamDeep : onPicture ? color.cream : color.sky[0][0], borderStyle: 'solid', borderColor: look.easy ? look.ink : color.clear }
                : { backgroundColor: onPicture ? color.wash : color.clear },
              active && { backgroundColor: look.ink, borderColor: look.ink, borderStyle: 'solid' }]}>
              {/* The stop or comma stays with its word, so it never floats off on its own. */}
              <T role={small ? 'sentenceSmall' : 'sentence'} tint={active ? color.onInk : look.ink} style={s.wordText}>{says ?? `${word}${tail ?? ''}`}</T>
              <PenLine word={word} tint={active ? color.onInk : color.action} />
            </View>
          </Tap>
        </View>
      </Pop>
    </Bubble>
  );
}

/** Drawn left to right under a word that has just changed, then it dries and fades. */
function PenLine({ word, tint }: { word: string; tint: string }) {
  const { still } = useLook();
  const drawn = useSharedValue(0), ink = useSharedValue(0);
  const was = useRef(word);
  useEffect(() => {
    if (was.current === word) return undefined;
    was.current = word;
    if (still) return undefined;
    const opts = { reduceMotion: ReduceMotion.Never };
    drawn.value = 0;
    ink.value = 1;
    drawn.value = withTiming(1, { duration: pen.drawMs, easing: Easing.inOut(Easing.quad), ...opts });
    ink.value = withSequence(withTiming(1, { duration: pen.drawMs, ...opts }), withDelay(pen.holdMs, withTiming(0, { duration: pen.dryMs, ...opts }), ReduceMotion.Never));
    return () => { cancelAnimation(drawn); cancelAnimation(ink); };
  }, [word, still, drawn, ink]);
  const line = useAnimatedStyle(() => ({ opacity: ink.value, transform: [{ scaleX: Math.max(0.001, drawn.value) }] }));
  return <Reanimated.View pointerEvents="none" style={[s.pen, { backgroundColor: tint }, line]} />;
}

const s = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: layout.wordGap, rowGap: 0 },
  rowWords: { gap: space.s8, paddingHorizontal: layout.gutter },
  most: { maxWidth: '100%' },
  wordWrap: { maxWidth: '100%', flexDirection: 'row', alignItems: 'flex-end' },
  shrink: { flexShrink: 1 },
  /** The whole height of a line is the target, a little taller than the word looks. */
  touch: { minHeight: target.min, justifyContent: 'center' },
  word: { borderRadius: layout.wordPad, borderWidth: stroke.thin, borderStyle: 'dashed', paddingHorizontal: space.s10, justifyContent: 'center' },
  wordText: { lineHeight: undefined },
  pen: { position: 'absolute', left: space.s10, right: space.s10, bottom: space.s4, height: space.s2, borderRadius: radius.pill, transformOrigin: 'left' },
});
