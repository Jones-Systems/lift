// The person's own notes and where each one is. The newest is a sheet of paper with a short path along its foot: a stone for each
// stage, the stage's name under it, and the ladybug beside the one the note has reached. The ones before it lie flat on the page and
// say the same in small. A note that was kept on this phone says so, and can be sent from here. Only stages the reports service
// knows are used, and none of them promises a fix. The earlier notes are invented samples.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { ActionButton, IconButton, QuietButton, T, useFlowEnv, useGlyph } from '../kit';
import { CREST_HEIGHT, Ground } from '../friendly/Ground';
import { Ladybug, LADYBUG_RATIO } from '../friendly/Ladybug';
import { TEAM_NAME } from '../friendly/names';
import { friendly } from '../friendly/tokens';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Courier } from './journeyArt';
import { StudioCorner } from './JourneyScene';
import type { OwnNote } from './MarginNote';
import { noteTitle, SAMPLE_NOTE } from './noteModel';
import { notes, outcome } from './outcome-tokens';
import { reveal } from './reveal';

/** Received, handed to the team, and a fix whose checks passed: the steps the reports service can confirm. */
const STAGES = [
  { label: 'We’ve got it', text: `Your note arrived safely. The next step is ${TEAM_NAME}.` },
  { label: 'With the team', text: `Your note was handed to ${TEAM_NAME}. That doesn’t mean a fix yet.` },
  { label: 'Fix checked', text: 'There’s a fix for this, and it passed its checks.' },
] as const;
type Stage = 0 | 1 | 2;

/** We only say a note was not sent when we know it. */
const KEPT = {
  offline: { label: 'Kept on this phone. Not sent yet.', action: 'Send it now' },
  failed: { label: 'Kept on this phone. We’re not sure it arrived.', action: 'Send it again' },
} as const;

type ListNote = Readonly<{ id: string; when: string; title: string; words: string; stage: Stage; kept?: OwnNote }>;
const EARLIER: readonly ListNote[] = [
  { id: 'today', when: 'Today', title: noteTitle(SAMPLE_NOTE), words: SAMPLE_NOTE.words, stage: 0 },
  { id: 'last-week', when: 'Last week', title: 'Sets are hard to tap', words: 'The little marks between exercises sit close together, so I sometimes open the wrong set.', stage: 1 },
  { id: 'last-month', when: 'Last month', title: 'Weight and reps didn’t save', words: 'I changed the last set to 10 reps, went back, and it said 8 again.', stage: 2 },
];

