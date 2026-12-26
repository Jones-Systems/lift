// The two ways words move here. `Spoken`: the coach's line is there at once and brightens word by word as it is said.
// `Sentence`: what the coach heard, in your own voice, with highlighted words you can tap to correct.
import { Fragment, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Segment, SlotId } from './model';
import { T, focusRing, useTalk, useTypeScale } from './parts';
import { talkLayout as L, talkMotion as M, talkSpace as sp, talkType, topicColor, type TalkTypeRole } from './tokens';

export function speakTime(text: string): number { return Math.min(M.lineMax, text.split(' ').length * M.wordStep) + M.wordIn; }

export function Spoken({ text, role = 'ask', header, testID, color, center }: { text: string; role?: TalkTypeRole; header?: boolean; testID?: string; color?: string; center?: boolean }) {
  const { reduceMotion } = useTalk();
  const words = text.split(' ');
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) { at.value = 1; return; }
    at.value = 0;
    at.value = withTiming(1, { duration: speakTime(text), easing: Easing.linear });
  }, [text, at, reduceMotion]);
  return (
    <View testID={testID} style={[s.wrap, center && s.wrapCenter]} accessible accessibilityRole={header ? 'header' : 'text'} accessibilityLabel={text} accessibilityLiveRegion="polite">
      {words.map((word, i) => <SpokenWord key={`${i}-${word}`} at={at} from={i / (words.length + 2)} word={word} role={role} color={color} />)}
    </View>
  );
}
function SpokenWord({ at, from, word, role, color }: { at: SharedValue<number>; from: number; word: string; role: TalkTypeRole; color?: string }) {
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (at.value - from) * 4));
    return { opacity: 0.38 + 0.62 * p, transform: [{ translateY: (1 - p) * 4 }] };
  });
  const gap = useWordGap(role);
  return <Reanimated.View style={[{ paddingRight: gap }, style]}><T role={role} color={color}>{word}</T></Reanimated.View>;
}

/** Height of one line of the sentence, so a window onto it never cuts a line in half. */
export function useSentenceLine(role: TalkTypeRole = 'said'): number { return Math.max(L.target - sp.md, talkType[role].lineHeight * useTypeScale(role)); }

/** The space between words, as padding, so every platform measures it the same way. */
function useWordGap(role: TalkTypeRole): number { return talkType[role].fontSize * useTypeScale(role) * 0.24; }

type Piece = { key: string; text: string; slot?: SlotId; first?: boolean; last?: boolean; order?: number; blank?: boolean; tail?: string };

export function Sentence({ segments, active, onWord, wordRef, landing, onSpot, role = 'said' }: {
  /** Where each topic ends, so a small window can show the part being talked about. */
  onSpot?: (slot: SlotId, box: { y: number; height: number }, node: unknown) => void;
  segments: readonly Segment[]; active: SlotId | null; onWord: (slot: SlotId) => void;
  /** Hands out the view of each topic's first word, so a flying word knows where to land. */
  wordRef?: (slot: SlotId, view: View | null) => void;
  /** Topics whose words are in the air right now: their highlight arrives with them. */
  landing: readonly SlotId[]; role?: TalkTypeRole;
}) {
  const pieces: Piece[] = [];
  for (const seg of segments) {
    // Only punctuation is glued to the word; anything longer wraps like the rest of the sentence.
    const [, tail, rest] = /^([.,]?)\s*(.*)$/.exec(seg.after.trim()) ?? ['', '', ''];
    seg.before.trim().split(' ').filter(Boolean).forEach((text, i) => pieces.push({ key: `${seg.slot}-b${i}`, text }));
    if (seg.word === null) pieces.push({ key: `${seg.slot}-blank`, text: '', slot: seg.slot, blank: true, tail });
    else {
      const words = seg.word.split(' ');
      words.forEach((text, i) => pieces.push({ key: `${seg.slot}-w${i}-${text}`, text, slot: seg.slot, first: i === 0, last: i === words.length - 1, order: i, tail: i === words.length - 1 ? tail : undefined }));
    }
    rest.split(' ').filter(Boolean).forEach((text, i) => pieces.push({ key: `${seg.slot}-a${i}`, text }));
  }
  const label = segments.map((x) => `${x.before}${x.word ?? 'blank'}${x.after}`).join('');
  return (
    <View testID="talk-sentence" style={s.wrap} accessibilityLabel={`What I heard: ${label}`}>
      {pieces.map((p) => {
        const { slot } = p;
        if (!slot) return <PlainWord key={p.key} text={p.text} role={role} />;
        const word = p.blank ? <Blank slot={slot} role={role} />
          : <Heard piece={p} phrase={segments.find((x) => x.slot === slot)?.word ?? ''} role={role} active={active === slot}
              delayed={landing.includes(slot)} onPress={() => onWord(slot)} viewRef={p.first ? (v) => wordRef?.(slot, v) : undefined} />;
        // The full stop travels with its word, so it never starts a line on its own.
        return p.blank || p.last ? <View key={p.key} style={s.ending} onLayout={(e) => onSpot?.(slot, e.nativeEvent.layout, (e.nativeEvent as { target?: unknown }).target)}>{word}<PlainWord text={p.tail ?? ''} role={role} /></View> : <Fragment key={p.key}>{word}</Fragment>;
      })}
    </View>
  );
}

