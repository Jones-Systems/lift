// The sentence that is the whole form: plain words with tappable ones in between. A dashed word is a guess,
// a solid one was told to us. A picked answer sends a few bubbles up from the tray to its word.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { depths, fizz } from './flowtokens';
import { wordFor, type Draft, type Field } from './model';
import { color, layout, radius, space, stroke, target } from './tokens';
import { Bubble, Pop, T, Tap, useLook } from './ui';

export type Part = string | Field;
const FIELD: Record<Field, string> = {
  goal: 'What you want', experience: 'Experience', minutes: 'Minutes', days: 'Days a week', place: 'Where', kit: 'What you have', ease: 'Go easy on',
};
const isField = (part: Part): part is Field => part in FIELD;

/* ---------------- flight ---------------- */

type Box = { x: number; y: number; width: number; height: number };
type Flight = { id: number; from: Box; to: Box };
type FlightApi = {
  /** Sends bubbles from the tapped option up to its word. Purely for the eye: the answer is already in. */
  fly: (from: RefObject<View | null>, field: Field) => void;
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
    fly: (from, field) => {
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
            setFlights((all) => [...all.slice(-2), { id, from: local(start), to: local(end) }]);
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
          {flights.map((f) => <Fizz key={f.id} flight={f} onLand={land} />)}
        </View>
      </View>
    </FlightContext.Provider>
  );
}

/** An answer lets go of a few small bubbles. They set off one after another and are gone at the word. */
function Fizz({ flight, onLand }: { flight: Flight; onLand: (id: number) => void }) {
  const go = useSharedValue(0);
  useEffect(() => {
    go.value = withTiming(1, { duration: fizz.ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(onLand)(flight.id); });
    return () => cancelAnimation(go);
  }, [flight.id, go, onLand]);
  return <>{fizz.bubbles.map((_, i) => <OneBubble key={i} index={i} go={go} flight={flight} />)}</>;
}

function OneBubble({ index, go, flight }: { index: number; go: SharedValue<number>; flight: Flight }) {
  const [size, along, late] = fizz.bubbles[index];
  const from = { x: flight.from.x + flight.from.width * along - size / 2, y: flight.from.y + flight.from.height * 0.3 - size / 2 };
  const dx = flight.to.x + flight.to.width * (0.2 + along * 0.6) - size / 2 - from.x;
  const dy = flight.to.y + flight.to.height * 0.62 - size / 2 - from.y;
  const path = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (go.value - late) / (1 - late * 1.1)));
    // Slow to let go, quick through the middle, easing in under the word.
    const up = p * p * (3 - 2 * p);
    const pop = Math.max(0, (p - 0.86) / 0.14);
    return {
      opacity: p === 0 ? 0 : Math.min(1, p * 12) * (1 - pop),
      transform: [
        { translateX: dx * up * up + Math.sin(p * 6 + index * 2) * fizz.sway * (1 - p) }, { translateY: dy * up },
        { scale: 0.45 + 0.55 * Math.min(1, p * 3) + pop * fizz.grow },
      ],
    };
  });
  const glint = size * layout.fizzGlint;
  return (
    <Reanimated.View style={[s.bubble, { left: from.x, top: from.y, width: size, height: size, borderRadius: size }, path]}>
      <View style={[s.glint, { left: glint * 0.7, top: glint * 0.6, width: glint, height: glint, borderRadius: glint }]} />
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
          return [<Word key={part} field={part} order={parts.slice(0, i).filter(isField).length} draft={draft} active={active === part} onPick={onPick} small={small} onPicture={onPicture}
            tail={after && !isField(after) && /^[.,]/.test(after) ? after[0] : undefined} />];
        }
        const text = i > 0 && isField(parts[i - 1]) ? part.replace(/^[.,]\s*/, '') : part;
        return text ? text.split(' ').map((word, w) => <T key={`${i}-${w}`} role={role}>{word}</T>) : [];
      })}
    </View>
  );
}

function Word({ field, order, draft, active, onPick, small, onPicture, tail }: {
  field: Field; order: number; draft: Draft; active: boolean; onPick: (field: Field) => void; small?: boolean; onPicture?: boolean; tail?: string;
}) {
  const look = useLook();
  const { slot } = useFlight();
  const word = wordFor(field, draft.answers);
  const told = !!draft.told[field];
  const height = small ? layout.wordSmall : layout.word;
  return (
    <Bubble order={order} depth={depths.words[order % depths.words.length]} style={s.most}>
      <Pop when={word} style={s.wordWrap}>
        <View ref={(node) => { slot(field, node); }} collapsable={false} style={s.shrink}>
          <Tap testID={`minute-word-${field}`} accessibilityRole="button" accessibilityState={{ expanded: active }}
            accessibilityLabel={`${FIELD[field]}: ${word}. ${told ? 'You told us.' : 'Our guess.'}`} accessibilityHint="Changes this answer"
            onPress={() => onPick(field)}
            style={s.touch}>
            <View style={[s.word, { minHeight: height, borderColor: look.ink },
              told ? { backgroundColor: look.easy ? look.creamDeep : onPicture ? color.cream : color.sky[0][0], borderStyle: 'solid', borderColor: look.easy ? look.ink : color.clear }
                : { backgroundColor: onPicture ? color.wash : color.clear },
              active && { backgroundColor: look.ink, borderColor: look.ink, borderStyle: 'solid' }]}>
              {/* The stop or comma stays with its word, so it never floats off on its own. */}
              <T role={small ? 'sentenceSmall' : 'sentence'} tint={active ? color.onInk : look.ink} style={s.wordText}>{`${word}${tail ?? ''}`}</T>
            </View>
          </Tap>
        </View>
      </Pop>
    </Bubble>
  );
}

const s = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: layout.wordGap, rowGap: 0 },
  most: { maxWidth: '100%' },
  wordWrap: { maxWidth: '100%', flexDirection: 'row', alignItems: 'flex-end' },
  shrink: { flexShrink: 1 },
  /** The whole height of a line is the target, a little taller than the word looks. */
  touch: { minHeight: target.min, justifyContent: 'center' },
  word: { borderRadius: layout.wordPad, borderWidth: stroke.thin, borderStyle: 'dashed', paddingHorizontal: space.s10, justifyContent: 'center' },
  wordText: { lineHeight: undefined },
  bubble: { position: 'absolute', backgroundColor: color.fizz, borderWidth: stroke.thin, borderColor: color.fizzEdge },
  glint: { position: 'absolute', backgroundColor: color.white },
});
