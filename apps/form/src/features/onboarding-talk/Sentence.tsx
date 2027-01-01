// The two ways words move here. `Spoken`: a question is there at once and brightens word by word.
// `Sentence`: what you have told us, in your own voice, growing with each answer, with highlighted words you can change.
import { Fragment, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Segment, Slot } from './told';
import { T, focusRing, useTalk, useTypeScale } from './parts';
import { talkLayout as L, talkMotion as M, talkSpace as sp, talkStroke as stroke, talkType, topicColor, type TalkTypeRole } from './tokens';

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
export function useSentenceLine(role: TalkTypeRole = 'said'): number { return Math.max(role === 'title' ? L.word : L.wordTalk, talkType[role].lineHeight * useTypeScale(role)); }

/** The space between words, as padding, so every platform measures it the same way. */
function useWordGap(role: TalkTypeRole): number { return talkType[role].fontSize * useTypeScale(role) * 0.24; }

type Piece = { key: string; text: string; slot?: Slot; first?: boolean; last?: boolean; order?: number; blank?: boolean; tail?: string; /** The word a blank stays beside. */ lead?: string };

/** One sentence of the talk: "I can make time on Mon and Thu for 20 minutes." */
export type Clause = Readonly<{ slots: readonly Slot[]; y: number; height: number; node: unknown }>;

export function Sentence({ segments, active, onWord, wordRef, landing, onClause, role = 'said' }: {
  segments: readonly Segment[]; active: Slot | null; onWord: (slot: Slot) => void;
  /** Hands out the view of each topic's first word, so a flying word knows where to land. */
  wordRef?: (slot: Slot, view: View | null) => void;
  /** Topics whose words are in the air right now: their highlight arrives with them. */
  landing: readonly Slot[]; role?: TalkTypeRole;
  /** Given while talking: each sentence then starts on a line of its own, and says where it sits. */
  onClause?: (index: number, clause: Clause, total: number) => void;
}) {
  const clauses: { slots: Slot[]; pieces: Piece[] }[] = [];
  let ended = true;
  for (const seg of segments) {
    if (ended) clauses.push({ slots: [], pieces: [] });
    const { slots, pieces } = clauses[clauses.length - 1];
    slots.push(seg.slot);
    ended = seg.after.trim().endsWith('.');
    // Only punctuation is glued to the word; anything longer wraps like the rest of the sentence.
    const [, tail, rest] = /^([.,]?)\s*(.*)$/.exec(seg.after.trim()) ?? ['', '', ''];
    seg.before.trim().split(' ').filter(Boolean).forEach((text, i) => pieces.push({ key: `${seg.slot}-b${i}`, text }));
    if (seg.word === null) pieces.push({ key: `${seg.slot}-blank`, text: '', slot: seg.slot, blank: true, lead: pieces.length && !pieces[pieces.length - 1].slot ? pieces.pop()?.text : undefined });
    else {
      // A number and its unit stay on one line.
      const words = seg.word.replace(/(\d|ft) (?=\d|lb\b|kg\b|cm\b|ft\b|in\b|minutes\b|[AP]M\b)/g, '$1\u00a0').split(' ');
      words.forEach((text, i) => pieces.push({ key: `${seg.slot}-w${i}-${text}`, text, slot: seg.slot, first: i === 0, last: i === words.length - 1, order: i, tail: i === words.length - 1 ? tail : undefined }));
    }
    rest.split(' ').filter(Boolean).forEach((text, i) => pieces.push({ key: `${seg.slot}-a${i}`, text }));
  }
  const label = segments.map((x) => `${x.before}${x.word ?? 'blank'}${x.after}`).join('');
  const show = (p: Piece) => {
    const { slot } = p;
    if (!slot) return <PlainWord key={p.key} text={p.text} role={role} />;
    const word = p.blank ? <Blank slot={slot} role={role} />
      : <Heard piece={p} phrase={segments.find((x) => x.slot === slot)?.word ?? ''} role={role} active={active === slot}
          delayed={landing.includes(slot)} onPress={() => onWord(slot)} viewRef={p.first ? (v) => wordRef?.(slot, v) : undefined} />;
    if (p.blank) return <View key={p.key} style={s.ending}>{p.lead ? <PlainWord text={p.lead} role={role} /> : null}{word}</View>;
    // The full stop travels with its word, so it never starts a line on its own.
    return p.last ? <View key={p.key} style={s.ending}>{word}<PlainWord text={p.tail ?? ''} role={role} /></View> : <Fragment key={p.key}>{word}</Fragment>;
  };
  return (
    <View testID="talk-sentence" style={onClause ? undefined : s.wrap} accessibilityLabel={`So far: ${label}`}>
      {onClause ? clauses.map((x, i) => (
        <View key={x.slots[0]} style={s.wrap} onLayout={(e) => onClause(i, { slots: x.slots, y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height, node: (e.nativeEvent as { target?: unknown }).target }, clauses.length)}>{x.pieces.map(show)}</View>
      )) : clauses.flatMap((x) => x.pieces.map(show))}
    </View>
  );
}

