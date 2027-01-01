import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { formatRest } from '../../../../features/training/workoutView';
import type { Session } from '../../../contract';
import type { useSession } from '../../../training/useSession';
import { countOf } from '../model';
import { Button, Leaf, On, Txt, useGutter, useLarge } from '../ui';
import { grounds, leaf } from '../tokens';
import { waiting } from './change';
import { Changed, type Note } from './Changed';
import { SetList } from './SetList';
import { d } from './tokens';

type State = ReturnType<typeof useSession>;

/** A calm look before saving. The celebration waits until the workout is saved. */
export function Review({ state, session, note, calm, goBack }: {
  state: State; session: Session; note?: Note;
  /** The person stopped because they need to rest. Nothing here asks them to go on. */
  calm?: boolean; goBack(): void;
}) {
  const { plan, entries } = session;
  const gutter = useGutter();
  const count = entries.length;
  const complete = count === plan.total && count > 0;
  const left = waiting(plan);
  const large = useLarge();
  const beside = !large && !calm && !complete && count > 0;
  const time = formatRest(state.elapsed() * 1000);
  const [title, words] = calm ? ['Time to rest', `${count === 1 ? 'Your set is' : `Your ${count} sets are`} ready to save. The workout is here again when you feel well.`]
    : !count ? ['Finish workout?', 'No sets yet. Log one to save this workout, or leave and come back whenever you like.']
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
        <View style={[s.top, { paddingHorizontal: gutter }]}>
          <Txt role={large ? 'title' : 'big'} header>{title}</Txt>
          <Txt role={large ? 'body' : 'lead'} tone="muted">{words}</Txt>
          {note && <Changed text={left ? 'Changed your mind?' : note.text} undo={note.undo} />}
        </View>
        {count > 0 && (
          <Leaf rise style={[s.body, { paddingHorizontal: gutter }]}>
            <SetList session={session} unit={state.unit} />
            <Button label="Undo last set" icon="undo-2" kind="plain" onPress={state.undo} style={s.start} />
          </Leaf>
        )}
      </ScrollView>
      <On ground={count ? 'leaf' : 'field'}>
      <View testID="workout-actions" style={[s.dock, { paddingHorizontal: gutter }, count > 0 && s.light]}>
        {state.saveFailed && (
          <View testID="workout-save-failed" accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.failed}>
            <Icon name="cloud-off" size={24} color={grounds.leaf.accent} />
            <View style={s.words}>
              <Txt role="strong">Couldn’t save yet</Txt>
              <Txt role="small">{`Your ${count === 1 ? 'confirmed set is' : `${count} confirmed sets are`} still here. Nothing was lost.`}</Txt>
            </View>
          </View>
        )}
        <View style={beside ? s.beside : s.rows}>
          {count > 0 && save}
          {calm ? <Button label="Go back" kind="plain" onPress={goBack} /> : !complete && <Button label="Keep going" kind={count ? 'soft' : 'main'} onPress={goBack} wide={beside} />}
          {!count && save}
        </View>
        {!count && <Button label="Leave for now" kind="plain" onPress={state.leave} />}
      </View>
      </On>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  top: { gap: d.gap.sm, paddingTop: d.gap.lg, paddingBottom: d.gap.xxl },
  body: { gap: d.gap.xl },
  words: { flex: 1 },
  start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  failed: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, padding: d.gap.md, backgroundColor: grounds.leaf.panel, borderRadius: d.round.lg },
  light: { backgroundColor: leaf.back },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.md, gap: d.gap.sm },
  rows: { gap: d.gap.sm },
  beside: { flexDirection: 'row-reverse', gap: d.gap.sm },
});
