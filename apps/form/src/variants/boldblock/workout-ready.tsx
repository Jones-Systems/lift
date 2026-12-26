// Before a workout: what it is, what is in it, and one clear way to begin. Nothing starts until Start is pressed.
import { ScrollView, StyleSheet, View } from 'react-native';
import { exercise, plural } from '../session/catalog';
import { moveSets } from '../session/model';
import { useStage } from '../session/stage';
import { FIGURE } from './figure.tokens';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Drop } from './motion';
import { Shape } from './shapes';
import { blockFor, C, R, S } from './tokens';
import { BigButton, Squash, Txt } from './ui';
import { W } from './workout.tokens';

export function Ready({ state, act }: ScreenProps) {
  const { top, large, compact, width } = useStage();
  const { plan, doneToday } = state;
  const T = W.ready;
  const [first, ...rest] = plan.title.split(' ');
  const wide = !large && !compact;
  // On a short phone or with large text only Start stays put, so more of the workout itself is in view.
  const others = (
    <View style={r.quietRow}>
      <Quiet label="Not now" onPress={() => act({ type: 'go', to: 'today' })} />
      <Quiet label="Edit workout" onPress={() => act({ type: 'edit' })} />
    </View>
  );
  return (
    <View style={r.page}>
      <View pointerEvents="none" style={[r.disc, { top: T.discTop - top }]}><Drop from={W.giantFrom} tilt={0}><Shape name="disc" size={T.disc} fill={C.sun} /></Drop></View>
      <ScrollView showsVerticalScrollIndicator={false} style={r.scroll} contentContainerStyle={r.body}>
        <View style={[r.head, compact && r.headCompact]}>
          <Txt as={wide ? 'giant' : 'title'} accessibilityRole="header">{first}{large ? ' ' : '\n'}{rest.join(' ')}</Txt>
          <Txt as="lead" style={r.meta}>{plan.minutes} minutes, {plural(moveSets(plan), 'set')}</Txt>
          <Txt style={large ? null : { maxWidth: width * W.ready.whyWidth }}>{doneToday ? 'You already did this one today. Fancy another round?' : plan.why}</Txt>
          {large ? null : (
            <View pointerEvents="none" style={r.figure}>
              <Mover exerciseId={plan.moves[0].exercise} width={compact ? T.figureCompact : T.figure} height={compact ? T.figureCompact : T.figure} paint={FIGURE.onCream} floor={false} />
            </View>
          )}
        </View>
        <View accessibilityRole="list" style={r.planks}>
          {plan.moves.map((move, index) => {
            const block = blockFor(index);
            const inset = large ? 0 : T.inset[index % T.inset.length];
            return (
              <View key={`${index}-${move.exercise}`} style={{ marginLeft: index % 2 ? inset : 0, marginRight: index % 2 ? 0 : inset, transform: [{ rotate: large ? '0deg' : `${T.tilt[index % T.tilt.length]}deg` }] }}>
                <Drop delay={(plan.moves.length - 1 - index) * 80} from={300} tilt={index % 2 ? 5 : -5}>
                  <View accessible accessibilityLabel={`${exercise(move.exercise).name}, ${plural(move.sets.length, 'set')}`} style={[r.plank, compact && r.plankCompact, { backgroundColor: block.fill }]}>
                    <Shape name={block.shape} size={T.plankShape} fill={block.on} />
                    <Txt as="strong" color={block.on} style={r.name}>{exercise(move.exercise).name}</Txt>
                    <Txt as="strong" color={block.on}>{plural(move.sets.length, 'set')}</Txt>
                  </View>
                </Drop>
              </View>
            );
          })}
        </View>
        {wide ? null : <View style={r.othersBelow}>{others}</View>}
      </ScrollView>
      <View style={r.footer}>
        <BigButton testID="t05-workout-start" label="Start workout" icon="play" fill={C.cobalt} color={C.white} onPress={() => act({ type: 'start', now: Date.now() })} style={r.start} />
        {wide ? others : null}
      </View>
    </View>
  );
}

export function Quiet({ label, onPress, color = C.ink, fill = C.dune, testID }: { label: string; onPress: () => void; color?: string; fill?: string; testID?: string }) {
  return <Squash testID={testID} accessibilityLabel={label} onPress={onPress} hold={r.quietHold} style={[r.quiet, { backgroundColor: fill }]}><Txt as="strong" center color={color}>{label}</Txt></Squash>;
}

const r = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page },
  disc: { position: 'absolute', right: W.ready.discRight },
  scroll: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: S.gutter, paddingTop: S.x12, paddingBottom: S.x16, justifyContent: 'space-between' },
  head: { paddingBottom: S.x20 },
  headCompact: { paddingBottom: S.x10 },
  meta: { paddingTop: S.x8 },
  figure: { position: 'absolute', right: -S.x8, bottom: -S.x8, zIndex: 1 },
  planks: { gap: W.ready.plankGap },
  plank: { minHeight: W.ready.plank, borderRadius: R.full, flexDirection: 'row', alignItems: 'center', gap: S.x12, paddingLeft: S.x16, paddingRight: S.x24, paddingVertical: S.x8 },
  plankCompact: { minHeight: W.ready.plankCompact },
  name: { flex: 1 },
  othersBelow: { paddingTop: S.x20 },
  footer: { paddingHorizontal: S.gutter, paddingTop: S.x4, paddingBottom: S.x40 + S.x2, gap: S.x10 },
  start: { minHeight: W.log },
  quietRow: { flexDirection: 'row', gap: S.x10 },
  quietHold: { flex: 1 },
  quiet: { minHeight: S.x40 + S.x10, borderRadius: R.full, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.x12, paddingVertical: S.x8 },
});
