import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import type { Profile as Person } from '../contract';
import { usePace, type Route } from './app';
import { Choice, Head, p, Page, Txt, useLarge } from './kit';
import { DAY, dayName, plural, weekStart } from './model';
import { Lane, Tap } from './motion';
import { f } from './profile.tokens';
import { bare, totals } from './progressData';
import { Figures } from './progressMoments';

/** The goal in the person's own kind of words. */
const hopes: Record<Person['goal'], string> = {
  everyday: 'Getting stronger for everyday things', strength: 'Building real strength, set by set',
  balance: 'Feeling steady on your feet', consistency: 'Making movement a habit',
};
const kits: Record<Person['equipment'], string> = { bodyweight: 'just your own bodyweight', dumbbells: 'a pair of dumbbells', gym: 'gym equipment' };

/** Who the plan is for, with this week around the athlete. */
export function Profile() {
  const { profile, update, history, week, now, active, go, back } = usePace();
  const large = useLarge();
  const sum = useMemo(() => totals(history, profile.unit), [history, profile.unit]);
  const hours = Math.floor(sum.minutes / 60);
  const monday = weekStart(now);
  const days = Array.from({ length: 7 }, (_, i) => ({ on: profile.days.includes(i), letter: dayName(monday + i * DAY + DAY / 2, 'narrow'), name: dayName(monday + i * DAY + DAY / 2, 'long') }));
  const chosen = days.filter(day => day.on).map(day => day.name);
  return (
    <Page testID="pace-profile">
      <Head back={back} />
      <Badge name={profile.name.trim() || 'Your profile'} done={week} planned={profile.days.length} />
      {sum.workouts > 0 && <Figures items={[
        { value: bare(sum.workouts), word: sum.workouts === 1 ? 'workout' : 'workouts' },
        hours ? { value: bare(hours), word: hours === 1 ? 'hour moving' : 'hours moving' } : { value: bare(sum.minutes), word: sum.minutes === 1 ? 'minute moving' : 'minutes moving' },
        ...sum.lifted ? [{ value: bare(sum.lifted), word: `${profile.unit} lifted` }] : [],
      ]} />}
      <View style={s.about}>
        <Txt role="title">{hopes[profile.goal]}</Txt>
        <Txt color={p.theme.muted}>About {profile.minutes} minutes each time, with {kits[profile.equipment]}.</Txt>
        {large ? chosen.length > 0 && <Txt role="strong">{chosen.join(', ')}</Txt> : <View style={s.days} accessible accessibilityLabel={chosen.length ? `Training days: ${chosen.join(', ')}` : 'No training days chosen yet'}>
          {days.map(day => (
            <View key={day.name} style={[s.day, day.on && s.dayOn]}>
              <Txt role="strong" color={day.on ? p.theme.ink : p.theme.muted}>{day.letter}</Txt>
            </View>
          ))}
        </View>}
      </View>
      <Places stops={[
        ...active ? [] : [['pencil', 'Edit your plan', 'Goal, days, time and kit', 'intake']] as Stop[],
        ['person-standing', 'Body proportions', 'Fit the exercises to you', 'body'],
        ['users-round', 'Groups', 'People to train alongside', 'groups'],
        ['user-round', 'Account', 'Sign in and sample data', 'account'],
      ]} go={go} />
      {active && <Txt role="detail" color={p.theme.muted}>You can edit your plan once your open workout is finished.</Txt>}
      <View style={s.units}>
        <Txt role="title">Weights in</Txt>
        <View style={s.wrap} accessibilityRole="radiogroup" accessibilityLabel="Weights in">
          {([['lb', 'Pounds'], ['kg', 'Kilograms']] as const).map(([unit, word]) => (
            <Choice key={unit} label={word} text={`${word} (${unit})`} selected={profile.unit === unit}
              onPress={() => { if (profile.unit !== unit) update({ ...profile, unit }); }} testID={`unit-${unit}`} />
          ))}
        </View>
      </View>
      <Txt role="small" color={p.theme.muted}>This is a preview with sample data. Reloading the page clears anything you change.</Txt>
    </Page>
  );
}

/** A lap around the athlete, filled by this week's workouts. */
function Badge({ name, done, planned }: { name: string; done: number; planned: number }) {
  const large = useLarge();
  const share = planned ? Math.min(1, done / planned) : 0;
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
      <View style={[s.badge, !large && s.lift]}>
        <Svg width="100%" height={f.badge.high} viewBox={`0 0 390 ${f.badge.high}`} preserveAspectRatio="xMaxYMid slice" style={StyleSheet.absoluteFill}>
          <Circle cx={272} cy={122} r={86} fill={p.color.skyBed} />
          <Lane d={`M272 ${122 + r}A${r} ${r} 0 1 0 ${272 - r} 122`} length={Math.PI * r * 1.5} width={18} color={p.color.coral} bed={p.color.coralBed} share={share} duration={1100} delay={120} />
        </Svg>
        <View style={s.athlete}><PaperFigure decorative movement="stand" size={f.badge.figure} state={share >= 1 ? 'celebrate' : 'still'} /></View>
        {!large && title}
      </View>
    </View>
  );
}

type Stop = [icon: IconName, title: string, detail: string, to: Route];

/** Places to go from here, along one quiet lane. */
function Places({ stops, go }: { stops: Stop[]; go(to: Route): void }) {
  return (
    <View>
      <View style={s.lane} />
      {stops.map(([icon, title, detail, to]) => (
        <Tap key={to} label={`${title}. ${detail}`} onPress={() => go(to)} style={s.stop} testID={`profile-${to}`} give={0.98}>
          <View style={s.station}><Icon name={icon} size={p.size.icon} color={p.theme.ink} /></View>
          <View style={s.words}>
            <Txt role="strong">{title}</Txt>
            <Txt role="detail" color={p.theme.muted}>{detail}</Txt>
          </View>
          <Icon name="chevron-right" size={p.size.iconS + 2} color={p.theme.muted} />
        </Tap>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  badge: { height: f.badge.high, marginHorizontal: -p.space.l },
  lift: { marginTop: -p.space.xxl },
  name: { position: 'absolute', left: p.space.l, top: p.space.xl, right: f.nameRight },
  athlete: { position: 'absolute', right: p.space.xxl + p.space.xxs, top: p.space.xxl },
  about: { gap: p.space.s },
  days: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: p.space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: p.space.s },
  day: { minWidth: f.bead, minHeight: f.bead, padding: p.space.s, borderRadius: p.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: p.theme.soft },
  dayOn: { backgroundColor: p.color.sun },
  lane: { position: 'absolute', left: 0, top: 0, bottom: 0, width: f.lane, borderRadius: f.lane / 2, backgroundColor: p.theme.soft },
  stop: { flexDirection: 'row', alignItems: 'center', gap: p.space.ml, minHeight: f.row, paddingVertical: p.space.xs },
  station: { width: f.lane, alignItems: 'center' },
  words: { flex: 1 },
  units: { gap: p.space.s },
});
