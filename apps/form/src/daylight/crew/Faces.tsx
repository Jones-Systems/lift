// Faces: first letters in soft tones, and one person keeps one tone everywhere. You are green, a small sun mark says someone trains now, and Coach is a dark square with a spark, never a face.
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { TextScaleOverride } from '../../variants/a/theme';
import { dateNumber, monthName, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Nav } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { daylight } from '../shared/tokens';
import { DANA, letters, useCrew, type Pal, type Tone } from './people';
import { thens } from './then';
import { box, clear, face, lift, row, wash } from './tokens';

const fill: Record<Tone, string> = { aqua: wash.aquaDeep, leaf: daylight.line, mint: wash.leaf, line: daylight.quiet };
/** Letters that stay the size of their mark. */
export const Still = ({ children }: { children: ReactNode }) => <TextScaleOverride fontScale={1}>{children}</TextScaleOverride>;

export function Face({ pal, me, all = [], of = face.entry, done }: { pal?: Pal; /** This person. */ me?: boolean; all?: readonly Pal[]; of?: number; /** Shows a small tick. */ done?: boolean }) {
  const { s } = useForm(), styles = useStyles(), name = me ? s.profile.name || 'You' : pal?.name ?? '', now = !me && pal?.today === 'doing';
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: of, height: of }}>
    <View style={[styles.round, { width: of, height: of, borderRadius: of / 2, backgroundColor: me ? daylight.action : fill[pal?.tone ?? 'line'] }]}><Still><Txt role={of > 70 ? 'pageTitle' : of > 40 ? 'button' : 'caption'} tone={me ? 'onAction' : 'ink'} style={of > 40 ? undefined : styles.bold}>{me ? name[0] : letters(name, all)}</Txt></Still></View>
    {done && of > 30 ? <View style={styles.badge}><Still><Icon name="check" tone="onAction" box={12} /></Still></View> : now && of > 30 ? <View style={[styles.badge, styles.now]}><Still><Icon name="play" box={10} /></Still></View> : null}
  </View>;
}
/** A few faces that overlap a little. */
export function FaceStack({ pals, all, most = 3 }: { pals: readonly Pal[]; all: readonly Pal[]; most?: number }) {
  const styles = useStyles();
  return <View style={styles.stack}>{pals.slice(0, most).map((p, i) => <View key={p.id} style={[styles.stacked, i > 0 && styles.over]}><Face pal={p} all={all} of={face.stack} /></View>)}{pals.length > most ? <Txt role="caption" tone="soft" style={styles.rest}>{`+${pals.length - most}`}</Txt> : null}</View>;
}
/** A day in a round mark, for today and for your own earlier workouts. */
export function DateMark({ date, of, now }: { date: string; of: number; now?: boolean }) {
  const styles = useStyles();
  return <View style={[styles.round, now ? styles.today : styles.then, { width: of, height: of, borderRadius: of / 2 }]}><Still>{now ? <Txt role="button" digits>{`${dateNumber(date)}`}</Txt> : <><Txt role="caption" tone="soft" style={styles.close}>{monthName(date)}</Txt><Txt role="bodyStrong" digits style={styles.close}>{`${dateNumber(date)}`}</Txt></>}</Still></View>;
}
/** Coach's mark: square, dark, with a spark. Nothing else looks like it. */
export function CoachMark({ of = face.entry }: { of?: number }) {
  return <View style={[useStyles().coach, { width: of, height: of, borderRadius: of * 0.32 }]}><Still><Icon name="sparkles" tone="onAction" box={of * 0.48} /></Still></View>;
}
const COACH = 'Coach. Talk or type. Coach is part of the app, not a person';
export function CoachButton({ of = face.entry }: { of?: number }) { const { coach } = useForm(); return <Tap testID="coach-button" label={COACH} onPress={() => coach(true)}><CoachMark of={of} /></Tap>; }

