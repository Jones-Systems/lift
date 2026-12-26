// Ready. Nothing has started: the page names the workout, shows its whole score, and waits. Tapping a stem shows that
// exercise, and only the round red button begins.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { clipFor, countSets, exercise, plural, setsText, weightText } from '../session/catalog';
import { useStage } from '../session/stage';
import { rigBox } from '../session/useRig';
import { Mover } from './figure';
import { FIGURE } from './figure.tokens';
import type { ScreenProps } from './index';
import { Align, Swell } from './motion';
import { Score } from './score';
import { C, G, M, R, SIZE } from './tokens';
import { Tap, Txt } from './ui';
import { Floor, groundOf } from './workout-floor';
import { useTrackRoom } from './workout-track';
import { W } from './workout.tokens';

export function Ready({ state, act }: ScreenProps) {
  const { width, compact, fontScale } = useStage();
  const { gutter, room } = useTrackRoom();
  const [picked, setPicked] = useState(0);
  const { plan } = state;
  const at = Math.min(picked, plan.moves.length - 1);
  const move = plan.moves[at];
  const big = fontScale > W.bigText;
  const start = compact ? W.ready.startSmall : W.ready.start;
  // A standing figure is tall and narrow, so it rises beside the title; a lying one takes the width of the page.
  const box = rigBox(clipFor(move.exercise), FIGURE.pad);
  const upright = box.height > box.width && !big;
  const kept = compact || big ? W.ready.figureSmall : W.ready.figure;
  const tall = upright ? (compact ? W.ready.uprightSmall : W.ready.upright) : kept;
  const wide = upright ? W.ready.uprightWide : width - gutter;
  return (
    <View style={s.fill}>
      <ScrollView style={s.fill} contentContainerStyle={[s.page, { paddingHorizontal: gutter }]} showsVerticalScrollIndicator={false}>
        <Align x={-width / G.columns}>
          <Txt as={compact ? 'title' : 'figure'} accessibilityRole="header">{plan.title}</Txt>
          <Txt as="body" style={s.sum}>{`${plan.minutes} minutes, ${plural(plan.moves.length, 'exercise')}, ${plural(countSets(plan.moves), 'set')}${state.doneToday ? '. Once more today, if you like.' : ''}`}</Txt>
        </Align>
        <View pointerEvents="none" style={{ height: kept }}>
          <Floor left={-gutter} width={width} height={groundOf(move.exercise, wide, tall)} from={width - wide / 2} period={clipFor(move.exercise).cycleMs} beat={at} />
          <Align key={at} x={width / G.columns} style={[s.figure, { right: -gutter }]}><Mover exerciseId={move.exercise} width={wide} height={tall} floor={false} /></Align>
        </View>
        <Align key={at} x={width / G.columns}>
          <Txt as="lead">{exercise(move.exercise).name}</Txt>
          <Txt as="body" color={C.quiet}>{`${setsText(move.sets)}, ${weightText(move)}`}</Txt>
        </Align>
        <Score moves={plan.moves} current={{ move: at, set: 0 }} labels enter width={room} onPick={(spot) => setPicked(spot.move)} style={s.score} />
      </ScrollView>
      <View style={[s.footer, { paddingHorizontal: gutter }]}>
        <View style={s.quiet}>
          <Tap accessibilityLabel="Edit workout" onPress={() => act({ type: 'edit' })} style={s.link}><Txt as="strong">Edit workout</Txt></Tap>
          <Tap accessibilityLabel="Not now, back to Today" onPress={() => act({ type: 'go', to: 'today' })} style={s.link}><Txt as="strong" color={C.quiet}>Not now</Txt></Tap>
        </View>
        <Swell delay={M.swell}>
          <Tap testID="t06-start" accessibilityLabel={`Start ${plan.title}`} onPress={() => act({ type: 'start', now: Date.now() })} style={[s.start, { width: start, height: start }]}>
            <Txt as="heading" color={C.white} numberOfLines={1}>Start</Txt>
          </Tap>
        </Swell>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'space-between', paddingTop: G.m2, gap: G.m2 },
  sum: { paddingTop: G.m1 },
  figure: { position: 'absolute', bottom: 0, overflow: 'hidden' },
  score: { marginTop: G.m2 },
  footer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: G.m3, paddingTop: G.m2, paddingBottom: G.m3 },
  quiet: { flexShrink: 1 },
  link: { minHeight: SIZE.target, justifyContent: 'center' },
  start: { borderRadius: R.full, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
});
