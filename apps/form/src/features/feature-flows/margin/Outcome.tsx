// What happens after Send: on its way, arrived, not sure it arrived, or offline. One screen for all four, so the journey above the
// words carries on while only the words and the actions change. The note itself is one tap away, never repeated down the page.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, LinkAction, T, useFlowEnv, useGlyph } from '../kit';
import { CREST_HEIGHT, Ground } from '../friendly/Ground';
import { friendly } from '../friendly/tokens';
import { Icon } from '../../shared/icons';
import { haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { flow } from '../tokens';
import { MeadowEdge } from './journeyArt';
import { crestAbove, JourneyScene, nearStudio } from './JourneyScene';
import { noteTitle, partOf, type NoteDraft } from './noteModel';
import { outcome, sendOff } from './outcome-tokens';
import { report } from './report-tokens';
import { reveal } from './reveal';
import { Parcel, Rider, type Departure } from './SendOff';

export type OutcomeState = 'sending' | 'sent' | 'failed' | 'offline';

const WORDS: Readonly<Record<OutcomeState, { title: string; text: string }>> = {
  sending: { title: 'On its way…', text: 'Your note is going to the people who build form.' },
  sent: { title: 'Got it. Thank you!', text: 'Your note is with the people who build form. That doesn’t mean a fix yet, but it’s a real help.' },
  failed: { title: 'We’re not sure it arrived', text: 'Your note is safe here. Send the same one again and we’ll check whether it’s already in.' },
  offline: { title: 'You’re offline', text: 'Nothing was sent yet. Your note is safe on this phone.' },
};

export function Outcome({ state, draft, departure, heading, onRetry, onKeep, onDone, onNotes }: {
  state: OutcomeState; draft: NoteDraft;
  /** Straight from the Send button: where the letter and the ladybug were, so they go on from there. */
  departure?: Departure | null;
  /** Goes round the heading, where reading carries on after Send. */
  heading: RefObject<View | null>;
  /** Send the same note again. */
  onRetry: () => void;
  /** Leave with the note kept on this phone. */
  onKeep: () => void;
  onDone: () => void;
  /** Open the list of notes already sent. */
  onNotes: () => void;
}) {
  const { width, height, compact, large, gutter } = useFlowEnv();
  const scroll = useRef<ScrollView | null>(null);
  const [open, setOpen] = useState(false);
  const [dock, setDock] = useState(0);
  // One height for every state, so nothing moves under the ladybug when the answer comes. At large text the picture gives way, never the words.
  const room = height - (compact ? outcome.sceneRoomCompact : outcome.sceneRoom);
  const sceneHeight = Math.round(large ? Math.max(outcome.sceneMin, height * outcome.sceneLargeShare) : Math.max(outcome.sceneMin, Math.min(height * outcome.sceneShare, room)));
  const words = WORDS[state];

  // Coming from Send, the scene builds itself around the envelope. It counts once, for the moment this screen is first shown.
  const reduce = useReduceMotion();
  const insets = useSafeAreaInsets();
  const [left] = useState(state === 'sending' ? departure ?? null : null);
  const [crossing, setCrossing] = useState(!!left && !reduce);
  // The words start as low as the letter reached, and the buttons' hill as low as it stood, as far as the words leave room for it.
  const rest = CREST_HEIGHT + outcome.waiting.height + flow.dock.paddingBottom + insets.bottom;
  const crest = sceneHeight - crestAbove(width, sceneHeight);
  const under = left ? left.letter.y + left.letter.h + report.letter.pocket - crest : 0;
  const drop = Math.round(Math.max(0, Math.min(under, (height - sceneHeight - rest) * sendOff.dropShare)));
  const landing = { ...nearStudio(width, sceneHeight), foot: crest + drop };
  const dockDrop = left ? Math.max(0, rest - left.hill) : 0;
  const up = useSharedValue(crossing ? 1 : 0);
  useEffect(() => {
    up.value = withSpring(0, { ...sendOff.words, reduceMotion: ReduceMotion.Never });
    return () => cancelAnimation(up);
  }, [up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: up.value * drop }] }));
  const dockRise = useAnimatedStyle(() => ({ transform: [{ translateY: up.value * dockDrop }] }));

  const toggle = () => { haptic('selection'); setOpen((was) => !was); };
  /** The hill, and the mist above it that the page's last lines have to clear. */
  const foot = dock + outcome.mist;
  const page = useRef<View>(null);
  const slip = useRef<View>(null);
  const at = useRef(0);
  const onOpened = () => reveal(slip.current, { page, scroll, at: at.current, foot, animated: !reduce });

  return (
    <View ref={page} testID={`margin-screen-${state}`} style={s.page}>
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={s.content} scrollEventThrottle={16} onScroll={(event) => { at.current = event.nativeEvent.contentOffset.y; }}>
        <JourneyScene state={state} width={width} height={sceneHeight} ground={outcome.panel} testID="margin-journey"
          arrival={left ? { mail: <Parcel letter={left.letter} to={landing} draft={draft} />, up, drop, onLanded: () => setCrossing(false) } : undefined} />
        <Reanimated.View style={[s.panel, { paddingHorizontal: gutter }, rise]} testID={`margin-${state}`}>
          {/* The same region from Send to the answer, so a screen reader hears the words in it change. */}
          <View accessibilityLiveRegion="polite">
            <Settle on={state}>
              <View ref={heading}><T role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{words.title}</T></View>
              <T>{words.text}</T>
            </Settle>
          </View>
          <View ref={slip}><NoteSlip draft={draft} open={open} onToggle={toggle} onOpened={onOpened} /></View>
        </Reanimated.View>
      </ScrollView>
      <Reanimated.View style={[s.dock, dockRise]} onLayout={(event: LayoutChangeEvent) => setDock(event.nativeEvent.layout.height)}>
        <Ground testID="margin-outcome-actions">
          {state === 'sent' ? (
            <>
              <ActionButton key="done" label="Done" testID="margin-done" onPress={onDone} />
              <LinkAction label="See your notes" tone="ink" testID="margin-see-notes" onPress={onNotes} style={s.second} />
            </>
          ) : state === 'failed' ? (
            <>
              <ActionButton key="again" label="Send again" testID="margin-retry" onPress={onRetry} />
              <LinkAction label="Keep it for later" tone="ink" testID="margin-keep" onPress={onKeep} style={s.second} />
            </>
          ) : state === 'offline' ? (
            <>
              <ActionButton key="try" label="Try again" testID="margin-offline-retry" onPress={onRetry} />
              <LinkAction label="Keep it for later" tone="ink" testID="margin-offline-keep" onPress={onKeep} style={s.second} />
            </>
          ) : (
            <View testID="margin-waiting" style={s.waiting} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><MeadowEdge /></View>
          )}
        </Ground>
      </Reanimated.View>
      {left && crossing ? <Rider letter={left.letter} bug={left.bug} to={landing} /> : null}
    </View>
  );
}

