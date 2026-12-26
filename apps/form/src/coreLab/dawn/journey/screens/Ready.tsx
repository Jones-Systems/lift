import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon, type IconName } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import type { Plan, Profile } from '../../../contract';
import { countOf, moveLabel, targetsOf } from '../model';
import { DawnScroll, hop, Rise } from '../motion';
import { useLiftoff } from '../plan/Liftoff';
import { Spot } from '../plan/paper';
import { Resting } from '../plan/Resting';
import { WaitingSun } from '../plan/WaitingSun';
import { useDawn } from '../state';
import { Button, d, Glow, theme, Txt, useGutter, useLarge } from '../ui';

const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

/** What to fetch before starting, down to the weights this workout uses. */
function atHand(plan: Plan, unit: Profile['unit']) {
  const loads = [...new Set(plan.moves.flatMap(targetsOf).map(set => displayLoad(set.kg, unit)))].filter(Boolean).sort((a, b) => a - b);
  return loads.length ? `Have your ${list(loads.map(formatNumber))} ${unit} dumbbells at hand` : 'No equipment, just some floor space';
}

/** Names today's workout and lists it. A workout begins only from the button that says so. */
export function Ready() {
  const { active, go, latest, plan, profile, reduced, resumable } = useDawn();
  const large = useLarge();
  const { width, height } = useWindowDimensions();
  const gutter = useGutter();
  const saved = active ? null : latest;
  const partial = saved && resumable(saved) ? saved : undefined;
  const open = active ?? partial;
  const shown = open?.plan ?? plan;
  // A workout finished today has already brought the sun up.
  const risen = saved && !partial ? 1 : 0;
  const lift = useSharedValue(risen);
  const { sun, aim, leave } = useLiftoff(shown);
  if (!shown.total) return <Resting title="Workout" />;

  const inset = { paddingHorizontal: gutter };
  const rows = shown.moves.length;
  // The picture gives its height to the list, so everything stays on the first screen.
  const room = height - d.tabs.height - d.plan.dock - (d.plan.listFigure + d.gap.sm) * rows - d.touch * (saved || active ? 4.8 : 3.6);
  const art = large ? d.plan.readyShort : Math.round(Math.max(d.plan.readyShort, Math.min(d.plan.ready, room)));
  const title = active ? `${shown.name} is still open` : partial ? `Pick ${shown.name} back up?` : saved ? 'You’ve trained today. Well done.' : `Ready for ${shown.name}?`;
  const detail = open ? `${open.entries.length} of ${countOf(shown.total, 'set')} in. Everything is where you left it.`
    : saved ? `${saved.plan.name} is saved. If you’d like to go again, it’s all here.` : undefined;
  const raise = () => { aim(); if (!reduced) lift.value = withSpring(1, hop); };
  const settleBack = () => { lift.value = reduced ? risen : withSpring(risen, hop); };
  const begin = () => { haptic('medium'); leave(); go.start(partial); };

  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-ready">
        <Glow height={art * 1.4} />
        <WaitingSun plan={shown} height={art} lift={lift} sunRef={sun} lit={!!risen} />
        <View style={[inset, s.words]}>
          <Txt role={width < 360 ? 'title' : 'big'} header>{title}</Txt>
          {!!detail && <Txt tone="muted">{detail}</Txt>}
          <View style={s.facts}>
            <Fact icon="clock" text={`About ${shown.minutes} min · ${countOf(shown.total, 'set')}`} />
            <Fact icon="dumbbell" text={atHand(shown, profile.unit)} />
          </View>
        </View>
        <View style={[inset, s.list]}>
          {shown.moves.map((move, i) => (
            <Rise key={move.id} index={i} tilt={i % 2 ? -1 : 1} distance={d.gap.xl}>
              <View accessible accessibilityLabel={`${move.name}. ${moveLabel(move, profile.unit)}`} style={s.row}>
                <Spot move={move} size={d.plan.listFigure} patch={i} />
                <View style={s.fill}>
                  <Txt role="lead" style={s.name}>{move.name}</Txt>
                  <Txt role="small" tone="muted">{moveLabel(move, profile.unit)}</Txt>
                </View>
              </View>
            </Rise>
          ))}
        </View>
      </DawnScroll>
      <View style={[inset, s.dock]}>
        <Button label={open ? 'Resume workout' : saved ? 'Start another workout' : 'Start workout'}
          onPressIn={raise} onPressOut={settleBack} onPress={begin} testID="dawn-begin" />
        <View style={s.pair}>
          {saved ? <Button kind="plain" label="See today’s workout" onPress={() => go.history(saved.id)} />
            : <Button kind="plain" label="Edit workout" onPress={() => go.edit('a')} />}
          <Button kind="plain" label={saved && !partial ? 'Done for today' : 'Not yet'} onPress={go.today} />
        </View>
      </View>
    </View>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={s.fact}>
      <Icon name={icon} size={20} color={theme.action} />
      <Txt style={s.fill}>{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: d.gap.lg },
  words: { gap: d.gap.xs, paddingTop: d.gap.md },
  facts: { gap: d.gap.xs, paddingTop: d.gap.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  list: { gap: d.gap.xs, paddingTop: d.gap.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  name: { fontFamily: theme.bold },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.xs, backgroundColor: theme.paper },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly' },
});
