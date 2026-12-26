import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { formatRest } from '../../../../features/training/workoutView';
import type { Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf } from '../model';
import { Button, theme, Txt, useGutter, useLarge } from '../ui';
import { raysOf, waiting } from './change';
import { Changed, type Note } from './Changed';
import { SetList } from './SetList';
import { Landscape, Sky } from './Stage';
import { SunFan } from './SunFan';
import { d, fan, light } from './tokens';

type State = ReturnType<typeof useSession>;

/** A calm look before saving. The celebration waits until the workout is saved. */
export function Review({ state, session, landing, note, short }: { state: State; session: Session; landing?: number; note?: Note; short: boolean }) {
  const { plan, entries } = session;
  const reduced = useReduceMotion();
  const gutter = useGutter();
  const { width } = useWindowDimensions();
  const count = entries.length;
  const complete = count === plan.total && count > 0;
  const left = waiting(plan);
  const large = useLarge();
  const beside = short && !large && !complete && count > 0;
  const height = short ? 84 : 150;
  const unit = height / 210;
  const centre = height * 1.02;
  const time = formatRest(state.elapsed() * 1000);
  const [title, words] = !count ? ['Finish workout?', 'No sets yet. Log one to save this workout, or leave and come back whenever you like.']
    : !complete ? ['Finish early?', `${count} of ${countOf(plan.total, 'set')} in ${time}. What you’ve done counts, and you can pick up the rest later.`]
      : left ? ['Ready to save?', `${countOf(count, 'set')} done in ${time}. ${left}`]
        : ['All sets confirmed', `${countOf(count, 'set')} in ${time}. Have a look, then save your workout.`];
  const save = (
    <Button label={state.saveFailed ? 'Retry save' : 'Save workout'} icon={state.saveFailed && !beside ? 'rotate-cw' : undefined} testID="workout-save"
      kind={count ? 'main' : 'soft'} disabled={!state.canSave} onPress={state.finish} wide={beside} />
  );
  return (
    <View style={s.page}>
      <ScrollView testID="workout-review" contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={{ height, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Sky width={width} height={height} />
          <View style={[s.sun, { left: (width - fan.width * unit) / 2, top: centre - fan.y * unit }]}>
            <SunFan unit={unit} entries={entries} total={raysOf(plan)} landing={landing} still={reduced} delay={120} />
          </View>
          <View style={[s.ground, { height: height * 0.3 }]}><Landscape width={width} height={height * 0.3} /></View>
        </View>
        <View style={[s.body, { paddingHorizontal: gutter }]}>
          <View>
            <Txt role={large ? 'title' : 'big'} header>{title}</Txt>
            <Txt tone="muted">{words}</Txt>
          </View>
          {note && <Changed text={left ? 'Changed your mind?' : note.text} undo={note.undo} />}
          <SetList session={session} unit={state.unit} />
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
          {count > 0 && save}
          {!complete && <Button label="Keep going" kind={count ? 'soft' : 'main'} onPress={state.cancelReview} wide={beside} />}
          {!count && save}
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
  words: { flex: 1 },
  start: { alignSelf: 'flex-start' },
  failed: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, padding: d.gap.md, backgroundColor: light.peach },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.md, gap: d.gap.sm },
  rows: { gap: d.gap.sm },
  beside: { flexDirection: 'row-reverse', gap: d.gap.sm },
});
