// Inside one reason: where someone is, what serves it, what is next and everything logged for it. Also choosing reasons, and the check-in.
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { helpFor } from '../../whole/core/care';
import { nameOf, sayAmount, sayLoad, sayMove, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, SetGoal } from '../../whole/core/types';
import { Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { clock } from '../shared/useTraining';
import { BandHead } from './Band';
import { Climb, ClimbDates, Leaf, Line, MenuButton, MoveLine, Part, Pill, Pills, Sets, Slider, useGrow, useTone } from './parts';
import { CheckIns } from './Goals';
import { at, gutter } from './tokens';
import { addCheck, adds, asksOn, around, behind, checkFor, keep, keptBy, kinds, leadOf, line, logFor, mainFor, MOST, Name, nextFor, options, reach, reasonById, reasonsOf, sayLine, waits, type Reason as Why } from './why';

const top = (x: SetGoal, id: string, units: 'lb' | 'kg') => sayLoad(x, id, units) || sayAmount(x);
/** "From 10 lb to 30 lb", or only where it is now. */
export const sayGain = (x: { id: string; from: SetGoal; to: SetGoal }, units: 'lb' | 'kg') => { const a = top(x.from, x.id, units), b = top(x.to, x.id, units); return a === b ? `${b} each set` : `${a} at first, ${b} now`; };

export function Reason({ p }: { p: Params }) {
  const { s, go } = useForm(), r = reasonById(s, p.id); if (!r) return <Leaf title="Not one of your reasons now"><Button label="See your reasons" onPress={() => go('reasons')} /></Leaf>;
  return <Open r={r} />;
}
function Open({ r }: { r: Why }) {
  const { s, go, back, change } = useForm(), styles = useStyles(), spot = useSpot(), grow = useGrow(), { narrow } = useLook(), tone = useTone(r), scroller = useRef<ScrollView>(null), still = useRef(new Animated.Value(1)).current, t = grow?.from ? grow.t : still, [all, setAll] = useState(false), [under, setUnder] = useState(false);
  const check = checkFor(s, r), points = line(s, r), last = points.at(-1), w = todays(s), now = w && !w.done ? w.moves.filter((m) => mainFor(s, m.id)?.id === r.id) : [], next = nextFor(s, r), easy = around(s, r), done = behind(s, r), log = logFor(s, r), known = new Set(done.map((x) => x.id));
  const fresh = options(s, r, [...known]).slice(0, 2), units = s.profile.units, rise = spot.top + size.target - at.band.paddingTop + space.s12;
  useEffect(() => { if (!spot.showing) return; scroller.current?.scrollTo({ y: 0, animated: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const behindOthers = waits(s, r.id), wait = asksOn(s, r), ready = wait !== null && wait <= TODAY;
  return <View testID="reason" style={[styles.page, { backgroundColor: tone }]}>
    <ScrollView ref={scroller} testID="reason-scroll" scrollEventThrottle={32} onScroll={(e) => { const on = e.nativeEvent.contentOffset.y > 120; if (on !== under) setUnder(on); }}>
      <BandHead reason={r} live={spot.showing} t={t} rise={rise} />
      <Animated.View style={[styles.white, { paddingBottom: spot.bottom + space.s24, opacity: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] }) }]}>
        {easy ? <Txt>{easy}</Txt> : null}
        {behindOthers ? <Txt>This one waits behind your first three. You can still count it, and lead with it any time in your reasons.</Txt> : null}
        <Part title="Where you are" testID="reason-where">
          {last ? <><Txt role="button">{`${check.name}: ${sayLine(s, r)}.`}</Txt><Climb points={points} tone={r} /><ClimbDates points={points} /><CheckIns r={r} /></> : <Txt>{`Nothing counted yet. ${check.name} is a good one for this.`}</Txt>}
          {s.profile.onHold ? null : <Pills><Pill testID="check-now" label={last ? (ready ? 'Count it again' : 'Count it now') : 'Count it for the first time'} onPress={() => go('check-in', { reason: r.id })} /><Pill testID="check-when" label="When to ask" onPress={() => go('check-in-later', { id: r.id })} /></Pills>}
          <Txt role="meta" tone="soft">{`${last && wait && !ready ? `Form asks again around ${shortDate(wait)}. ` : ''}This is your own measure, not a medical test.`}</Txt>
        </Part>
        <Part title="Coming up">
          <View>{now.map((m) => <MoveLine key={m.key} id={m.id} testID={`now-${m.id}`} sub={`Today. ${sayMove(m, units)}`} onPress={() => go('planned', { id: w!.id, key: m.key })} />)}
            {next ? <Line testID="reason-next" title={longDay(next.workout.date)} sub={next.moves.map((m) => `${nameOf(m.id)}, ${sayMove(m, units)}`).join('\n')} onPress={() => go('day', { id: next.workout.id })} last /> : now.length ? null : <Line title="Nothing planned" sub="Add a movement to any day" last />}</View>
          <Pills><Pill testID="reason-add" icon="plus" label="Add a movement for this" onPress={() => go('add-move', { reason: r.id })} /></Pills>
        </Part>
        <Part title="What serves it">
          <View>{done.map((x) => <MoveLine key={x.id} id={x.id} testID={`serves-${x.id}`} sub={`${adds(r, x.id) ?? ''}\n${sayGain(x, units)}`} onPress={() => go('movement', { id: x.id })} />)}
            {fresh.map((m, i) => <MoveLine key={m.id} id={m.id} testID={`serves-${m.id}`} sub={[adds(r, m.id), 'New to you.', helpFor(s, m.id)].filter(Boolean).join(' ')} last={i === fresh.length - 1} onPress={() => go('movement', { id: m.id })} />)}</View>
        </Part>
        {log.length ? <Part title="Everything logged for this" testID="reason-log">
          <View style={styles.log}>{(all ? log : log.slice(0, 2)).map((x) => <View key={x.session} style={styles.entry}><Tap label={`${sayDay(x.date)}, ${x.name}. Open the whole workout`} onPress={() => go('session', { id: x.session })} style={styles.when}><Txt role="bodyStrong" style={styles.grow}>{sayDay(x.date)}</Txt><Txt role="meta" tone="soft">{narrow ? '' : x.name}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>
            {x.moves.map((m, i) => <View key={`${m.id}-${i}`}><Txt tone="soft">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>)}</View>)}</View>
          {log.length > 2 ? <Pills><Pill testID="log-all" label={all ? 'Show less' : `All ${log.length} days`} onPress={() => setAll(!all)} /></Pills> : null}
        </Part> : null}
        <Pills><Pill testID="reason-can" icon="check" label="I can do this now" onPress={() => { back(); change('It’s yours. Your check-ins are kept.', (f) => reach(f, r)); }} /><Pill testID="reason-change" icon="pencil" label="Change your reasons" onPress={() => go('reasons')} /></Pills>
      </Animated.View>
    </ScrollView>
    <Animated.View pointerEvents="box-none" style={[styles.bar, { paddingTop: spot.top, opacity: t }, under && { backgroundColor: tone }]}><IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} />{under ? <Txt role="bodyStrong" numberOfLines={1} style={styles.barName}>{Name(r)}</Txt> : null}<MenuButton /></Animated.View>
  </View>;
}

const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, white: { backgroundColor: c.panel, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s32, paddingBottom: space.s32, gap: space.s40 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: gutter - space.s12, paddingBottom: space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, barName: { flex: 1, textAlign: 'center' as const },
  log: { gap: space.s24 }, entry: { gap: space.s8 }, when: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s8, borderBottomWidth: at.line, borderBottomColor: c.line },
  tools: { flexDirection: 'row' }, save: { alignSelf: 'stretch' },
  checkBar: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter }, checkPanel: { flex: 1, marginTop: space.s8, backgroundColor: c.panel, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s24 }, checkBody: { gap: space.s16, paddingBottom: space.s16 }, hows: { gap: space.s12 }, how: { flexDirection: 'row', gap: space.s12 }, dot: { ...at.dot, backgroundColor: c.action, marginTop: space.s8 },
}));
