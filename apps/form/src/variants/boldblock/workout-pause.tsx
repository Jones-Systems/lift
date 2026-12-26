// Paused: a kind place to stop for a moment. Carry on, or say what is wrong and get real help with it.
import { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, View, type Text, type TextStyle } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { clock, exercise, plural } from '../session/catalog';
import { elapsedSeconds, loggedCount, spotLabel, type HelpTopic } from '../session/model';
import { useStage } from '../session/stage';
import { paintOn } from './figure.tokens';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Drop, Rise } from './motion';
import { blockFor, C, R, S } from './tokens';
import { BigButton, RoundButton, Squash, Txt } from './ui';
import { GroundEdge, useArc } from './workout-parts';
import { W } from './workout.tokens';

const T = W.pause;
/** Lets the title take focus on web without joining the tab order. It is not a control, so it shows no ring. */
const FOCUSABLE = { tabIndex: -1 } as object;
const NO_RING = (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as TextStyle | null;
type Choice = { label: string; detail?: string; icon: IconName; fill: string; onPress: () => void; testID: string };

const TALK: Record<HelpTopic, { title: string; line: string }> = {
  unwell: { title: 'Let’s look after you', line: 'Sit down and breathe. There is no rush.' },
  'not-working': { title: 'Let’s change it', line: 'Not every movement suits every day. What would help?' },
};

export function Pause({ state, act }: ScreenProps) {
  const { bottom, compact, large } = useStage();
  const session = state.session!;
  const { move } = session.spot;
  const block = blockFor(move);
  const topic = session.help;
  const item = exercise(state.plan.moves[move].exercise);
  const count = loggedCount(state);
  const heading = useRef<Text | null>(null);
  const arc = useArc();
  useEffect(() => { if (Platform.OS === 'web') (heading.current as unknown as HTMLElement | null)?.focus?.(); }, [topic]);

  const resume = () => act({ type: 'resume', now: Date.now() });
  const then = (type: 'lighter' | 'skip-move') => () => { act({ type }); resume(); };
  const lighter: Choice = { testID: 't05-help-lighter', icon: 'chevrons-down', fill: C.sun, onPress: then('lighter'), label: 'Make it lighter', detail: session.draft.kg ? 'Less weight from here on' : 'Fewer reps from here on' };
  const skip: Choice = { testID: 't05-help-skip', icon: 'skip-forward', fill: C.dune, onPress: then('skip-move'), label: `Skip the ${item.short.toLowerCase()}`, detail: 'You can come back to it later' };
  const swap: Choice = { testID: 't05-help-swap', icon: 'repeat', fill: C.pink, onPress: () => act({ type: 'ask-swap', move }), label: 'Swap it for another', detail: 'Same job, different feel' };
  const coach: Choice = { testID: 't05-help-coach', icon: 'message-circle', fill: C.leaf, onPress: () => act({ type: 'ask-coach' }), label: 'Ask the coach' };
  const finish: Choice = { testID: 't05-finish-here', icon: 'flag', fill: C.dune, onPress: () => act({ type: 'finish', now: Date.now() }), label: 'Finish here', detail: count ? `Keeps the ${plural(count, 'set')} you did` : 'Nothing logged yet, and that is fine' };
  const choices: readonly Choice[] = topic === 'unwell' ? [lighter, skip, { ...finish, fill: C.pink }, coach] : topic === 'not-working' ? [swap, lighter, skip, coach] : [
    { testID: 't05-help-unwell', icon: 'heart', fill: C.pink, onPress: () => act({ type: 'help', topic: 'unwell' }), label: 'I’m not feeling well' },
    { testID: 't05-help-not-working', icon: 'repeat', fill: C.sun, onPress: () => act({ type: 'help', topic: 'not-working' }), label: 'This isn’t working for me' },
    coach, finish,
  ];
  const place = spotLabel(state);
  return (
    <View style={z.screen} onAccessibilityEscape={resume}>
      <ScrollView style={z.screen} contentContainerStyle={z.grow} showsVerticalScrollIndicator={false}>
        <View style={z.head}>
          <View style={z.words}>
            {topic ? <RoundButton icon="arrow-left" label="Back" fill={block.deep} color={block.on} onPress={() => act({ type: 'help', topic: null })} /> : null}
            <Txt ref={heading} as={compact || topic ? 'title' : 'giant'} color={block.on} accessibilityRole="header" {...FOCUSABLE} style={NO_RING}>{topic ? TALK[topic].title : 'Take your time'}</Txt>
            <Txt as="strong" color={block.on}>{topic ? TALK[topic].line : `${place?.exercise}, ${place?.set.toLowerCase()}. ${clock(elapsedSeconds(session, 0))} so far.`}</Txt>
          </View>
          {large ? null : (
            <View pointerEvents="none" style={{ marginBottom: -arc - T.footPad, zIndex: 1 }}>
              <Mover exerciseId={item.id} mode="rest" width={(compact ? T.figureCompact : T.figure) * T.figureWide} height={compact ? T.figureCompact : T.figure} paint={paintOn(block.fill)} floor={false} label="Your figure is waiting for you" />
            </View>
          )}
        </View>
        <Rise key={topic ?? 'all'} style={z.groundHold}>
          <GroundEdge />
          <View style={z.ground}>
            {topic === 'unwell' ? (
              <View style={z.safety} accessibilityRole="alert">
                <Txt as="lead" color={C.cream}>Stop if anything is sharp or new.</Txt>
                <Txt color={C.cream}>Chest pain, feeling faint, or short of breath that does not ease? Get medical help now.</Txt>
              </View>
            ) : null}
            {choices.map((choice, index) => <Plank key={choice.testID} choice={choice} index={index} />)}
          </View>
        </Rise>
      </ScrollView>
      <View style={[z.footer, { paddingBottom: Math.max(bottom, S.x8) + S.x4 }]}>
        <BigButton testID="t05-resume" label="Keep going" icon="play" onPress={resume} style={z.keep} />
      </View>
    </View>
  );
}

function Plank({ choice, index }: { choice: Choice; index: number }) {
  const { large } = useStage();
  const inset = large ? 0 : T.inset[index % T.inset.length];
  return (
    <View style={{ marginLeft: index % 2 ? inset : 0, marginRight: index % 2 ? 0 : inset, transform: [{ rotate: large ? '0deg' : `${T.tilt[index % T.tilt.length]}deg` }] }}>
      <Drop delay={index * 60} from={70} tilt={index % 2 ? 4 : -4}>
        <Squash testID={choice.testID} accessibilityLabel={choice.label} accessibilityHint={choice.detail} onPress={choice.onPress} style={[z.plank, { backgroundColor: choice.fill }]}>
          <View style={z.icon}><Icon name={choice.icon} size={S.x24} color={C.cream} /></View>
          <View style={z.plankText}>
            <Txt as="lead">{choice.label}</Txt>
            {choice.detail ? <Txt as="small">{choice.detail}</Txt> : null}
          </View>
        </Squash>
      </Drop>
    </View>
  );
}

const z = StyleSheet.create({
  screen: { flex: 1 },
  grow: { flexGrow: 1 },
  head: { flexGrow: 1, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: S.gutter, paddingRight: S.x8, zIndex: 1 },
  words: { flex: 1, gap: S.x8, paddingBottom: S.x24, alignSelf: 'center' },
  groundHold: { flexGrow: 0 },
  ground: { backgroundColor: C.page, paddingHorizontal: S.gutter, gap: S.x6, paddingBottom: S.x16 },
  safety: { backgroundColor: C.ink, borderRadius: R.tile, paddingHorizontal: S.x20, paddingVertical: S.x16, gap: S.x4, marginBottom: S.x8 },
  plank: { minHeight: T.plank, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingLeft: S.x12, paddingRight: S.x24, paddingVertical: S.x8 },
  icon: { width: T.icon, height: T.icon, borderRadius: R.full, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  plankText: { flex: 1 },
  footer: { backgroundColor: C.page, paddingHorizontal: S.gutter },
  keep: { minHeight: W.log },
});