export function SentNotes({ own, heading, onBack, onNew, onSend }: {
  /** Notes sent or kept a moment ago, newest first: they take the first places. */
  own: readonly OwnNote[];
  /** Goes round the heading, where reading carries on when the list opens. */
  heading: RefObject<View | null>;
  onBack: () => void; onNew: () => void;
  /** Send a note that was kept on this phone. */
  onSend: (note: OwnNote) => void;
}) {
  const { width, height, compact, large, gutter } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  const mine = own.map((one): ListNote => ({
    id: one.id, when: 'Today', title: noteTitle(one.note), words: one.note.words.trim(), stage: 0, kept: one.at === 'sent' ? undefined : one,
  }));
  const [first, ...rest] = mine.length ? [...mine, ...EARLIER.slice(1)] : EARLIER;
  // A tall phone shows the whole studio; a short one gives the room to the notes.
  const corner = large ? 0 : Math.min(notes.corner.max, Math.max(compact ? notes.corner.minCompact : notes.corner.min, height - insets.top - notes.corner.listRoom)) + insets.top;
  const toggle = (id: string) => { haptic('selection'); setOpen(open === id ? null : id); };
  const reduce = useReduceMotion();
  const page = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const at = useRef(0);
  const [dock, setDock] = useState(0);
  const onOpened = (slip: View | null) => reveal(slip, { page, scroll, at: at.current, foot: dock + outcome.mist, animated: !reduce });

  return (
    <View ref={page} testID="margin-screen-notes" style={s.page}>
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.content} scrollEventThrottle={16} onScroll={(event) => { at.current = event.nativeEvent.contentOffset.y; }}>
        {corner > 0 ? <StudioCorner width={width} height={corner} ground={notes.panel} /> : null}
        <View style={[s.header, { paddingHorizontal: gutter, paddingTop: insets.top + notes.header.top }, corner > 0 && s.headerOver]}>
          <IconButton icon="chevron-left" label="Back" testID="margin-notes-back" onPress={onBack} style={s.back} />
          <View ref={heading} style={s.title}><T role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">Your notes</T></View>
        </View>
        <View style={[s.list, { paddingHorizontal: gutter }]}>
          <Newest key={first.id} note={first} width={width - gutter * 2} open={open === first.id} onToggle={() => toggle(first.id)} onOpened={onOpened} onSend={onSend} />
          <View style={s.earlier}>
            {rest.map((note) => <Earlier key={note.id} note={note} open={open === note.id} onToggle={() => toggle(note.id)} onOpened={onOpened} onSend={onSend} />)}
          </View>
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

type SlipProps = {
  note: ListNote; open: boolean; onToggle: () => void; onSend: (note: OwnNote) => void;
  /** Its words are on the page now, and all of it should show. */
  onOpened: (slip: View | null) => void;
};

/** The part of a note that opens it, and what it says when open. Its stage is in the name a screen reader hears. */
function Slip({ note, open, onToggle, onOpened, large, children }: Omit<SlipProps, 'onSend' | 'onOpened'> & { onOpened: () => void; large: boolean; children?: ReactNode }) {
  const chevron = useGlyph('inline');
  const stage = note.kept ? KEPT[note.kept.at === 'offline' ? 'offline' : 'failed'] : STAGES[note.stage];
  return (
    <>
      <Pressable testID={`margin-notes-open-${note.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={`${note.title}. ${note.when}. ${stage.label}`} onPress={onToggle} style={({ pressed }) => [s.head, !large && s.headFlat, pressed && s.pressed]}>
        <View style={s.words}>
          <T role="caption" tone="secondary">{note.when}</T>
          <T role={large ? 'sectionTitle' : 'bodyStrong'}>{note.title}</T>
          {children}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={friendly.color.ink} />
      </Pressable>
      {open ? (
        <View style={[s.body, !large && s.bodyFlat]} testID={`margin-notes-body-${note.id}`} onLayout={onOpened}>
          <T>{note.words || 'No extra words, just the short version above.'}</T>
          {note.kept ? null : <T role="meta" tone="secondary">{STAGES[note.stage].text}</T>}
        </View>
      ) : null}
    </>
  );
}

function Newest({ note, width, open, onToggle, onOpened, onSend }: SlipProps & { width: number }) {
  const slip = useRef<View>(null);
  return (
    <View ref={slip} testID={`margin-notes-item-${note.id}`}>
      <View style={s.sheet} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <Slip note={note} open={open} onToggle={onToggle} onOpened={() => onOpened(slip.current)} large />
      {note.kept
        ? <Kept note={note.kept} onSend={onSend} />
        // The whole sheet opens the note, its path included. Screen readers and keys get the button above alone.
        : <Pressable accessible={false} focusable={false} onPress={onToggle}><StagePath id={note.id} stage={note.stage} width={width} /></Pressable>}
    </View>
  );
}

function Earlier({ note, open, onToggle, onOpened, onSend }: SlipProps) {
  const slip = useRef<View>(null);
  return (
    <View ref={slip} testID={`margin-notes-item-${note.id}`} style={s.flat}>
      <Slip note={note} open={open} onToggle={onToggle} onOpened={() => onOpened(slip.current)} large={false}>
        {note.kept ? null : (
          <View style={s.stageLine}>
            <Dots stage={note.stage} />
            <T role="meta" tone="secondary" testID={`margin-notes-stage-${note.id}`} style={s.stageWord}>{STAGES[note.stage].label}</T>
          </View>
        )}
      </Slip>
      {note.kept ? <Kept note={note.kept} onSend={onSend} small /> : null}
    </View>
  );
}

/** Still here: the ladybug waits on the envelope, the words say plainly what happened to it, and it can go from here. */
function Kept({ note, small, onSend }: { note: OwnNote; small?: boolean; onSend: (note: OwnNote) => void }) {
  const kept = KEPT[note.at === 'offline' ? 'offline' : 'failed'];
  return (
    <View style={[s.kept, small && s.keptFlat]}>
      <View style={s.keptRow}>
        {small ? null : (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.noTouch}><Courier width={notes.kept.envelope} mood="idle" /></View>
        )}
        <T role={small ? 'meta' : 'body'} testID={`margin-notes-stage-${note.id}`} style={s.keptWords}>{kept.label}</T>
      </View>
      <QuietButton label={kept.action} icon="send" tone="action" testID={`margin-notes-send-${note.id}`} onPress={() => onSend(note)} />
    </View>
  );
}

const P = notes.path;
/** The middle of a stage's stone along the foot of the note, as a share of its width: one for each third. */
const stoneAt = (stage: number) => (stage + 0.5) / STAGES.length;
/** The path's middle at `x`: it rises and falls a little, as a path over a field does. */
const wayY = (x: number, width: number) => P.stoneY + Math.sin((x / width) * Math.PI * 2.2 + 0.6) * 3.4;
const wayTo = (from: number, to: number, width: number) => {
  const parts = 24;
  return Array.from({ length: parts + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / parts;
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${wayY(x, width).toFixed(1)}`;
  }).join(' ');
};

/** The way from us to a checked fix. What is behind the note is laid; what is ahead is only marked out. */
function StagePath({ id, stage, width }: { id: string; stage: Stage; width: number }) {
  const reduce = useReduceMotion();
  const { large } = useFlowEnv();
  const here = stoneAt(stage) * width;
  const stop = here - P.beside;
  const start = Math.max(P.bug / 2 + 4, stop - 56);
  // It walks the last few steps to its stone once, as the list opens, and then stays.
  const at = useSharedValue(reduce ? 1 : 0);
  const [walking, setWalking] = useState(!reduce);
  useEffect(() => {
    if (reduce) { at.value = 1; setWalking(false); return undefined; }
    at.value = withDelay(160, withTiming(1, { duration: P.walkMs, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }));
    const timer = setTimeout(() => setWalking(false), 160 + P.walkMs);
    return () => { clearTimeout(timer); cancelAnimation(at); };
  }, [at, reduce]);
  const bug = useAnimatedStyle(() => {
    const x = start + (stop - start) * at.value;
    return { transform: [{ translateX: x - P.bug / 2 }, { translateY: P.stoneY + Math.sin((x / width) * Math.PI * 2.2 + 0.6) * 3.4 - P.bug * LADYBUG_RATIO }] };
  });
  const depth = P.art;
  return (
    <View style={s.path}>
      <View style={s.pathArt} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={depth}>
          <Path d={`M0 ${depth * 0.42} C${width * 0.2} ${depth * 0.1} ${width * 0.4} ${depth * 0.2} ${width * 0.58} ${depth * 0.38} S${width * 0.86} ${depth * 0.5} ${width} ${depth * 0.28} V${depth + 1} H0 Z`} fill={P.groundFar} />
          <Path d={`M0 ${depth * 0.56} C${width * 0.24} ${depth * 0.36} ${width * 0.46} ${depth * 0.42} ${width * 0.66} ${depth * 0.54} S${width * 0.92} ${depth * 0.56} ${width} ${depth * 0.46} V${depth + 1} H0 Z`} fill={P.ground} stroke={P.cut} strokeWidth={1.4} />
          <Path d={wayTo(here, width + 8, width)} stroke={P.wayAhead} strokeWidth={P.line} fill="none" />
          <Path d={wayTo(-8, here, width)} stroke={P.wayEdge} strokeWidth={P.edge} strokeLinecap="round" fill="none" transform="translate(0 1)" />
          <Path d={wayTo(-8, here, width)} stroke={P.way} strokeWidth={P.line} strokeLinecap="round" fill="none" />
          {STAGES.map((one, i) => {
            const x = stoneAt(i) * width;
            const y = wayY(x, width);
            return i === stage
              ? <Circle key={one.label} cx={x} cy={y} r={P.here} fill={P.now} stroke={P.ink} strokeWidth={P.ring} />
              : <Circle key={one.label} cx={x} cy={y} r={P.stone} fill={i < stage ? P.done : P.ahead} stroke={P.cut} strokeWidth={2} />;
          })}
        </Svg>
        <Reanimated.View style={[s.pathBug, bug]}><Ladybug size={P.bug} mood={walking ? 'walk' : 'idle'} /></Reanimated.View>
      </View>
      <View style={s.stages} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {large ? <T role="bodyStrong" testID={`margin-notes-stage-${id}`} style={s.stageOnly}>{STAGES[stage].label}</T> : STAGES.map((one, i) => (
          <T key={one.label} role={i === stage ? 'bodyStrong' : 'meta'} tone={i === stage ? 'ink' : 'secondary'} testID={i === stage ? `margin-notes-stage-${id}` : undefined}
            style={s.stage}>{one.label}</T>
        ))}
      </View>
    </View>
  );
}

function Dots({ stage }: { stage: Stage }) {
  const d = notes.dots;
  const x = (i: number) => d.here + 1 + (i * (d.width - 2 * d.here - 2)) / 2;
  return (
    <View style={s.noTouch} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={d.width} height={d.height}>
        <Path d={`M${x(0)} ${d.height / 2} H${x(2)}`} stroke={P.wayEdge} strokeWidth={3} />
        {STAGES.map((one, i) => (
          <Circle key={one.label} cx={x(i)} cy={d.height / 2} r={i === stage ? d.here : d.r} fill={i === stage ? P.now : i < stage ? P.done : P.ahead}
            stroke={i === stage ? P.ink : P.cut} strokeWidth={i === stage ? 1.6 : 1} />
        ))}
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: notes.panel },
  fill: { flex: 1 },
  content: { paddingBottom: CREST_HEIGHT + outcome.mist },
  noTouch: { pointerEvents: 'none' },
  header: { flexDirection: 'row', alignItems: 'center', gap: notes.header.gap, paddingBottom: notes.header.clear },
  headerOver: { position: 'absolute', left: 0, right: 0, top: 0 },
  back: { width: notes.header.back, height: notes.header.back, backgroundColor: notes.header.backSurface, boxShadow: notes.shadow },
  title: { flexShrink: 1 },
  list: { gap: notes.listGap },
  earlier: { gap: notes.earlierGap },
  dock: { marginTop: -CREST_HEIGHT },

  // Only the paper is tilted, and hardly; words stay level.
  sheet: {
    ...StyleSheet.absoluteFill, borderRadius: notes.sheet.radius, borderCurve: 'continuous', backgroundColor: notes.sheet.background, boxShadow: notes.sheet.shadow,
    transform: [{ rotate: notes.sheet.tilt }],
  },
  flat: { borderRadius: notes.flat.radius, borderCurve: 'continuous', backgroundColor: notes.flat.background },
  head: { flexDirection: 'row', alignItems: 'center', gap: notes.headGap, minHeight: friendly.target, paddingHorizontal: notes.paddingX, paddingVertical: notes.paddingY },
  headFlat: { paddingVertical: notes.paddingYFlat },
  words: { flex: 1, minWidth: 0, gap: notes.lineGap },
  pressed: { opacity: notes.pressed },
  body: { paddingHorizontal: notes.paddingX, paddingBottom: notes.paddingY, gap: notes.bodyGap },
  bodyFlat: { paddingBottom: notes.paddingY },
  stageLine: { flexDirection: 'row', alignItems: 'center', gap: notes.bodyGap },
  stageWord: { flexShrink: 1 },

  kept: { paddingHorizontal: notes.paddingX, paddingBottom: notes.kept.padding, gap: notes.kept.buttonTop },
  keptFlat: { paddingBottom: notes.kept.padding },
  keptRow: { flexDirection: 'row', alignItems: 'center', gap: notes.kept.gap },
  keptWords: { flex: 1, minWidth: 0 },

  path: { borderBottomLeftRadius: notes.sheet.radius, borderBottomRightRadius: notes.sheet.radius, overflow: 'hidden' },
  pathArt: { height: P.art, pointerEvents: 'none' },
  pathBug: { position: 'absolute', left: 0, top: 0 },
  stages: { flexDirection: 'row', alignItems: 'baseline', backgroundColor: P.ground, paddingTop: P.gap, paddingBottom: P.bottom },
  stage: { flex: 1, textAlign: 'center', paddingHorizontal: P.gap },
  stageOnly: { flex: 1, paddingHorizontal: notes.paddingX },
});