/** New words land on the page with one small settle each time `on` changes. They are readable from the first frame; only their place moves. */
function Settle({ on, children }: { on: string; children: ReactNode }) {
  const reduce = useReduceMotion();
  const down = useSharedValue(reduce ? 0 : 1);
  useEffect(() => {
    if (reduce) { down.value = 0; return; }
    down.value = 1;
    down.value = withSpring(0, springConfig('gentle', false));
  }, [down, on, reduce]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * outcome.rise }] }));
  return <Reanimated.View style={[s.words, move]}>{children}</Reanimated.View>;
}

/** The note as a slip of paper with its name on it. It opens to show the words exactly as they were written. */
function NoteSlip({ draft, open, onToggle, onOpened }: { draft: NoteDraft; open: boolean; onToggle: () => void; onOpened: () => void }) {
  const chevron = useGlyph('inline');
  const part = partOf(draft.part);
  return (
    <View style={s.slip}>
      <View style={s.slipPaper} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <Pressable testID="margin-outcome-note" accessibilityRole="button" accessibilityLabel={`What you wrote: ${noteTitle(draft)}`} accessibilityState={{ expanded: open }} aria-expanded={open}
        onPress={onToggle} style={({ pressed }) => [s.slipHead, pressed && s.pressed]}>
        <View style={s.flex}>
          <T role="caption" tone="secondary">What you wrote</T>
          <T role="bodyStrong">{noteTitle(draft)}</T>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={friendly.color.ink} />
      </Pressable>
      {open ? (
        <View style={s.slipBody} testID="margin-outcome-words" onLayout={onOpened}>
          {draft.words.trim() ? <T>{draft.words.trim()}</T> : <T tone="secondary">No extra words, just the short version above.</T>}
          <T role="meta" tone="secondary">{[part ? `You pointed at: ${part.name}` : null, draft.details ? 'App details are included' : 'App details are not included'].filter(Boolean).join('. ')}.</T>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: outcome.panel },
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  content: { flexGrow: 1, paddingBottom: CREST_HEIGHT + outcome.mist },
  panel: { flexGrow: 1, backgroundColor: outcome.panel, paddingTop: outcome.textTop, gap: outcome.gap },
  words: { gap: outcome.tight },
  dock: { marginTop: -CREST_HEIGHT },
  second: { alignSelf: 'center', minHeight: outcome.link.minHeight },
  waiting: { height: outcome.waiting.height, pointerEvents: 'none' },
  slip: { alignSelf: 'stretch' },
  slipPaper: {
    ...StyleSheet.absoluteFill, borderRadius: outcome.slip.radius, backgroundColor: outcome.slip.background, boxShadow: outcome.slip.shadow,
    transform: [{ rotate: outcome.slip.tilt }],
  },
  slipHead: {
    flexDirection: 'row', alignItems: 'center', gap: outcome.slip.gap, minHeight: outcome.slip.minHeight,
    paddingHorizontal: outcome.slip.paddingX, paddingVertical: outcome.slip.paddingY,
  },
  slipBody: { paddingHorizontal: outcome.slip.paddingX, paddingBottom: outcome.slip.paddingX, gap: outcome.slip.lineGap },
  pressed: { opacity: outcome.pressed },
});
