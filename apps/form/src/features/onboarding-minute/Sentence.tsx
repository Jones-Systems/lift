// The sentence that is the whole form: plain words with tappable ones in between. A dashed word is a guess,
// a solid one was told to us. Picked answers rise from the tray like a bubble and land in their word.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { wordFor, type Draft, type Field } from './model';
import { color, layout, motion, radius, space, stroke } from './tokens';
import { Pop, T, Tap, useLook } from './ui';

export type Part = string | Field;
const FIELD: Record<Field, string> = {
  goal: 'What you want', experience: 'Experience', minutes: 'Minutes', days: 'Days a week', place: 'Where', kit: 'What you have', ease: 'Go easy on',
};
const isField = (part: Part): part is Field => part in FIELD;

/* ---------------- flight ---------------- */

type Box = { x: number; y: number; width: number; height: number };
type Flight = { id: number; label: string; from: Box; to: Box };
type FlightApi = {
  /** Sends a copy of the tapped option up to its word. Purely for the eye: the answer is already in. */
  fly: (from: RefObject<View | null>, field: Field, label: string) => void;
  slot: (field: Field, node: View | null) => void;
};
const FlightContext = createContext<FlightApi>({ fly: () => {}, slot: () => {} });
export const useFlight = () => useContext(FlightContext);

const measure = (node: View | null) => new Promise<Box | null>((resolve) => {
  if (!node?.measureInWindow) { resolve(null); return; }
  node.measureInWindow((x, y, width, height) => resolve(width > 0 ? { x, y, width, height } : null));
});

export function FlightLayer({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const root = useRef<View | null>(null);
  const slots = useRef<Partial<Record<Field, View | null>>>({});
  const count = useRef(0);
  const [flights, setFlights] = useState<readonly Flight[]>([]);
  const land = useCallback((id: number) => setFlights((all) => all.filter((f) => f.id !== id)), []);
  const api = useMemo<FlightApi>(() => ({
    slot: (field, node) => { slots.current[field] = node; },
    fly: (from, field, label) => {
      if (still) return;
      void measure(from.current).then((start) => {
        if (!start) return;
        // The next screen may only just have mounted the word this answer belongs to.
        setTimeout(() => {
          void Promise.all([measure(root.current), measure(slots.current[field] ?? null)]).then(([frame, end]) => {
            if (!frame || !end) return;
            const local = (b: Box): Box => ({ ...b, x: b.x - frame.x, y: b.y - frame.y });
            count.current += 1;
            const id = count.current;
            setFlights((all) => [...all.slice(-2), { id, label, from: local(start), to: local(end) }]);
          });
        }, 30);
      });
    },
  }), [still]);
  return (
    <FlightContext.Provider value={api}>
      <View ref={root} collapsable={false} style={style}>
        {children}
        <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {flights.map((f) => <Bubble key={f.id} flight={f} onLand={land} />)}
        </View>
      </View>
    </FlightContext.Provider>
  );
}

function Bubble({ flight, onLand }: { flight: Flight; onLand: (id: number) => void }) {
  const go = useSharedValue(0);
  const started = useRef(false);
  if (!started.current) {
    started.current = true;
    go.value = withTiming(1, { duration: motion.flightMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(onLand)(flight.id); });
  }
  const dx = flight.to.x + flight.to.width / 2 - (flight.from.x + flight.from.width / 2);
  const dy = flight.to.y + flight.to.height / 2 - (flight.from.y + flight.from.height / 2);
  // Up quickly and across slowly: the path bends the way a bubble rises. It pops as it arrives.
  const path = useAnimatedStyle(() => {
    const p = go.value;
    const up = 1 - (1 - p) ** 3;
    const across = p * p * (3 - 2 * p);
    const pop = Math.max(0, (p - 0.82) / 0.18);
    return {
      opacity: 1 - pop,
      transform: [
        { translateX: dx * across + Math.sin(p * Math.PI * 2) * 7 * (1 - p) }, { translateY: dy * up },
        { scale: 1 - 0.16 * Math.sin(p * Math.PI) + pop * 0.22 },
      ],
    };
  });
  return (
    <Reanimated.View style={[s.flight, { left: flight.from.x, top: flight.from.y, width: flight.from.width, height: flight.from.height }, path]}>
      <T role="option" tint={color.white} numberOfLines={1}>{flight.label}</T>
    </Reanimated.View>
  );
}

/* ---------------- words ---------------- */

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
          return [<Word key={part} field={part} draft={draft} active={active === part} onPick={onPick} small={small} onPicture={onPicture}
            tail={after && !isField(after) && /^[.,]/.test(after) ? after[0] : undefined} />];
        }
        const text = i > 0 && isField(parts[i - 1]) ? part.replace(/^[.,]\s*/, '') : part;
        return text ? text.split(' ').map((word, w) => <T key={`${i}-${w}`} role={role}>{word}</T>) : [];
      })}
    </View>
  );
}

function Word({ field, draft, active, onPick, small, onPicture, tail }: {
  field: Field; draft: Draft; active: boolean; onPick: (field: Field) => void; small?: boolean; onPicture?: boolean; tail?: string;
}) {
  const look = useLook();
  const { slot } = useFlight();
  const word = wordFor(field, draft.answers);
  const told = !!draft.told[field];
  const height = small ? layout.wordSmall : layout.word;
  return (
    <Pop when={word} style={s.wordWrap}>
      <View ref={(node) => { slot(field, node); }} collapsable={false} style={s.shrink}>
        <Tap testID={`minute-word-${field}`} accessibilityRole="button" accessibilityState={{ expanded: active }} hitSlop={space.s4}
          accessibilityLabel={`${FIELD[field]}: ${word}. ${told ? 'You told us.' : 'Our guess.'}`} accessibilityHint="Changes this answer"
          onPress={() => onPick(field)}
          style={[s.word, { minHeight: height, borderColor: look.ink },
            told ? { backgroundColor: look.easy ? look.creamDeep : onPicture ? color.cream : color.sky[0][0], borderStyle: 'solid', borderColor: look.easy ? look.ink : color.clear }
              : { backgroundColor: onPicture ? color.wash : color.clear },
            active && { backgroundColor: look.ink, borderColor: look.ink, borderStyle: 'solid' }]}>
          <T role={small ? 'sentenceSmall' : 'sentence'} tint={active ? color.onInk : look.ink} style={s.wordText}>{word}</T>
        </Tap>
      </View>
      {tail ? <T role={small ? 'sentenceSmall' : 'sentence'} style={s.tail}>{tail}</T> : null}
    </Pop>
  );
}

const s = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: layout.wordGap, rowGap: space.s4 },
  wordWrap: { maxWidth: '100%', flexDirection: 'row', alignItems: 'flex-end' },
  shrink: { flexShrink: 1 },
  tail: { marginLeft: space.s4 },
  word: { borderRadius: layout.wordPad, borderWidth: stroke.thin, borderStyle: 'dashed', paddingHorizontal: space.s10, justifyContent: 'center' },
  wordText: { lineHeight: undefined },
  flight: { position: 'absolute', borderRadius: radius.pill, backgroundColor: color.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s8, overflow: 'hidden' },
});
