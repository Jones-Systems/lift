import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { formatRest } from '../../../../features/training/workoutView';
import type { Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf, setLabel } from '../model';
import { Rise } from '../motion';
import { Button, Sun, theme, Txt, useGutter, useLarge } from '../ui';
import { Petals } from './paper';
import { Landscape, Sky } from './Stage';
import { SunFan } from './SunFan';
import { brief } from './Tiles';
import { d, fan, light, w } from './tokens';

type State = ReturnType<typeof useSession>;

/** A friendly look before saving. With every set in, it opens warm and ready to save. */
export function Review({ state, session, landing, short }: { state: State; session: Session; landing?: number; short: boolean }) {
  const { plan, entries } = session;
  const reduced = useReduceMotion();
  const gutter = useGutter();
  const { width } = useWindowDimensions();
  const count = entries.length;
  const complete = count === plan.total && count > 0;
  const large = useLarge();
  const beside = short && !large && !complete;
  const height = short ? 84 : complete ? 224 : 150;
  const unit = height / (complete ? 236 : 210);
  const centre = height * (complete ? 0.94 : 1.02);
  return (
    <View style={s.page}>
      <ScrollView testID="workout-review" contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={{ height, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Sky width={width} height={height} />
          <View style={[s.sun, { left: (width - fan.width * unit) / 2, top: centre - fan.y * unit }]}>
            <SunFan unit={unit} entries={entries} total={plan.total} landing={landing} still={reduced} delay={120} />
          </View>
          <View style={[s.ground, { height: height * 0.3 }]}><Landscape width={width} height={height * 0.3} /></View>
          {complete && landing !== undefined && !reduced && <Petals x={width / 2} y={centre - 60 * unit} count={7} size={10} reach={height * 0.85} spread={170} delay={260} />}
        </View>
        <View style={[s.body, { paddingHorizontal: gutter }]}>
          <View>
            <Txt role="big" header>{complete ? 'All sets confirmed' : count ? 'Finish early?' : 'Finish workout?'}</Txt>
            <Txt tone="muted">{complete ? `${plan.name}, every set of it. ${formatRest(state.elapsed() * 1000)} well spent.`
              : count ? `${count} of ${countOf(plan.total, 'set')} in ${formatRest(state.elapsed() * 1000)}. What you’ve done counts, and you can pick up the rest later.`
                : 'No sets yet. Log one to save this workout, or leave and come back whenever you like.'}</Txt>
          </View>
          {plan.moves.map((move, index) => {
            const sets = entries.filter(entry => entry.moveId === move.id);
            if (!sets.length) return null;
            return (
              <Rise key={move.id} index={index} tilt={index % 2 ? -1 : 1}>
                <View style={[s.move, d.cut[index % 2 ? 'b' : 'a']]}>
                  <Sun size={38} level={sets.length / move.sets} check={sets.length === move.sets} />
                  <View style={s.words}>
                    <View style={s.name}>
                      <Txt role="strong">{move.name}</Txt>
                      {sets.every(entry => !entry.kg) && <Txt role="small" tone="muted">bodyweight</Txt>}
                    </View>
                    <View style={s.sets}>
                      {sets.map((entry, i) => (
                        <View key={i} style={s.set} accessible accessibilityLabel={`Set ${i + 1}, ${setLabel(entry, state.unit)}`}><Txt role="small">{brief(entry, state.unit)}</Txt></View>
                      ))}
                    </View>
                  </View>
                </View>
              </Rise>
            );
          })}
          {count > 0 && <Button label="Undo last set" icon="undo-2" kind="plain" onPress={state.undo} style={s.start} />}
        </View>
      </ScrollView>
      <View testID="workout-actions" style={[s.dock, { paddingHorizontal: gutter }]}>
        {state.saveFailed && (
          <View testID="workout-save-failed" accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[s.failed, d.cut.c]}>
            <Icon name="cloud-off" size={24} color={theme.accent} />
            <View style={s.words}>
              <Txt role="strong">Couldn’t save yet</Txt>
              <Txt role="small">{`Your ${count === 1 ? 'confirmed set is' : `${count} confirmed sets are`} still here. Nothing was lost.`}</Txt>
            </View>
          </View>
        )}
        <View style={beside ? s.beside : s.rows}>
          <Button label={state.saveFailed ? 'Retry save' : 'Save workout'} icon={state.saveFailed && !beside ? 'rotate-cw' : undefined} testID="workout-save"
            disabled={!state.canSave} onPress={state.finish} wide={beside} />
          {!complete && <Button label="Keep going" kind={count ? 'soft' : 'main'} onPress={state.cancelReview} wide={beside} />}
        </View>
        {!count && <Button label="Leave for now" kind="plain" onPress={state.leave} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  sun: { position: 'absolute' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  body: { gap: d.gap.md, paddingTop: d.gap.lg, paddingBottom: d.gap.lg },
  move: { flexDirection: 'row', gap: d.gap.md, padding: d.gap.md, backgroundColor: theme.card,
    shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.md, shadowOffset: { width: 0, height: d.gap.xs } as const, elevation: d.gap.hair },
  words: { flex: 1, gap: d.gap.xs },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.sm },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.xs },
  set: { ...w.round.tile, backgroundColor: light.butter, paddingHorizontal: d.gap.md, paddingVertical: d.gap.xs },
  start: { alignSelf: 'flex-start' },
  failed: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, padding: d.gap.md, backgroundColor: light.peach },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.md, gap: d.gap.sm },
  rows: { gap: d.gap.sm },
  beside: { flexDirection: 'row-reverse', gap: d.gap.sm },
});
