// What happens after Send: on its way, arrived, not sure it arrived, or offline. One screen for all four, so the journey above the
// words carries on while only the words and the actions change. The note itself is one tap away, never repeated down the page.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { ActionButton, LinkAction, T, useFlowEnv, useGlyph } from '../kit';
import { CREST_HEIGHT, Ground } from '../friendly/Ground';
import { friendly } from '../friendly/tokens';
import { Icon } from '../../shared/icons';
import { haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { FlowerArt, JourneyScene } from './JourneyScene';
import { noteTitle, partOf, type NoteDraft } from './noteModel';
import { outcome } from './outcome-tokens';

export type OutcomeState = 'sending' | 'sent' | 'failed' | 'offline';

const WORDS: Readonly<Record<OutcomeState, { title: string; text: string }>> = {
  sending: { title: 'On its way…', text: 'Your note is heading over the hills to the people who build form.' },
  sent: { title: 'Got it. Thank you!', text: 'Your note is with the people who build form. That doesn’t mean a fix yet, but it’s a real help.' },
  failed: { title: 'We’re not sure it arrived', text: 'Your note is safe here. Send the same one again and we’ll check whether it’s already in. It won’t be counted twice.' },
  offline: { title: 'You’re offline', text: 'Nothing was sent yet. Your note is safe on this phone.' },
};

export function Outcome({ state, draft, onRetry, onKeep, onDone, onNotes }: {
  state: OutcomeState; draft: NoteDraft;
  /** Send the same note again. */
  onRetry: () => void;
  /** Leave with the note kept, unsent. */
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

  const toggle = () => { haptic('selection'); setOpen((was) => !was); };
  useEffect(() => {
    // The opened note is below the picture; bring all of it into view.
    if (open) { const timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60); return () => clearTimeout(timer); }
    return undefined;
  }, [open]);

  return (
    <View testID={`margin-screen-${state}`} style={s.page}>
      <ScrollView ref={scroll} style={s.fill} contentContainerStyle={[s.content, { paddingBottom: dock > 0 ? CREST_HEIGHT : 0 }]}>
        <JourneyScene state={state} width={width} height={sceneHeight} ground={outcome.panel} testID="margin-journey" />
        <View style={[s.panel, { paddingHorizontal: gutter }]} testID={`margin-${state}`}>
          <Settle key={state}>
            <View accessible accessibilityLiveRegion="polite" accessibilityRole="text" accessibilityLabel={`${words.title} ${words.text}`} style={s.words}>
              <T role={compact || large ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{words.title}</T>
              <T>{words.text}</T>
            </View>
          </Settle>
          <NoteSlip draft={draft} open={open} onToggle={toggle} />
        </View>
      </ScrollView>
      <View style={s.dock} onLayout={(event: LayoutChangeEvent) => setDock(event.nativeEvent.layout.height)}>
        <Ground testID="margin-outcome-actions">
          {state === 'sent' ? (
            <>
              <ActionButton label="Done" testID="margin-done" onPress={onDone} />
              <LinkAction label="See your notes" tone="ink" testID="margin-see-notes" onPress={onNotes} style={s.second} />
            </>
          ) : state === 'failed' ? (
            <>
              <ActionButton label="Send again" testID="margin-retry" onPress={onRetry} />
              <LinkAction label="Keep it for later" tone="ink" testID="margin-keep" onPress={onKeep} style={s.second} />
            </>
          ) : state === 'offline' ? (
            <>
              <ActionButton label="Try again" testID="margin-offline-retry" onPress={onRetry} />
              <LinkAction label="Keep it for later" tone="ink" testID="margin-offline-keep" onPress={onKeep} style={s.second} />
            </>
          ) : <Waiting />}
        </Ground>
      </View>
    </View>
  );
}

/** New words land on the page with one small settle. They are readable from the first frame; only their place moves. */
function Settle({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const down = useSharedValue(reduce ? 0 : 1);
  useEffect(() => { down.value = withSpring(0, springConfig('gentle', reduce)); }, [down, reduce]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * outcome.rise }] }));
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}

/** Something to look at while the note is on its way: a few flowers come up, one at a time, and then rest. */
function Waiting() {
  return (
    <View testID="margin-waiting" style={s.waiting} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {outcome.waiting.flower.map(([x, height], index) => <Sprout key={x} index={index} x={x} height={height} />)}
    </View>
  );
}

function Sprout({ index, x, height }: { index: number; x: number; height: number }) {
  const reduce = useReduceMotion();
  const up = useSharedValue(reduce ? 1 : 0);
  // Every other one, then the gaps, so they never fill in like a progress bar.
  const turn = (index * 3) % outcome.waiting.flower.length;
  useEffect(() => { up.value = withDelay(reduce ? 0 : turn * outcome.waiting.stepMs, withSpring(1, springConfig('lively', reduce))); }, [reduce, turn, up]);
  const width = height * outcome.waiting.ratio;
  const grow = useAnimatedStyle(() => ({
    opacity: Math.min(1, up.value * 4),
    transform: [{ translateY: (height * (1 - up.value)) / 2 }, { rotate: `${(1 - up.value) * (index % 2 ? 24 : -24)}deg` }, { scale: up.value }],
  }));
  return (
    <Reanimated.View style={[s.sprout, { left: `${x * 100}%`, marginLeft: -width / 2, width, height }, grow]}>
      <FlowerArt color={outcome.waiting.color[index]} />
    </Reanimated.View>
  );
}

/** The note as a slip of paper with its name on it. It opens to show the words exactly as they were written. */
function NoteSlip({ draft, open, onToggle }: { draft: NoteDraft; open: boolean; onToggle: () => void }) {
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
        <View style={s.slipBody} testID="margin-outcome-words">
          {draft.words.trim() ? <T>{draft.words.trim()}</T> : <T tone="secondary">No extra words, just the short version above.</T>}
          <T role="meta" tone="secondary">{[part ? `You pointed at: ${part.name}` : null, draft.details ? 'App details went with it' : 'App details stay off'].filter(Boolean).join('. ')}.</T>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: outcome.panel },
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  content: { flexGrow: 1 },
  panel: { flexGrow: 1, backgroundColor: outcome.panel, paddingTop: outcome.textTop, gap: outcome.gap },
  words: { gap: outcome.tight },
  dock: { marginTop: -CREST_HEIGHT },
  second: { alignSelf: 'center', minHeight: outcome.link.minHeight },
  waiting: { height: outcome.waiting.height, pointerEvents: 'none' },
  sprout: { position: 'absolute', bottom: outcome.waiting.sink },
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
