// Getting stronger as real steps: each time a movement went up there is one more.
import { useMemo, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { storyOf, sayTop, type Story } from '../../whole/areas/learn/numbers';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { chart, wash } from '../shared/tokens';
import { useGrow } from './alive';
import { big, gutter, k, sizes } from './tokens';
import { Count } from './words';

type Step = { top: number; date: string; session: string; reps?: number };
/** Every time it went up for the first time, and where it began. The last few are enough. */
export function risesOf({ times, kind }: Story, most = 5): Step[] {
  const out: Step[] = []; let best = 0;
  for (const t of times) if (t.top > best || !out.length) { best = t.top; out.push({ top: t.top, date: t.date, session: t.session, reps: kind === 'load' ? t.best.reps : undefined }); }
  return out.length > most ? [out[0], ...out.slice(-(most - 1))] : out;
}
const shown = (n: number, kind: Story['kind'], units: 'lb' | 'kg') => (kind === 'load' && units === 'kg' ? Math.round(n / 2.205) : n);
/** Warm where it began, then greener with every step. */
const tonesNow = () => [wash.glow, wash.leafDeep, chart.rail, chart.bar];
export function Steps({ id }: { id: string }) {
  const { s, go } = useForm(), styles = useStyles(), { width: w, short, roomy, c } = useLook(), story = useMemo(() => storyOf(s, id), [s, id]), { units } = s.profile, steps = useMemo(() => risesOf(story, roomy ? 3 : short ? 4 : 5), [story, short, roomy]), last = story.times.at(-1), top = steps.at(-1), first = steps[0];
  if (!top || !last || !first) return <View style={styles.pad}><Txt tone="soft">Nothing logged yet. Your first set goes here.</Txt></View>;
  const unit = story.kind === 'load' ? sayTop('load', top.top, id, units).split(' ').slice(1).join(' ') : story.kind === 'secs' ? 'seconds' : 'reps', rose = steps.length > 1, tones = tonesNow(), lift1 = short ? 30 : 46, base = roomy ? 92 : 78, wide = w / steps.length;
  return <View testID="steps"><View style={styles.pad}><View style={styles.base}><Count to={shown(top.top, story.kind, units)} as={big.large} again={id} /><Txt role="sectionTitle" style={styles.shrink}>{unit}</Txt></View>
    <Txt tone="soft">{rose ? `Up from ${shown(first.top, story.kind, units)} on ${shortDate(first.date)}` : `${story.times.length === 1 ? 'Once so far' : `${story.times.length} times so far`}, last on ${shortDate(last.date)}`}</Txt>{rose ? <Txt tone="soft">{`${story.times.length} times so far`}</Txt> : null}</View>
    <View style={[styles.stairs, { height: base + (steps.length - 1) * lift1, marginTop: roomy || steps.length < 4 ? space.s16 : -(steps.length - 2) * lift1 * 0.5 }]}>
      {steps.map((x, i) => { const topmost = i === steps.length - 1, tone = topmost ? c.action : tones[Math.min(i, 2)], on = topmost ? 'onAction' as const : 'ink' as const; return <Rising key={`${id}-${x.session}`} i={i} again={id} style={{ left: i * wide, width: wide + (topmost ? 0 : 1), height: base + i * lift1 }} tone={tone}><Tap testID={`step-${i}`} label={`${sayTop(story.kind, x.top, id, units)}${x.reps ? `, ${x.reps} reps` : ''}, ${shortDate(x.date)}. Open that workout`} onPress={() => go('session', { id: x.session })} style={styles.step}>
        <Txt role="bodyStrong" tone={on} digits maxFontSizeMultiplier={1.3} numberOfLines={1}>{story.kind === 'load' ? `${shown(x.top, story.kind, units)} ${units}` : x.top}</Txt><Txt role="caption" tone={on} maxFontSizeMultiplier={1.3} numberOfLines={1}>{x.reps ? `${x.reps} reps` : story.kind === 'secs' ? 'seconds' : 'reps'}</Txt><Txt role="caption" tone={on} maxFontSizeMultiplier={1.3} numberOfLines={1}>{shortDate(x.date)}</Txt></Tap></Rising>; })}
    </View></View>;
}
/** The stairs before anything is on them. */
export function Blank({ high }: { high: number }) { const styles = useStyles(), { width: w } = useLook(), tones = [...tonesNow(), chart.now], of = tones.length; return <View aria-hidden style={[styles.stairs, { height: high }]}>{tones.map((tone, i) => <Rising key={tone} i={i} again="" style={{ left: (i * w) / of, width: w / of + 1, height: ((i + 1) / of) * high }} tone={tone}>{null}</Rising>)}</View>; }
function Rising({ i, style, tone, children, again }: { i: number; style: { left: number; width: number; height: number }; tone: string; children: ReactNode; again: string }) {
  const styles = useStyles(), at = useGrow({ after: i * 130, lasts: k.move, again });
  return <Animated.View style={[styles.rising, style, { backgroundColor: tone, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [style.height, 0] }) }] }]}>{children}</Animated.View>;
}
/** The same story small enough for a row. */
export function MiniSteps({ id, i = 0 }: { id: string; i?: number }) {
  const { s } = useForm(), styles = useStyles(), steps = risesOf(storyOf(s, id), 6), at = useGrow({ after: i * 80 }); if (steps.length < 2) return null; const least = steps[0].top, most = steps.at(-1)!.top;
  return <View aria-hidden style={styles.mini}>{steps.map((x, n) => <Animated.View key={x.session} style={[styles.miniStep, { backgroundColor: n === steps.length - 1 ? chart.bar : wash.leafDeep, height: at.interpolate({ inputRange: [0, 1], outputRange: [2, 8 + ((x.top - least) / Math.max(1, most - least)) * 22] }) }]} />)}</View>;
}
const useStyles = makeStyles(() => ({
  pad: { paddingHorizontal: gutter, gap: space.s2 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }, shrink: { flexShrink: 1 }, rising: { position: 'absolute', bottom: 0, overflow: 'hidden' }, step: { flex: 1, paddingTop: space.s8, paddingLeft: space.s8, minHeight: size.buttonSmall }, stairs: { overflow: 'hidden' },
  mini: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s2, height: sizes.mini.height }, miniStep: { width: sizes.mini.step },
}));