function PlainWord({ text, role }: { text: string; role: TalkTypeRole }) {
  const gap = useWordGap(role);
  return <View style={[s.word, { minHeight: role === 'title' ? L.word : L.wordTalk, paddingRight: gap }]}><T role={role}>{text}</T></View>;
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
    // Words that flew here arrive whole, highlight and all. Words that were already known are marked once, softly.
    const wait = delayed ? M.flight * 0.86 : 0;
    show.value = withDelay(wait, withTiming(1, { duration: 1 }));
    sweep.value = withDelay(wait, withTiming(1, { duration: delayed ? 1 : M.underline, easing: Easing.out(Easing.cubic) }));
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
      style={(state) => [s.word, { minHeight: role === 'title' ? L.word : L.wordTalk }, first && { marginLeft: sp.xs }, last ? { marginRight: sp.xs } : { paddingRight: gap }, (state as { focused?: boolean }).focused && focusRing(c)]}>
      <Reanimated.View style={[s.mark, first && s.markFirst, last && s.markLast, { backgroundColor: topicColor[piece.slot as Slot], borderBottomColor: c.soft, transformOrigin: 'left center' }, s.touchable,
        (active || look === 'clear') && { borderBottomColor: c.ink, borderBottomWidth: s.underline.borderBottomWidth, borderStyle: 'solid' }, mark]} />
      <Reanimated.View style={text}><T role={role}>{piece.text}</T></Reanimated.View>
    </Pressable>
  );
}

/** The space your words will fill: a soft line that swells twice, then waits. */
function Blank({ slot, role }: { slot: Slot; role: TalkTypeRole }) {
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

export type Flight = Readonly<{ id: number; text: string; slot: Slot; from: { x: number; y: number; w: number; h: number }; to: { x: number; y: number; h: number }; /** Milliseconds it waits where it was said before setting off. */ wait?: number }>;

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
    // The slightest arc, so words are carried across, not slid along a rail.
    const lift = Math.sin(p * Math.PI) * -12;
    return {
      opacity: p > 0.92 ? Math.max(0, 1 - (p - 0.92) / 0.08) : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * p }, { translateY: from.y + (to.y - from.y) * p + lift },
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
export function Mark({ slot, text, role = 'smallStrong' }: { slot: Slot; text: string; role?: TalkTypeRole }) {
  return <View style={[s.pill, { backgroundColor: topicColor[slot] }]}><T role={role} style={s.shrink}>{text}</T></View>;
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  wrapCenter: { justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  ending: { flexDirection: 'row', alignItems: 'center' },
  word: { justifyContent: 'center' },
  mark: { position: 'absolute', top: sp.sm, bottom: sp.sm, left: 0, right: 0 },
  markFirst: { borderTopLeftRadius: L.radius.word + sp.xs, borderBottomLeftRadius: L.radius.word - sp.xs, left: -sp.xs },
  markLast: { borderTopRightRadius: L.radius.word - sp.xs, borderBottomRightRadius: L.radius.word + sp.xs, right: -sp.xs },
  /** A dotted line under every word that can be changed, so it never depends on colour alone. */
  touchable: { borderBottomWidth: stroke.hair, borderStyle: 'dotted' },
  underline: { borderBottomWidth: sp.xs / 2 },
  blank: { justifyContent: 'flex-end', marginHorizontal: sp.xs },
  blankWash: { ...StyleSheet.absoluteFill, top: sp.xs, borderRadius: L.radius.word, opacity: 1 / 3 },
  blankLine: { height: sp.xs, borderRadius: sp.xs / 2, transformOrigin: 'bottom' } as object,
  through: { pointerEvents: 'none' },
  flying: { position: 'absolute', left: 0, top: 0, paddingHorizontal: sp.md, paddingVertical: sp.xs, borderRadius: L.radius.word + sp.xs },
  pill: { paddingHorizontal: sp.sm + 2, paddingVertical: sp.xs - 1, borderRadius: L.radius.word, alignSelf: 'flex-start', maxWidth: '100%' },
});
