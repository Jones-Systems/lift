// How much someone wants on each screen. Both ways are shown, neither is called easier, and it can be changed any day.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useForm } from '../../core/store';
import { Button, Icon, Page, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { useSpot } from '../../place';
import { stepsOn, turnSteps } from './on';
import { sizes } from './tokens';

const ways = [{ on: true, title: 'One step at a time', sub: 'Just what comes next. The rest is a tap away.' }, { on: false, title: 'Everything together', sub: 'Your week, your list and your group on one page.' }] as const;
type Props = { value: boolean | null; onChange: (on: boolean) => void; /** A workout to show in the pictures. */ name: string; id: string };

function Choices({ value, onChange, name, id }: Props) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How much on each screen" style={styles.ways}>{ways.map((w) => <Tap key={w.title} role="radio" testID={w.on ? 'way-steps' : 'way-all'} label={`${w.title}. ${w.sub}`} chosen={value === w.on} onPress={() => onChange(w.on)} style={[styles.way, value === w.on && styles.wayOn]}>
    {roomy ? null : <Phone on={w.on} name={name} id={id} />}
    <View style={styles.head}><View style={[styles.radio, value === w.on && styles.radioOn]}>{value === w.on ? <Icon name="check" tone="onAction" box={size.iconSmall - space.s4} /> : null}</View><Txt role="bodyStrong" style={styles.grow}>{w.title}</Txt></View><Txt role="meta" tone="soft">{w.sub}</Txt></Tap>)}</View>;
}
/** The real Today, drawn small: what is on it, and how much. */
function Phone({ on, name, id }: { on: boolean; name: string; id: string }) {
  const styles = useStyles(), word = (width: object, key: number) => <View key={key} style={[styles.word, width]} />;
  return <View aria-hidden style={styles.phone}>
    {on ? <><View style={[styles.top, sizes.phoneTop]}><Pic id={id} box={size.thumb} plain playing={false} /><Txt role="caption" numberOfLines={1}>{name}</Txt><View style={styles.go} /></View><View style={styles.lines}>{word(sizes.most, 0)}{word(sizes.half, 1)}</View></>
      : <><View style={[styles.top, styles.full]}><View style={styles.days}>{Array.from({ length: 7 }, (_, i) => <View key={i} style={[styles.day, i === 2 && styles.dayOn]} />)}</View><View style={styles.pair}><View style={styles.list}>{word(sizes.wide, 0)}{word(sizes.most, 1)}{word(sizes.wide, 2)}{word(sizes.some, 3)}</View><Pic id={id} box={size.step - space.s8} plain playing={false} /></View><View style={styles.go} /></View>
        <View style={styles.lines}>{word(sizes.half, 0)}<View style={styles.pair}>{Array.from({ length: 4 }, (_, i) => <View key={i} style={styles.face} />)}</View>{word(sizes.wide, 1)}{word(sizes.most, 2)}{word(sizes.wide, 3)}{word(sizes.some, 4)}</View></>}
  </View>;
}
/** In the app, from More or Settings. Nothing changes until it is saved. */
export function HowMuchPage() {
  const { s, change, home } = useForm(), now = stepsOn(s), [on, setOn] = useState(now), w = s.workouts.find((x) => !x.done) ?? s.workouts[0];
  return <Page testID="how-much" title="How much on each screen?" footer={<Button testID="how-much-save" label={on === now ? 'Keep it this way' : 'Use this'} onPress={() => { home('today'); change(on ? 'You’ll see one step at a time.' : 'You’ll see everything together.', (f) => turnSteps(f, on)); }} />}>
    <Choices value={on} onChange={setOn} name={w?.name ?? 'Full body'} id={w?.moves[0]?.id ?? 'goblet-squat'} /><Txt tone="soft">Your plan and everything you’ve saved stay the same.</Txt>
  </Page>;
}
/** The last question of a first launch. */
export function HowMuchFirst({ name, id, onDone }: { name: string; id: string; onDone: (on: boolean) => void }) {
  const styles = useStyles(), { top, bottom } = useSpot(), [on, setOn] = useState<boolean | null>(null);
  return <View testID="how-much-first" style={styles.page}><ScrollView contentContainerStyle={[styles.first, { paddingTop: top + space.s24 }]}>
    <Txt role="pageTitle" accessibilityRole="header">How much do you want on each screen?</Txt><Txt role="button" style={styles.soft}>Your plan is ready. Pick the way you’d like to see it. You can change this any time in More.</Txt>
    <Choices value={on} onChange={setOn} name={name} id={id} />
  </ScrollView><View style={[styles.foot, { paddingBottom: bottom }]}><Button testID="how-much-next" label="Next" disabled={on === null} onPress={() => on !== null && onDone(on)} /></View></View>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, first: { paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s20 }, soft: { color: c.soft }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12 },
  ways: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, way: { flex: roomy ? undefined : 1, minWidth: 0, backgroundColor: c.panel, borderRadius: size.card, ...sizes.choice, borderColor: c.line, padding: narrow ? space.s8 : space.s12, gap: space.s8 }, wayOn: { borderColor: c.action, backgroundColor: c.chosen }, head: { flexDirection: 'row', gap: space.s8, alignItems: 'center' },
  radio: { ...sizes.radio, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, radioOn: { backgroundColor: c.action, borderColor: c.action },
  phone: { ...sizes.phone, borderColor: c.line, backgroundColor: c.page, overflow: 'hidden' }, top: { backgroundColor: c.stage, paddingHorizontal: space.s12, paddingBottom: space.s12, justifyContent: 'flex-end', gap: space.s4 }, full: { paddingTop: space.s12, gap: space.s8 }, go: { ...sizes.go, backgroundColor: c.action }, lines: { padding: space.s12, gap: space.s8 }, word: { ...sizes.word, backgroundColor: c.stageDeep },
  days: { flexDirection: 'row', justifyContent: 'space-between' }, day: { ...sizes.day, backgroundColor: c.stageDeep }, dayOn: { backgroundColor: c.action }, pair: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, list: { flex: 1, gap: space.s4 + space.s4 }, face: { ...sizes.radio, borderWidth: 0, backgroundColor: c.stageDeep },
}));
