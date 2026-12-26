// The person's earlier notes and where each one is. Every slip carries a short path of three stones with the ladybug on the one the
// note has reached; the same stage is always in words beside its name. Only stages the reports service knows are used, and none of
// them promises a fix. The notes are invented samples.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ActionButton, IconButton, T, useFlowEnv, useGlyph } from '../kit';
import { CREST_HEIGHT, Ground } from '../friendly/Ground';
import { Ladybug, LADYBUG_RATIO, type BugMood } from '../friendly/Ladybug';
import { TEAM_NAME } from '../friendly/names';
import { friendly } from '../friendly/tokens';
import { Icon } from '../../shared/icons';
import { haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { WorkshopCorner } from './JourneyScene';
import { noteReady, noteTitle, SAMPLE_NOTE, type NoteDraft } from './noteModel';
import { notes } from './outcome-tokens';

/** Received, handed to the team, and a fix whose checks passed: the steps the reports service can confirm. */
const STAGES = [
  { label: 'We’ve got it', text: `Your note arrived safely. The next step is ${TEAM_NAME}.` },
  { label: 'With the team', text: `Your note was handed to ${TEAM_NAME}. That doesn’t mean a fix yet.` },
  { label: 'Fix checked', text: 'There’s a fix for this, and it passed its checks.' },
] as const;

type SentNote = Readonly<{ id: string; when: string; title: string; words: string; stage: 0 | 1 | 2 }>;
const EARLIER: readonly SentNote[] = [
  { id: 'today', when: 'Today', title: noteTitle(SAMPLE_NOTE), words: SAMPLE_NOTE.words, stage: 0 },
  { id: 'last-week', when: 'Last week', title: 'Sets are hard to tap', words: 'The little marks between exercises sit close together, so I sometimes open the wrong set.', stage: 1 },
  { id: 'last-month', when: 'Last month', title: 'Weight and reps didn’t save', words: 'I changed the last set to 10 reps, went back, and it said 8 again.', stage: 2 },
];

export function SentNotes({ onBack, onNew, latest }: {
  onBack: () => void; onNew: () => void;
  /** The note sent a moment ago, when there is one: it takes the first place. */
  latest?: NoteDraft;
}) {
  const { width, height, compact, large, gutter } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const [dock, setDock] = useState(0);
  // The lowest point of the page that has been on screen, so a slip's path comes to life when the slip is first seen.
  const [seen, setSeen] = useState(height);
  const [listTop, setListTop] = useState<number | null>(null);
  const list = latest && noteReady(latest) ? [{ ...EARLIER[0], title: noteTitle(latest), words: latest.words.trim() }, ...EARLIER.slice(1)] : EARLIER;
  // A tall phone shows the whole workshop; a short one gives the room to the notes.
  const corner = large ? 0 : Math.min(notes.corner.max, Math.max(compact ? notes.corner.minCompact : notes.corner.min, height - insets.top - notes.corner.listRoom)) + insets.top;

  return (
    <View testID="margin-screen-notes" style={s.page}>
      <ScrollView style={s.fill} scrollEventThrottle={64} contentContainerStyle={{ paddingBottom: CREST_HEIGHT + notes.listGap }}
        onScroll={({ nativeEvent }) => {
          const bottom = nativeEvent.contentOffset.y + nativeEvent.layoutMeasurement.height;
          setSeen((was) => Math.max(was, bottom));
        }}>
        {corner > 0 ? <WorkshopCorner width={width} height={corner} ground={notes.panel} /> : null}
        <View style={[s.header, { paddingHorizontal: gutter, paddingTop: insets.top + notes.header.top }, corner > 0 && s.headerOver]}>
          <IconButton icon="chevron-left" label="Back" testID="margin-notes-back" onPress={onBack} style={s.back} />
          <T role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" style={s.title}>Your notes</T>
        </View>
        <View style={[s.list, { paddingHorizontal: gutter }]} onLayout={({ nativeEvent }) => setListTop(nativeEvent.layout.y)}>
          {list.map((note, index) => (
            <Slip key={note.id} note={note} index={index} open={open === note.id} width={width - gutter * 2}
              seenTo={listTop === null ? null : seen - dock - listTop}
              onToggle={() => { haptic('selection'); setOpen(open === note.id ? null : note.id); }} />
          ))}
        </View>
      </ScrollView>
      <View style={s.dock} onLayout={({ nativeEvent }) => setDock(nativeEvent.layout.height)}>
        <Ground testID="margin-notes-actions">
          <ActionButton label="New note" icon="pencil" testID="margin-notes-new" onPress={onNew} />
        </Ground>
      </View>
    </View>
  );
}

function Slip({ note, index, open, seenTo, width, onToggle }: {
  note: SentNote; index: number; open: boolean; width: number; onToggle: () => void;
  /** How far down the list has been on screen, or null until that is known. */
  seenTo: number | null;
}) {
  const chevron = useGlyph('inline');
  const [bottom, setBottom] = useState<number | null>(null);
  const [left, right] = notes.nudge[index % notes.nudge.length];
  const stage = STAGES[note.stage];
  const live = bottom !== null && seenTo !== null && bottom - notes.trail.height / 2 < seenTo;
  return (
    <View testID={`margin-notes-item-${note.id}`} style={{ marginLeft: left, marginRight: right }}
      onLayout={({ nativeEvent: { layout } }) => setBottom((was) => was ?? layout.y + layout.height)}>
      <View style={[s.paper, { transform: [{ rotate: notes.tilt[index % notes.tilt.length] }] }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[s.sheet, { backgroundColor: notes.tint[index % notes.tint.length] }]}>
          <Trail stage={note.stage} live={live} index={index} width={width - left - right} />
        </View>
      </View>
      <Pressable testID={`margin-notes-open-${note.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={`${note.title}. ${note.when}. ${stage.label}`} onPress={onToggle} style={({ pressed }) => [s.head, !open && s.headClosed, pressed && s.pressed]}>
        <View style={s.flex}>
          <T role="caption" tone="secondary">{note.when}</T>
          <T role="bodyStrong">{note.title}</T>
          <T role="meta" testID={`margin-notes-stage-${note.id}`}>{stage.label}</T>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={friendly.color.ink} />
      </Pressable>
      {open ? (
        <View style={s.body} testID={`margin-notes-body-${note.id}`}>
          {note.words ? <T>{note.words}</T> : null}
          <T role="meta" tone="secondary">{stage.text}</T>
        </View>
      ) : null}
    </View>
  );
}

/** Three stones come up out of the slip's own little hill, then the ladybug hops along them to where the note is. */
function Trail({ stage, live, index, width }: { stage: 0 | 1 | 2; live: boolean; index: number; width: number }) {
  const reduce = useReduceMotion();
  const { trail } = notes;
  const at = useSharedValue(reduce ? stage : -1);
  const [mood, setMood] = useState<BugMood>('idle');
  useEffect(() => {
    if (reduce) { at.value = stage; return undefined; }
    if (!live) return undefined;
    const wait = trail.stepMs * (index + 2);
    const hop = (to: number) => withTiming(to, { duration: trail.hopMs, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    at.value = withDelay(wait, stage === 0 ? hop(0) : stage === 1 ? withSequence(hop(0), hop(1)) : withSequence(hop(0), hop(1), hop(2)));
    if (stage < 2) return () => cancelAnimation(at);
    // A checked fix gets one happy moment, then rests like the others.
    const there = wait + (stage + 1) * trail.hopMs;
    const timers = [setTimeout(() => setMood('cheer'), there), setTimeout(() => setMood('idle'), there + trail.cheerMs)];
    return () => { for (const timer of timers) clearTimeout(timer); cancelAnimation(at); };
  }, [at, index, live, reduce, stage, trail]);
  const step = trail.stones[1] - trail.stones[0];
  const bug = useAnimatedStyle(() => {
    const between = at.value - Math.floor(at.value);
    return { transform: [{ translateX: (trail.stones[0] + at.value * step) * width - trail.bug / 2 }, { translateY: -Math.sin(Math.PI * between) * trail.hopHeight }] };
  });
  return (
    <View style={s.trail}>
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 340 62" preserveAspectRatio="none">
          <Path d="M0 30 C60 14 110 20 170 30 C230 40 280 32 340 18 L340 63 L0 63 Z" fill={trail.hillBack} />
          <Path d="M0 40 C50 30 100 32 160 38 C220 44 290 42 340 32 L340 63 L0 63 Z" fill={trail.hill} stroke={trail.cut} strokeWidth={1.4} />
        </Svg>
      </View>
      {trail.stones.map((x, i) => <Stone key={x} x={x * width} reached={i <= stage} order={i + index} live={live} />)}
      <Reanimated.View style={[s.bug, bug]}><Ladybug size={trail.bug} mood={mood} /></Reanimated.View>
    </View>
  );
}

function Stone({ x, reached, order, live }: { x: number; reached: boolean; order: number; live: boolean }) {
  const reduce = useReduceMotion();
  const { trail } = notes;
  const up = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) up.value = 1;
    else if (live) up.value = withDelay(order * trail.stepMs, withSpring(1, springConfig('lively', false)));
  }, [live, order, reduce, trail, up]);
  const rise = useAnimatedStyle(() => ({
    opacity: Math.min(1, up.value * 3), transform: [{ translateY: (1 - up.value) * trail.stone.height }, { scale: 0.4 + 0.6 * up.value }],
  }));
  return (
    <Reanimated.View style={[s.stone, { left: x - trail.stone.width / 2 }, rise]}>
      <Svg width={trail.stone.width} height={trail.stone.height} viewBox="0 0 58 17">
        <Path d="M3 9 C3 2 16 1 30 1 C46 1 56 3 55 9 C55 15 43 16.5 28 16.5 C12 16.5 3 15 3 9 Z" fill={trail.edge} />
        <Path d="M4 7.5 C4 2 16 1 30 1 C45 1 54 2.5 54 7.5 C54 12 43 13 28 13 C13 13 4 12 4 7.5 Z" fill={reached ? trail.reached : trail.ahead} />
      </Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: notes.panel },
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: notes.header.gap, paddingBottom: notes.header.clear },
  headerOver: { position: 'absolute', left: 0, right: 0, top: 0 },
  back: { width: notes.header.back, height: notes.header.back, backgroundColor: notes.header.backSurface, boxShadow: notes.shadow },
  title: { flexShrink: 1 },
  list: { gap: notes.listGap },
  dock: { marginTop: -CREST_HEIGHT },
  paper: { ...StyleSheet.absoluteFill, borderRadius: notes.radius, boxShadow: notes.shadow },
  sheet: { flex: 1, borderRadius: notes.radius, overflow: 'hidden' },
  // The whole slip opens the note, its little path included.
  head: { flexDirection: 'row', alignItems: 'center', gap: notes.headGap, minHeight: friendly.target, paddingHorizontal: notes.paddingX, paddingTop: notes.paddingY },
  headClosed: { paddingBottom: notes.trail.height },
  pressed: { opacity: notes.pressed },
  body: { paddingHorizontal: notes.paddingX, paddingTop: notes.bodyTop, paddingBottom: notes.trail.height + notes.bodyTop, gap: notes.bodyGap },
  trail: { position: 'absolute', left: 0, right: 0, bottom: 0, height: notes.trail.height, pointerEvents: 'none' },
  stone: { position: 'absolute', bottom: notes.trail.stone.bottom },
  bug: { position: 'absolute', left: 0, bottom: notes.trail.stone.bottom + notes.trail.stand, width: notes.trail.bug, height: notes.trail.bug * LADYBUG_RATIO },
});