/** Whose page is open. */
function whose(nav: Nav): string {
  if (nav.tab === 'plan' || nav.tab === 'progress' || nav.tab === 'more') return 'you';
  const on = [...nav.stacks[nav.tab]].reverse().find((r) => r.name === 'friend' || r.name === 'session' || r.name === 'trainer'); return on ? (on.name === 'trainer' ? 'trainer' : on.p.id) : nav.tab === 'people' ? 'all' : 'today';
}
/** The way around: you, today, the people in your group, then everyone at once, and Coach at the end. With no group, your own earlier workouts stand there. */
export function FaceRow({ tight, top }: { /** Someone is reading down the page. */ tight: boolean; top: number }) {
  const { s, go, home, coach } = useForm(), { pals, people, groups } = useCrew(), styles = useStyles(), { calm, short, scale } = useLook(), low = short && !tight, [at] = useState(() => new Animated.Value(tight || short ? 1 : 0)), on = whose(s.nav), least = low ? face.entry : face.tight, grow = Math.min(scale, 1.25);
  useEffect(() => { const run = Animated.timing(at, { toValue: tight || short ? 1 : 0, duration: calm ? 1 : motion.quick, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, tight, short]);
  const between = (open: number, shut: number) => at.interpolate({ inputRange: [0, 1], outputRange: [open, shut] });
  const today = () => { home('today'); go('today'); }, everyone = () => { home('people'); go('people'); };
  const mark = (id: string, label: string, spoken: string, press: () => void, inner: (of: number) => ReactNode, of: number = face.pal, testID = `face-${id}`) => {
    const chosen = on === id, room = face.ring * 4;
    return <Tap key={id} testID={testID} role={id === 'coach' ? 'button' : 'tab'} chosen={chosen} label={spoken} onPress={press} style={styles.step}>
      <Animated.View style={[styles.ring, chosen && styles.ringOn, { width: between(of + room, least + room), height: between(of + room, least + room) }]}><Animated.View style={{ transform: [{ scale: between(1, least / of) }] }}>{inner(of)}</Animated.View></Animated.View>
      <Animated.View style={[styles.name, { height: between(20 * grow, 0), opacity: between(1, 0) }]}><Txt role="caption" tone={chosen ? 'ink' : 'soft'} numberOfLines={1} style={chosen ? styles.bold : undefined}>{label}</Txt></Animated.View>
    </Tap>;
  };
  return <View accessibilityRole="tablist" testID="faces" style={[styles.bar, { paddingTop: top }, tight && styles.raised]}><TextScaleOverride fontScale={grow === 1 ? null : grow}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.grow} contentContainerStyle={styles.faces}>
      {mark('you', 'You', 'You. Your plan, progress and everything else', () => (on === 'you' ? go(s.nav.tab) : home('plan')), (of) => <Face me of={of} />, face.me)}
      {mark('today', 'Today', 'Today', today, (of) => <DateMark now date={TODAY} of={of} />)}
      {pals.length ? pals.map((p) => mark(p.id, p.name, `${p.name}${p.today === 'doing' ? ', training now' : p.today === 'done' ? ', done today' : ''}`, () => { today(); go('friend', { id: p.id }); }, (of) => <Face pal={p} all={pals} of={of} done={p.today === 'done'} />))
        : thens(s).map((x) => mark(x.session.id, x.short, `${x.label}, ${x.session.name}`, () => { today(); go('session', { id: x.session.id }); }, (of) => <DateMark date={x.session.date} of={of} />))}
      {people.trainer.stage === 'on' ? mark('trainer', DANA.name, `${DANA.name}, your therapist`, () => { everyone(); go('trainer'); }, (of) => <Face pal={DANA} all={pals} of={of} />) : null}
    </ScrollView>
    <View style={styles.last}>{mark('all', groups.length ? (pals.length > 1 ? `All ${pals.length + 1}` : 'Group') : 'Invite', groups.length ? `Your group, all ${pals.length + 1} people` : 'Train with someone', everyone, (of) => <View style={[styles.round, styles.all, { width: of, height: of, borderRadius: of / 2 }]}><Still><Icon name={groups.length ? 'users-round' : 'plus'} tone="action" box={of * 0.46} /></Still></View>)}
      {mark('coach', 'Coach', COACH, () => coach(true), (of) => <CoachMark of={of} />, face.pal, 'coach-button')}</View>
  </TextScaleOverride></View>;
}
/** How tall the row is below the clock. */
export const rowRoom = (short: boolean, scale: number) => (short ? row.low : row.open + 20 * (Math.min(scale, 1.25) - 1));

const useStyles = makeStyles(({ c, short, scale }) => ({
  grow: { flex: 1 }, round: { alignItems: 'center', justifyContent: 'center' }, bold: { fontWeight: '700' as const }, close: { lineHeight: box.dateLine },
  badge: { position: 'absolute', right: box.badgeOff, bottom: box.badgeOff, width: box.badge, height: box.badge, borderRadius: box.badge / 2, backgroundColor: c.action, borderWidth: box.thin, borderColor: c.panel, alignItems: 'center', justifyContent: 'center' }, now: { backgroundColor: wash.glow },
  stack: { flexDirection: 'row', alignItems: 'center' }, stacked: { borderRadius: face.stack, borderWidth: box.thin, borderColor: c.panel }, over: { marginLeft: face.overlap }, rest: { marginLeft: space.s4 },
  today: { backgroundColor: c.panel, borderWidth: box.thin, borderColor: c.ink }, then: { backgroundColor: wash.sand }, all: { backgroundColor: wash.leaf }, coach: { backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', backgroundColor: c.panel, alignItems: 'flex-start' }, raised: { ...lift.low },
  faces: { paddingLeft: space.s12, paddingRight: space.s8, alignItems: 'flex-end' }, step: { minWidth: short ? row.lowStep : row.step * Math.min(scale, 1.15), minHeight: size.target, alignItems: 'center', justifyContent: 'flex-end' },
  ring: { alignItems: 'center', justifyContent: 'center', borderRadius: box.full, borderWidth: face.ring, borderColor: clear }, ringOn: { borderColor: c.action }, name: { justifyContent: 'center', overflow: 'hidden', maxWidth: row.step * 1.5 },
  last: { flexDirection: 'row', paddingRight: space.s8, alignSelf: 'stretch', alignItems: 'flex-end', borderLeftWidth: size.line, borderLeftColor: c.line },
}));
