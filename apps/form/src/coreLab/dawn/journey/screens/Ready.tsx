import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
  if (!loads.length) return 'No equipment, just some floor space';
  const range = loads.length > 3 ? `${formatNumber(loads[0])} to ${formatNumber(loads[loads.length - 1])}` : list(loads.map(formatNumber));
  return `Have your ${range} ${unit} dumbbells at hand`;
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
  const small = height < d.plan.short;
  const rows = shown.moves.length, figure = small ? d.plan.listSmall : d.plan.listFigure;
  // The picture gives its height to the list, so everything stays on the first screen. Large text needs all of it.
  const room = height - d.tabs.height - d.plan.dock - (figure + d.gap.sm) * rows - d.touch * (saved || active ? 4.6 : 3.4);
  const art = Math.round(Math.max(d.plan.readyLeast, Math.min(d.plan.ready, room)));
  const title = active ? `${shown.name} is still open` : partial ? `Continue ${shown.name}?` : saved ? 'You’ve trained today. Well done.' : `Ready for ${shown.name}?`;
  const detail = open ? `${open.entries.length} of ${countOf(shown.total, 'set')} done. Everything is where you left it.`
    : saved ? `${saved.plan.name} is saved. If you’d like to go again, it’s all here.` : undefined;
  const raise = () => { aim(); if (!reduced) lift.value = withSpring(1, hop); };
  const settleBack = () => { lift.value = reduced ? risen : withSpring(risen, hop); };
  const begin = () => { haptic('medium'); leave(); go.start(partial); };

  const start = <Button label={open ? 'Resume workout' : saved ? 'Start another workout' : 'Start workout'}
    onPressIn={raise} onPressOut={settleBack} onPress={begin} testID="dawn-begin" />;
  const others = (
    <View style={s.pair}>
      {saved ? <Button kind="plain" label="See today’s workout" onPress={() => go.history(saved.id)} />
        : <Button kind="plain" label="Edit workout" onPress={() => go.edit('a')} />}
      <Button kind="plain" label={saved && !partial ? 'Done for today' : 'Not yet'} onPress={go.today} />
    </View>
  );
  const fetch = <Fact icon="dumbbell" text={atHand(shown, profile.unit)} />;
  // With large text the list comes first. Start stays in reach only where that leaves room to read what is in it.
  const docked = !large || height >= d.plan.short;
  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-ready">
        <Glow height={art * 1.4} />
        {!large && <WaitingSun plan={shown} height={art} lift={lift} sunRef={sun} lit={!!risen} />}
        <View style={[inset, s.words]}>
          <Txt role={width < 360 || large ? 'title' : 'big'} header>{title}</Txt>
          {!!detail && <Txt tone="muted">{detail}</Txt>}
          {large ? <Txt tone="muted">{`${shown.minutes} min · ${countOf(shown.total, 'set')}`}</Txt> : (
            <View style={s.facts}>
              <Fact icon="clock" text={`${shown.minutes} min · ${countOf(rows, 'exercise')} · ${countOf(shown.total, 'set')}`} />
              {fetch}
            </View>
          )}
        </View>
        <View style={[inset, s.list]}>
          {shown.moves.map((move, i) => (
            <Rise key={move.id} index={i} tilt={i % 2 ? -1 : 1} distance={d.gap.xl}>
              <View accessible accessibilityLabel={`${move.name}. ${moveLabel(move, profile.unit)}`} style={s.row}>
                <Spot move={move} size={figure} />
                <View style={s.fill}>
                  <Txt role={small ? 'strong' : 'lead'} style={s.name}>{move.name}</Txt>
                  <Txt role="small" tone="muted">{moveLabel(move, profile.unit)}</Txt>
                </View>
              </View>
            </Rise>
          ))}
        </View>
        {large && <View style={[inset, s.after]}>{fetch}{!docked && start}{others}</View>}
      </DawnScroll>
      {docked && (
        <View style={[inset, s.dock]}>
          <PaperFade />
          {start}
          {!large && others}
        </View>
      )}
    </View>
  );
}

/** The list runs under the edge of the buttons, so it is plain that there is more to scroll to. */
function PaperFade() {
  return (
    <View pointerEvents="none" aria-hidden style={s.fade}>
      <Svg width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="ready-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.paper} stopOpacity={0} />
            <Stop offset="1" stopColor={theme.paper} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="1" height="1" fill="url(#ready-fade)" />
      </Svg>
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
  words: { gap: d.gap.xs, paddingTop: d.gap.sm },
  facts: { gap: d.gap.xs, paddingTop: d.gap.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  list: { gap: d.gap.xs, paddingTop: d.gap.sm },
  after: { gap: d.gap.sm, paddingTop: d.gap.md },
  fade: { position: 'absolute', left: 0, right: 0, top: -d.plan.fade, height: d.plan.fade },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  name: { fontFamily: theme.bold },
  dock: { paddingTop: d.gap.sm, paddingBottom: d.gap.xs, backgroundColor: theme.paper },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly' },
});
