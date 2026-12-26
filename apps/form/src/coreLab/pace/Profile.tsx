import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import type { Profile as Person } from '../contract';
import { usePace, type Route } from './app';
import { Choice, Head, p, Page, Txt, useLarge } from './kit';
import { DAY, dayName, plural, weekStart, wholeWeight } from './model';
import { Hop, Lane, Stride, Tap, useSeen } from './motion';
import { f } from './profile.tokens';
import { totals } from './progressData';

/** The goal in the person's own kind of words. */
const hopes: Record<Person['goal'], string> = {
  everyday: 'Getting stronger for everyday things', strength: 'Building real strength, set by set',
  balance: 'Feeling steady on your feet', consistency: 'Making movement a habit',
};
const kits: Record<Person['equipment'], string> = { bodyweight: 'just your own bodyweight', dumbbells: 'a pair of dumbbells', gym: 'gym equipment' };

/** Who the plan is for, with the athlete on a lap badge. */
export function Profile() {
  const { profile, update, history, week, now, active, go, back } = usePace();
  const large = useLarge();
  const sum = useMemo(() => totals(history), [history]);
  const monday = weekStart(now);
  const days = Array.from({ length: 7 }, (_, i) => ({ on: profile.days.includes(i), letter: dayName(monday + i * DAY + DAY / 2, 'narrow'), name: dayName(monday + i * DAY + DAY / 2, 'long') }));
  const chosen = days.filter(day => day.on).map(day => day.name);
  return (
    <Page testID="pace-profile">
      <Head back={back} />
      <Badge name={profile.name.trim() || 'Your profile'} done={week} planned={profile.days.length} sum={sum} unit={profile.unit} />
      <View style={s.about}>
        <Txt role="title">{hopes[profile.goal]}</Txt>
        <Txt color={p.theme.muted}>About {profile.minutes} minutes each time, with {kits[profile.equipment]}.</Txt>
        <View style={[s.days, large && s.wrap]} accessible accessibilityLabel={chosen.length ? `Training days: ${chosen.join(', ')}` : 'No training days chosen yet'}>
          {days.map(day => (
            <View key={day.name} style={[s.day, day.on && s.dayOn]}>
              <Txt role="strong" color={day.on ? p.theme.ink : p.theme.muted}>{day.letter}</Txt>
            </View>
          ))}
        </View>
      </View>
      <Bend stops={[
        ...active ? [] : [['pencil', 'Edit your plan', 'Goal, days, time and kit', 'intake', p.color.sun]] as Stop[],
        ['person-standing', 'Body proportions', 'Fit the movements to you', 'body', p.color.coral],
        ['users-round', 'Groups', 'People to train alongside', 'groups', p.color.sky],
        ['user-round', 'Account', 'Sign in and sample data', 'account', p.color.mint],
      ]} go={go} />
      {active && <Txt role="detail" color={p.theme.muted}>You can edit your plan once your open workout is finished.</Txt>}
      <View style={s.units}>
        <Txt role="title">Weights in</Txt>
        <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Weights in">
          {([['lb', 'Pounds'], ['kg', 'Kilograms']] as const).map(([unit, word]) => (
            <Hop key={unit} beat={profile.unit === unit} height={5}>
              <Choice label={word} text={`${word} (${unit})`} selected={profile.unit === unit} tone={p.color.sun}
                onPress={() => { if (profile.unit !== unit) update({ ...profile, unit }); }} testID={`unit-${unit}`} />
            </Hop>
          ))}
        </View>
      </View>
      <Txt role="small" color={p.theme.muted}>This is a preview with sample data. Reloading the page clears anything you change.</Txt>
    </Page>
  );
}