function PlainWord({ text, role }: { text: string; role: TalkTypeRole }) {
  const gap = useWordGap(role);
  return <View style={[s.word, { paddingRight: gap }]}><T role={role}>{text}</T></View>;
}

/** One word of an answer. The highlighter sweeps across the phrase in reading order. */
function Heard({ piece, phrase, role, active, delayed, onPress, viewRef }: {
  piece: Piece; phrase: string; role: TalkTypeRole; active: boolean; delayed: boolean; onPress: () => void; viewRef?: (view: View | null) => void;
}) {
  const { c, reduceMotion, look } = useTalk();
  const sweep = useSharedValue(reduceMotion ? 1 : 0);
  const show = useSharedValue(delayed && !reduceMotion ? 0 : 1);
  useEffect(() => {
    if (reduceMotion) { sweep.value = 1; show.value = 1; return; }
    const wait = delayed ? M.flight * 0.72 : 0;
    show.value = withDelay(wait, withTiming(1, { duration: 90 }));
    sweep.value = withDelay(wait + (piece.order ?? 0) * 45, withTiming(1, { duration: M.underline, easing: Easing.out(Easing.cubic) }));
    // Runs once per word: a word keeps its highlight while the sentence grows around it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const mark = useAnimatedStyle(() => ({ transform: [{ scaleX: sweep.value }] }));
  const text = useAnimatedStyle(() => ({ opacity: show.value }));
  const { first, last } = piece;
  const gap = useWordGap(role);
  return (
    <Pressable ref={viewRef} onPress={onPress} testID={first ? `talk-word-${piece.slot}` : undefined} accessible={!!first} tabIndex={first ? 0 : -1} aria-hidden={first ? undefined : true}
      accessibilityRole="button" accessibilityLabel={first ? `${phrase}. Change this` : undefined}
      style={(state) => [s.word, first && { marginLeft: sp.xs }, last ? { marginRight: sp.xs } : { paddingRight: gap }, (state as { focused?: boolean }).focused && focusRing(c)]}>
      <Reanimated.View style={[s.mark, first && s.markFirst, last && s.markLast, { backgroundColor: topicColor[piece.slot as SlotId], transformOrigin: 'left center' },
        (active || look === 'clear') && { borderBottomColor: c.ink, borderBottomWidth: s.underline.borderBottomWidth }, mark]} />
      <Reanimated.View style={text}><T role={role}>{piece.text}</T></Reanimated.View>
    </Pressable>
  );
}

/** The space your words will fill: a soft line that swells twice, then waits. */
function Blank({ slot, role }: { slot: SlotId; role: TalkTypeRole }) {
  const { c, reduceMotion } = useTalk();
  const scale = useTypeScale(role);
  const swell = useSharedValue(0);
  useEffect(() => {
    swell.value = reduceMotion ? 0 : withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0, { duration: 520 })), 2);
  }, [slot, swell, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + swell.value * 0.9 }], opacity: 0.75 + swell.value * 0.25 }));
  return (
    <View style={[s.blank, { width: L.gutter * 5 * Math.min(scale, 1.4), height: talkType[role].lineHeight * scale }]} accessibilityLabel="blank">
      <View style={[s.blankWash, { backgroundColor: topicColor[slot] }]} />
      <Reanimated.View style={[s.blankLine, { backgroundColor: c.blank }, style]} />
    </View>
  );
}

