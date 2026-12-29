import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import type { Plan, Profile } from '../../../contract';
import { countOf, moveLabel, targetsOf, weekday } from '../model';
import { DawnScroll, Rise } from '../motion';
import { listed, sizeOf } from '../plan/days';
import { Rested } from '../plan/Rested';
import { Resting } from '../plan/Resting';
import { p } from '../plan/tokens';
import { useDawn } from '../state';
import { BodyCredit, Still } from '../Turnable';
import { Button, d, Txt, useGround, useGutter, useLarge } from '../ui';

/** What to fetch before starting, down to the weights this workout uses. */
function atHand(plan: Plan, unit: Profile['unit']) {
  const loads = [...new Set(plan.moves.flatMap(targetsOf).map(set => displayLoad(set.kg, unit)))].filter(Boolean).sort((a, b) => a - b);
  if (!loads.length) return 'No equipment today, just some floor space.';
  const range = loads.length > 3 ? `${formatNumber(loads[0])} to ${formatNumber(loads[loads.length - 1])}` : listed(loads.map(formatNumber));
  return `Have your ${range} ${unit} dumbbells at hand.`;
}

/** Names today's workout and lists it. A workout begins only from the button that says so. */
export function Ready() {
  const { active, go, latest, now, plan, profile, resumable, scheduleText, stopping } = useDawn();
  const large = useLarge();
  const ground = useGround();
  const { width, height } = useWindowDimensions();
  const gutter = useGutter();
  const saved = active ? null : latest;
  const partial = saved && resumable(saved) ? saved : undefined;
  const open = active ?? partial;
  const shown = open?.plan ?? plan;
  if (!shown.total) return <Resting title="Workout" />;
  if (stopping && !active) return <Rested title="Workout" saved={saved} partial={partial} />;

  const inset = { paddingHorizontal: gutter };
  const short = height < p.short;
  const lead = active ? 'Still open' : partial ? 'Not finished yet' : saved ? 'You’ve already trained today' : scheduleText ? `Moved to ${scheduleText}` : profile.days.includes(weekday(new Date(now))) ? 'Today’s workout' : 'Extra workout today';
  const detail = open ? `${open.entries.length} of ${countOf(shown.total, 'set')} done.`
    : saved ? 'It’s saved in your history.' : undefined;
  // The pictures take the height that is left, so a short workout fills the page and a long one still fits it.
  const taken = short ? p.ready.wordsShort + p.ready.dockShort : p.ready.words + p.ready.dock;
  const room = (height - d.tabs.height - taken - (detail ? d.touch : 0)) / shown.moves.length - d.gap.md;
  const picture = large ? p.still.small : Math.round(Math.max(p.still.least, Math.min(p.still.most, room)));

  const start = <Button label={open ? 'Resume workout' : saved ? 'Start another workout' : 'Start workout'}
    onPress={() => { haptic('medium'); go.start(partial); }} testID="dawn-begin" />;
  const others = (
    <View style={s.pair}>
      {saved ? <Button kind="plain" label="See today’s workout" onPress={() => go.history(saved.id)} />
        : <Button kind="plain" label="Edit workout" onPress={() => go.edit('a')} />}
      <Button kind="plain" label={saved && !partial ? 'Done for today' : 'Not yet'} onPress={go.today} />
    </View>
  );
  // With large text the list comes first. Start stays in reach only where that leaves room to read what is in it.
  const docked = !large || height >= p.short;
  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-ready">
        <View style={[inset, s.words, short && s.wordsShort]}>
          <Txt role="strong" tone="accent">{lead}</Txt>
          <Txt role={large || short || width < p.narrow ? 'big' : 'huge'} header>{shown.name}</Txt>
          <Txt role={short || large ? 'body' : 'lead'} style={s.facts}>{sizeOf(shown)}</Txt>
          <Txt tone="muted">{detail ?? atHand(shown, profile.unit)}</Txt>
        </View>
        <View style={[inset, s.list]}>
          {shown.moves.map((move, i) => (
            <Rise key={move.id} index={i}>
              <View accessible accessibilityLabel={`${move.name}. ${moveLabel(move, profile.unit)}`} style={s.row}>
                <Still move={move} size={picture} />
                <View style={s.fill}>
                  <Txt role={short ? 'strong' : 'title'}>{move.name}</Txt>
                  <Txt role="small" tone="muted">{moveLabel(move, profile.unit)}</Txt>
                </View>
              </View>
            </Rise>
          ))}
        </View>
        {large && <View style={[inset, s.after]}>{!docked && start}{others}</View>}
        <View style={s.credit}><BodyCredit /></View>
      </DawnScroll>
      {docked && (
        <View style={[inset, s.dock, { borderColor: ground.line }]}>
          {start}
          {!large && others}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingBottom: d.gap.sm },
  words: { gap: d.gap.xs, paddingTop: d.gap.xxl },
  wordsShort: { paddingTop: d.gap.lg },
  facts: { paddingTop: d.gap.xs },
  list: { flexGrow: 1, justifyContent: 'space-evenly', gap: d.gap.sm, paddingTop: d.gap.md },
  after: { gap: d.gap.sm, paddingTop: d.gap.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg },
  credit: { paddingTop: d.gap.sm },
  dock: { paddingTop: d.gap.md, borderTopWidth: StyleSheet.hairlineWidth },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly' },
});
