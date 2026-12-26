import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { countOf } from '../model';
import { DawnScroll } from '../motion';
import { MoveList, PickSheet, Slip, useEdits } from '../plan/edits';
import { Hop, Slab } from '../plan/paper';
import { Resting } from '../plan/Resting';
import { SetSun, sunHeight, Hills } from '../plan/SetSun';
import { useDawn } from '../state';
import { Button, d, Glow, Head, light, theme, Txt, useGutter, useLarge } from '../ui';

export function Edit() {
  const { active, edited, editing: slot, go, plans, resetPlan } = useDawn();
  const edits = useEdits();
  const gutter = useGutter();
  const large = useLarge();
  const { width } = useWindowDimensions();
  const plan = plans[slot];
  // The live total follows into the header once the sun has scrolled away.
  const [away, setAway] = useState(false);
  const inset = { paddingHorizontal: gutter };
  if (!plan.total) return <Resting title="Edit workout" back={go.back} />;
  const held = plan.moves.find(move => edits.open === `edit/${move.id}`)?.id;
  const putBack = () => {
    const undo = edits.remember(slot);
    haptic('light');
    resetPlan(slot);
    edits.setOpen(undefined);
    edits.tell('Back to the workout we planned for you.', undo);
  };
  return (
    <View style={s.fill}>
      <Glow height={d.plan.hero} x={0.76} />
      <Head title="Edit workout" back={go.back}>
        {away && !large && (
          <Hop on={`${plan.minutes}/${plan.total}`}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.chip}>
              <Txt role="small" style={s.unit}>{width < 360 ? countOf(plan.total, 'set') : `${plan.minutes} min · ${countOf(plan.total, 'set')}`}</Txt>
            </View>
          </Hop>
        )}
      </Head>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-edit-workout" onScroll={event => setAway(event.nativeEvent.contentOffset.y > d.plan.gone)}>
        <View style={[inset, s.total, large && s.totalLarge]} accessibilityLiveRegion="polite">
          <View style={[s.fill, width < 360 && s.words]}>
            <Txt role={width < 360 ? 'title' : 'big'} header>{plan.name}</Txt>
            <Hop on={`${plan.moves.length}/${plan.total}`}>
              {large && <Txt role="strong">{`${plan.minutes} min`}</Txt>}
              <Txt>{`${countOf(plan.moves.length, 'movement')} · ${countOf(plan.total, 'set')}`}</Txt>
            </Hop>
          </View>
          {!large && <View accessible accessibilityLabel={`About ${plan.minutes} min`} style={[s.sun, { height: sunHeight(d.plan.sunNarrow) + d.plan.shore }]}>
            <SetSun plan={plan} width={d.plan.sunNarrow} held={held}>
              <Hop on={plan.minutes} style={s.minutes}><Txt role="big" center>{plan.minutes}</Txt><Txt role="small" center style={[s.unit, s.below]}>min</Txt></Hop>
            </SetSun>
          </View>}
          <Hills height={d.plan.shore} color={theme.paper} />
        </View>
        <View style={[inset, s.note]}>
          <Txt role="small" tone="muted" style={s.fill}>
            {active && slot === 'a' ? 'Your open workout stays as it was. Changes here apply next time.' : 'Changes are kept as you go.'}
          </Txt>
          {edited(slot) && <Button kind="plain" icon="rotate-ccw" label="Put it back" onPress={putBack} />}
        </View>
        <View style={inset}><MoveList edits={edits} slot={slot} place="edit" editing /></View>
        <Slab style={[inset, s.elsewhere]}>
          <Txt role="small" tone="muted">Equipment and comfort live in Settings. Your training days live in Schedule.</Txt>
          <View style={s.links}>
            <Button kind="plain" icon="settings-2" label="Settings" onPress={go.settings} />
            <Button kind="plain" icon="calendar-days" label="Schedule" onPress={go.schedule} />
          </View>
        </Slab>
      </DawnScroll>
      <Slip edits={edits} />
      <View style={[inset, s.dock, large && s.stack]}>
        <Button kind="soft" icon={large || width < 360 ? undefined : 'plus'} label="Add exercise" onPress={() => edits.pick({ slot, place: 'edit' })} wide={!large} />
        <Button label="Done" onPress={go.back} wide={!large} />
      </View>
      <PickSheet edits={edits} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: d.gap.xl },
  total: { flexDirection: 'row', alignItems: 'flex-start', gap: d.gap.sm, paddingBottom: d.gap.xs },
  words: { paddingBottom: d.gap.xxl },
  totalLarge: { paddingBottom: d.plan.shore },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  sun: { overflow: 'hidden' },
  minutes: { marginTop: -d.gap.xxl },
  unit: { fontFamily: theme.bold },
  below: { marginTop: -d.gap.xs },
  chip: { backgroundColor: light.sun, borderRadius: d.round.full, paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm },
  note: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch },
  elsewhere: { paddingTop: d.gap.xxl },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.md },
  dock: { flexDirection: 'row', gap: d.gap.sm, paddingVertical: d.gap.sm, backgroundColor: theme.paper },
});