export type Flight = Readonly<{ id: number; text: string; slot: SlotId; from: { x: number; y: number; w: number; h: number }; to: { x: number; y: number; h: number }; /** Milliseconds it waits where it was said before setting off. */ wait?: number }>;

/** Words on their way from where you said them to their place in the sentence. Purely decorative: taps pass through. */
export function Flights({ flights, onDone }: { flights: readonly Flight[]; onDone: (id: number) => void }) {
  return (
    <View style={[StyleSheet.absoluteFill, s.through]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {flights.map((f) => <FlyingWords key={f.id} flight={f} onDone={onDone} />)}
    </View>
  );
}
function FlyingWords({ flight, onDone }: { flight: Flight; onDone: (id: number) => void }) {
  const at = useSharedValue(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const wait = flight.wait ?? 0;
    at.value = withDelay(wait, withTiming(1, { duration: M.flight, easing: Easing.bezier(0.3, 0, 0.15, 1) }));
    const timer = setTimeout(() => done.current(flight.id), wait + M.flight);
    return () => clearTimeout(timer);
  }, [at, flight.id, flight.wait]);
  const { from, to } = flight;
  const style = useAnimatedStyle(() => {
    const p = at.value;
    // A shallow arc: words are tossed across, not slid along a rail.
    const lift = Math.sin(p * Math.PI) * -26;
    return {
      opacity: p > 0.86 ? Math.max(0, 1 - (p - 0.86) / 0.14) : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * p }, { translateY: from.y + (to.y - from.y) * p + lift },
        { rotate: `${Math.sin(p * Math.PI) * -3}deg` }, { scale: 1 + Math.sin(p * Math.PI) * 0.08 },
      ],
    };
  });
  return (
    <Reanimated.View style={[s.flying, { backgroundColor: topicColor[flight.slot] }, style]}>
      <T role="said" numberOfLines={1}>{flight.text}</T>
    </Reanimated.View>
  );
}

/** A small highlighted word used away from the sentence: live hearing and the reasons in the plan. */
export function Mark({ slot, text, role = 'smallStrong' }: { slot: SlotId; text: string; role?: TalkTypeRole }) {
  return <View style={[s.pill, { backgroundColor: topicColor[slot] }]}><T role={role} style={s.shrink}>{text}</T></View>;
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  wrapCenter: { justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  ending: { flexDirection: 'row', alignItems: 'center' },
  word: { minHeight: L.target - sp.md, justifyContent: 'center' },
  mark: { position: 'absolute', top: sp.xs, bottom: sp.xs, left: 0, right: 0 },
  markFirst: { borderTopLeftRadius: L.radius.word + sp.xs, borderBottomLeftRadius: L.radius.word - sp.xs, left: -sp.xs },
  markLast: { borderTopRightRadius: L.radius.word - sp.xs, borderBottomRightRadius: L.radius.word + sp.xs, right: -sp.xs },
  underline: { borderBottomWidth: sp.xs / 2 },
  blank: { justifyContent: 'flex-end', marginHorizontal: sp.xs },
  blankWash: { ...StyleSheet.absoluteFill, top: sp.xs, borderRadius: L.radius.word, opacity: 1 / 3 },
  blankLine: { height: sp.xs, borderRadius: sp.xs / 2, transformOrigin: 'bottom' } as object,
  through: { pointerEvents: 'none' },
  flying: { position: 'absolute', left: 0, top: 0, paddingHorizontal: sp.md, paddingVertical: sp.xs, borderRadius: L.radius.word + sp.xs },
  pill: { paddingHorizontal: sp.sm + 2, paddingVertical: sp.xs - 1, borderRadius: L.radius.word, alignSelf: 'flex-start', maxWidth: '100%' },
});
