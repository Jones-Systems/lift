// The end of a workout: well done, what it adds to the week, and one question. The day just done fills in on its own mark.
import { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, View } from 'react-native';
import { addDays, monday, shortDay, TODAY } from '../../core/dates';
import { countSets, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Session } from '../../core/types';
import { Button, Empty, Icon, Row, Rows, Section, Segments, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { useSpot } from '../../place';
import { weekDone } from '../today/changes';
import { Listen } from './parts';
import { sizes } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;

export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { roomy } = useLook(), [which] = useState(() => s.sessions[0]?.id), done = s.sessions.find((x) => x.id === which);
  if (!done) return <View testID="finish" style={[styles.page, styles.none, { paddingTop: top }]}><Empty title="No workout to show" action="Go to Today" onAction={() => home('today')}>When you finish one, it shows here.</Empty></View>;
  const name = s.profile.name, title = `Well done${name ? `, ${name}` : ''}`, words = `${plural(countSets(done.moves), 'set')} in ${plural(done.minutes, 'minute')}.`, week = weekDone(s), sofar = week.of ? (week.done >= week.of ? 'That’s every workout this week.' : `That’s ${week.done} of ${plural(week.of, 'workout')} this week.`) : '';
  return <View testID="finish" style={styles.page}><ScrollView testID="finish-scroll" contentContainerStyle={styles.scroll}>
    <View style={[styles.stage, { paddingTop: top }]}>
      <View style={styles.bar}><Listen lines={[`${title}.`, `You did ${words}`, sofar].filter(Boolean)} onStage /></View>
      {roomy ? null : <View style={styles.person}><Person id={done.moves[0].id} /></View>}
      <View style={styles.words}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Txt role="button">{words}</Txt></View>
      {week.of ? <View style={styles.week}><Marks done={done} /><Txt role="bodyStrong">{sofar}</Txt></View> : null}
    </View>
    <View style={styles.body}>
      <Section title="How did it feel?"><Segments label="How did it feel?" testID="feel" options={feels} value={(done.feel ?? '') as never} onChange={(feel: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel } : x)) }))} /></Section>
      <Rows><Row icon="list" testID="finish-view" title="See what you did" onPress={() => { home('progress'); go('session', { id: done.id }); }} /></Rows>
    </View>
  </ScrollView><View style={[styles.foot, { paddingBottom: bottom }]}><Button testID="finish-done" label="Done" onPress={() => home('today')} /></View></View>;
}
/** One mark for each workout of the week. */
function Marks({ done }: { done: Session }) {
  const { s } = useForm(), styles = useStyles(), from = monday(TODAY), list = s.workouts.filter((w) => w.date >= from && w.date < addDays(from, 7)).sort((a, b) => a.date.localeCompare(b.date));
  return <View aria-hidden style={styles.marks}>{list.map((w) => <View key={w.id} style={styles.one}>{w.done === done.id ? <Landed /> : <View style={[styles.mark, !!w.done && styles.markOn]}>{w.done ? <Icon name="check" tone="onAction" /> : null}</View>}<Txt role="meta">{w.date === TODAY ? 'Today' : shortDay(w.date)}</Txt></View>)}</View>;
}
function Landed() {
  const styles = useStyles(), { c, calm } = useLook(), [at] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, delay: motion.move, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <View style={styles.mark}>
    {calm ? null : Array.from({ length: 12 }, (_, i) => <Animated.View key={i} style={[styles.spark, { backgroundColor: i % 2 ? c.action : c.panel, opacity: at.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, 1, 0.8, 0] }), transform: [{ rotate: `${i * 30}deg` }, { translateY: at.interpolate({ inputRange: [0, 1], outputRange: [-space.s20, -sizes.flight] }) }] }]} />)}
    <Animated.View style={[styles.mark, styles.markOn, styles.over, { opacity: at.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }), transform: [{ scale: at.interpolate({ inputRange: [0, 0.3, 0.5, 1], outputRange: [0.4, 1.15, 1, 1] }) }] }]}><Icon name="check" tone="onAction" /></Animated.View>
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.page }, none: { paddingHorizontal: size.gutter }, scroll: { paddingBottom: space.s24 }, bar: { flexDirection: 'row', justifyContent: 'flex-end', minHeight: size.buttonSmall },
  stage: { backgroundColor: c.stage, paddingHorizontal: size.gutter, paddingBottom: space.s24, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, gap: space.s16, overflow: 'hidden' }, person: { ...(short ? sizes.doerShort : sizes.doer), marginTop: -space.s24 }, words: { gap: space.s4 },
  week: { gap: space.s12 }, marks: { flexDirection: 'row', flexWrap: 'wrap', ...sizes.marks }, one: { alignItems: 'center', gap: space.s4 }, mark: { ...sizes.mark, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, markOn: { backgroundColor: c.action, borderColor: c.action }, over: { position: 'absolute' }, spark: { position: 'absolute', ...sizes.spark },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s24, gap: space.s24 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, borderTopWidth: size.line, borderTopColor: c.line, backgroundColor: c.page },
}));