/** A lap around the athlete, filled by this week's workouts, with a few true totals beside it. */
function Badge({ name, done, planned, sum, unit }: { name: string; done: number; planned: number; sum: ReturnType<typeof totals>; unit: Person['unit'] }) {
  const large = useLarge();
  const share = planned ? Math.min(1, done / planned) : 0;
  const hours = Math.floor(sum.minutes / 60);
  const facts: [string, string, string][] = [
    [String(sum.workouts), sum.workouts === 1 ? 'workout' : 'workouts', p.color.sun],
    hours ? [String(hours), hours === 1 ? 'hour moving' : 'hours moving', p.color.sky] : [String(sum.minutes), 'min moving', p.color.sky],
    [wholeWeight(sum.kg, unit).toLocaleString('en-US'), `${unit} lifted`, p.color.mint],
  ];
  const r = 104;
  const title = (
    <View style={large ? undefined : s.name}>
      <Txt role="hero" header>{name}</Txt>
      {planned > 0 && <Txt role="detail" color={p.theme.muted}>{!done ? `${plural(planned, 'workout')} planned each week` : done >= planned ? `${plural(done, 'workout')} this week, all your days` : `${done} of ${plural(planned, 'workout')} this week`}</Txt>}
    </View>
  );
  return (
    <View>
      {large && title}
      <View style={[s.badge, !large && s.lift, (large || !sum.workouts) && s.alone]}>
        <Svg width="100%" height={f.badge.high} viewBox={`0 0 390 ${f.badge.high}`} preserveAspectRatio="xMaxYMid slice" style={StyleSheet.absoluteFill}>
          <Circle cx={272} cy={130} r={86} fill={p.color.skyBed} />
          <Lane d={`M272 ${130 + r}A${r} ${r} 0 1 0 ${272 - r} 130`} length={Math.PI * r * 1.5} width={18} color={p.color.coral} bed={p.color.coralBed} share={share} duration={1100} delay={120} />
          <Circle cx={352} cy={42} r={20} fill={p.color.sun} />
        </Svg>
        <View style={s.athlete}><PaperFigure decorative movement="stand" size={f.badge.figure} state={share >= 1 ? 'celebrate' : 'still'} /></View>
        {!large && title}
        {!large && sum.workouts > 0 && <View style={s.medals}>
          {facts.map(([value, word, color], i) => (
            <Stride key={word} index={i + 1} from="left" far={34} style={medalAt[i]}>
              <View accessible accessibilityLabel={`${value} ${word}`} style={[s.medal, i > 0 && s.medalSmall, { backgroundColor: color }]}>
                <Txt role="title">{value}</Txt><Txt role="small" center>{word}</Txt>
              </View>
            </Stride>
          ))}
        </View>}
      </View>
      {large && sum.workouts > 0 && facts.map(([value, word]) => <Txt key={word}>{value} {word}</Txt>)}
    </View>
  );
}

type Stop = [icon: IconName, title: string, detail: string, to: Route, color: string];

/** Places to go from here, sitting along one bend of the track. */
function Bend({ stops, go }: { stops: Stop[]; go(to: Route): void }) {
  const { ref, seen } = useSeen();
  const large = useLarge();
  const high = f.row * stops.length;
  const r = f.bend;
  // Each stop sits where the curve is at its height.
  const at = (y: number) => Math.sqrt(r * r - (y - high / 2) ** 2) - Math.sqrt(r * r - (high / 2) ** 2);
  const x0 = f.lane / 2;
  const ends = [f.row / 2, high - f.row / 2];
  return (
    <View ref={ref} collapsable={false}>
      {!large && <Svg width="100%" height={high} style={s.bend}>
        <Lane d={`M${x0 + at(ends[0])} ${ends[0]}A${r} ${r} 0 0 1 ${x0 + at(ends[1])} ${ends[1]}`} length={high} width={f.lane} color={p.theme.soft} share={1} play={seen} duration={900} />
      </Svg>}
      {stops.map(([icon, title, detail, to, color], i) => (
        <Tap key={to} label={`${title}. ${detail}`} onPress={() => go(to)} style={[s.stop, !large && { paddingLeft: at(f.row * (i + 0.5)) + (f.lane - f.station) / 2 }]} testID={`profile-${to}`} give={0.98}>
          <View style={[s.station, { backgroundColor: color }]}><Icon name={icon} size={p.size.icon} color={p.theme.ink} /></View>
          <View style={s.words}>
            <Txt role="strong">{title}</Txt>
            <Txt role="small" color={p.theme.muted}>{detail}</Txt>
          </View>
          <Icon name="chevron-right" size={p.size.iconS + 2} color={p.theme.muted} />
        </Tap>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  badge: { height: f.badge.high, marginHorizontal: -p.space.l },
  alone: { height: f.badge.highAlone },
  lift: { marginTop: -p.space.xxl },
  name: { position: 'absolute', left: p.space.l, top: p.space.xl, right: f.nameRight },
  athlete: { position: 'absolute', right: p.space.xxl + p.space.xxs, top: p.space.xxl },
  medals: { position: 'absolute', left: p.space.l, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  medal: { minWidth: f.badge.medal, minHeight: f.badge.medal, borderRadius: p.radius.pill, paddingHorizontal: p.space.s, alignItems: 'center', justifyContent: 'center' },
  medalSmall: { minWidth: f.badge.medalSmall, minHeight: f.badge.medalSmall },
  about: { gap: p.space.s },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: p.space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: p.space.s },
  day: { minWidth: f.bead, minHeight: f.bead, padding: p.space.s, borderRadius: p.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: p.theme.soft },
  dayOn: { backgroundColor: p.color.sun },
  bend: { position: 'absolute', left: 0, top: 0 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: p.space.ml, minHeight: f.row, paddingVertical: p.space.xs },
  station: { width: f.station, height: f.station, borderRadius: f.station / 2, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  units: { gap: p.space.s },
  // The badges overlap a little and sit at different heights, like medals on a hook.
  first: { marginBottom: p.space.sm },
  second: { marginLeft: -p.space.s },
  third: { marginLeft: -p.space.s, marginBottom: p.space.l },
});
const medalAt = [s.first, s.second, s.third] as const;
