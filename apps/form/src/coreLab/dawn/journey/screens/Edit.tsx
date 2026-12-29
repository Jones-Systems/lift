import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { countOf } from '../model';
import { DawnScroll } from '../motion';
import { dayTitle } from '../plan/days';
import { MoveList, useEdits } from '../plan/edits';
import { Mark, Slab } from '../plan/fold';
import { PickSheet } from '../plan/PickSheet';
import { Resting } from '../plan/Resting';
import { p } from '../plan/tokens';
import { WayBack } from '../plan/WayBack';
import { useDawn } from '../state';
import { Button, d, Head, Leaf, Txt, useGutter, useLarge } from '../ui';

export function Edit() {
  const { active, edited, editing: slot, editingDate, go, plans } = useDawn();
  const edits = useEdits();
  const gutter = useGutter();
  const large = useLarge();
  const { width, height } = useWindowDimensions();
  const plan = plans[slot];
  // The live total follows into the header once the top has scrolled away.
  const [away, setAway] = useState(false);
  const inset = { paddingHorizontal: gutter };
  if (!plan.total) return <Resting title="Edit workout" back={go.back} />;
  const reset = () => {
    haptic('light');
    edits.setOpen(undefined);
    edits.reset(slot);
  };
  const whole = edits.last?.slot === slot && edits.last.where === 'all' ? edits.last : undefined;
  const totals = `${plan.minutes} min, ${countOf(plan.total, 'set')}`;
  // Large words on a small phone need the whole height, so there the buttons come after the list.
  const crowded = large && height < p.short;
  const actions = (
    <Leaf style={[inset, s.dock, large && s.stack]}>
      <Button kind="soft" label="Add exercise" onPress={() => edits.pick({ slot, place: 'edit' })} wide={!large} />
      <Button label="Done" onPress={go.back} wide={!large} />
    </Leaf>
  );
  return (
    <View style={s.fill}>
      <Head title="Edit workout" back={go.back}>
        {away && !large && width >= p.narrow && (
          <Mark on={totals}><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Txt role="small">{totals}</Txt></View></Mark>
        )}
      </Head>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-edit-workout" onScroll={event => setAway(event.nativeEvent.contentOffset.y > p.gone)}>
        <View style={[inset, s.top]}>
          {editingDate && <Txt role="strong" tone="accent">{dayTitle(editingDate)}</Txt>}
          <Txt role="big" header>{plan.name}</Txt>
          <Mark on={`${plan.minutes}/${plan.total}/${plan.moves.length}`}>
            <View accessibilityLiveRegion="polite">
              <Txt role="lead">{`${plan.minutes} minutes, ${countOf(plan.moves.length, 'exercise')}, ${countOf(plan.total, 'set')}`}</Txt>
            </View>
          </Mark>
          <Txt role="small" tone="muted">
            {active && slot === 'a' ? 'Your open workout stays as it was. Changes here apply next time.' : 'Tap an exercise to change its sets, swap it or take it out. Everything is saved as you go.'}
          </Txt>
        </View>
        <Leaf rise style={inset}>
          {whole && <WayBack text={whole.text} undo={edits.back} />}
          <MoveList edits={edits} slot={slot} place="edit" editing />
          <Slab still={edits.still} style={s.elsewhere}>
            {edited(slot) && <Button kind="soft" icon="rotate-ccw" label="Reset this workout" onPress={reset} style={s.reset} />}
            <Txt role="small" tone="muted">Equipment and comfort are in Settings. Your training days are in Schedule.</Txt>
            <View style={s.links}>
              <Button kind="plain" label="Settings" onPress={go.settings} style={s.link} />
              <Button kind="plain" label="Schedule" onPress={go.schedule} style={s.link} />
            </View>
          </Slab>
          {crowded && actions}
        </Leaf>
      </DawnScroll>
      {!crowded && actions}
      <PickSheet edits={edits} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1 },
  top: { gap: d.gap.xs, paddingTop: d.gap.xs, paddingBottom: d.gap.xl },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  elsewhere: { paddingTop: d.gap.xxl, gap: d.gap.xs },
  reset: { marginBottom: d.gap.lg },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xl },
  link: { paddingHorizontal: 0 },
  dock: { flexDirection: 'row', gap: d.gap.sm, paddingVertical: d.gap.sm, borderRadius: 0 },
});
