// The end of a workout: every set you did rises as a bar while the total counts up. Then, and only then, who should see it. Nobody is chosen ahead of time.
import { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, View } from 'react-native';
import { longDay, TODAY, weekOf } from '../../whole/core/dates';
import { countSets, heaviest, lifted, nameOf, nextWorkout, plural, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Button, Field, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Face } from './Faces';
import { Below, bigTitle, Did, Link, Links, Part, Switch, Words } from './parts';
import { together, useCrew, type Given } from './people';
import { box, chart, clear, face, round, text, wash } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { roomy } = useLook(), { pals, kept } = useCrew(), x = s.sessions[0], share = useShare(x);
  if (!x) return <View testID="finish" style={[styles.page, styles.none, { paddingTop: top }]}><Txt role="pageTitle">Nothing to show yet</Txt><Button label="Back to today" testID="finish-done" onPress={() => home('today')} /></View>;
  const total = totalLifted(x.moves), best = heaviest(x.moves), week = s.workouts.filter((w) => weekOf(TODAY).includes(w.date)), done = week.filter((w) => w.done).length, next = nextWorkout(s), given = kept.given.some((g) => g.session === x.id), before = s.sessions.find((y) => y.name === x.name && y.id !== x.id), more = before ? total - totalLifted(before.moves) : 0;
  const leave = () => { if (share.to.length && !given) share.send(); home('today'); };
  return <View testID="finish" style={styles.page}><ScrollView testID="finish-scroll" contentContainerStyle={{ paddingBottom: space.s24 }}>
    <View style={[styles.top, { paddingTop: top + space.s16 }]}>
      <View><Txt tone="soft">{s.profile.name ? `Well done, ${s.profile.name}` : 'Well done'}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{`${x.name}, done`}</Txt></View>
      <Rise x={x} />
      <View style={styles.facts}><View style={styles.grow}><Count to={total || countSets(x.moves)} /><Txt role="bodyStrong">{total ? 'pounds lifted' : 'sets done'}</Txt>{total && more > 0 ? <Txt tone="soft" digits>{`${more.toLocaleString('en-US')} more than last time`}</Txt> : null}</View><View style={styles.small}><Txt digits>{plural(countSets(x.moves), 'set')}</Txt><Txt digits>{plural(x.minutes, 'minute')}</Txt><Txt digits>{plural(x.moves.length, 'movement')}</Txt></View></View>
      {best ? <Txt tone="soft">{`Heaviest: ${nameOf(best.id)}, ${saySet(best.set, best.id, s.profile.units)}.`}</Txt> : null}
      <Txt tone="soft">{`${done} of ${plural(week.length, 'workout')} this week.${next ? ` Next is ${next.name} on ${longDay(next.date)}.` : ''}`}</Txt>
    </View>
    <View style={styles.body}>
      {pals.length ? <Part title={given ? 'Shared' : 'Who should see this?'} testID="who-sees-it">{given ? <Txt tone="soft">It is in the group now. You can take it back from today's page.</Txt> : <ShareWith {...share} />}</Part> : null}
      <Part title="How did it feel?"><Words label="How did it feel?" testID="feel" options={feels} value={x.feel ?? null} onChange={(feel) => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === x.id ? { ...y, feel } : y)) }))} />{x.feel ? <Txt role="meta" tone="soft">{x.feel === 'right' ? 'Good. Next time stays about the same.' : x.feel === 'easy' ? 'Noted. Coach can offer a little more next time.' : 'Noted. Coach can offer a little less next time.'}</Txt> : null}</Part>
      <Part title="Your log"><View style={styles.logs}>{x.moves.map((m, i) => <Did key={`${m.id}-${i}`} m={m} />)}</View><Links><Link testID="finish-view" label="Open it in your progress" onPress={() => { home('progress'); go('session', { id: x.id }); }} /></Links></Part>
    </View>
  </ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom }]}><Button testID="finish-done" label={share.to.length && !given ? share.words : pals.length && !given ? 'Keep it to myself' : 'Done'} onPress={leave} style={styles.done} /></View>
  </View>;
}
/** A bar for each set, grouped by movement. Taller means more weight moved. Tap a group to read it. */
function Rise({ x }: { x: Session }) {
  const { s } = useForm(), { c, calm, short } = useLook(), high = short ? box.barsShort : box.bars, styles = useStyles(), [at] = useState(() => new Animated.Value(calm ? 1 : 0)), [pick, setPick] = useState<number | null>(null), sets = x.moves.flatMap((m, g) => m.sets.map((y) => ({ g, n: lifted(y, m.id) }))), most = Math.max(1, ...sets.map((y) => y.n)), all = sets.length; let seen = 0;
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : 1500, easing: Easing.out(Easing.quad), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  const on = pick === null ? null : x.moves[pick], flat = sets.every((y) => !y.n);
  return <View style={styles.rise}><View style={styles.bars}>{x.moves.map((m, g) => <Tap key={`${m.id}-${g}`} testID={`bar-${m.id}`} chosen={pick === g} label={`${nameOf(m.id)}, ${m.sets.map((y) => saySet(y, m.id, s.profile.units)).join('; ')}`} onPress={() => setPick(pick === g ? null : g)} style={[styles.group, { flex: m.sets.length }]}>{m.sets.map((y, i) => {
    const n = lifted(y, m.id), from = (seen / all) * 0.7, tall = n ? Math.max(box.barLeast * 2, (n / most) * high) : flat ? high / 2 : box.barLeast; seen += 1;
    return <Animated.View key={i} style={[styles.bar, { backgroundColor: pick === g ? c.ink : n || flat ? c.action : chart.rail, opacity: pick === null || pick === g ? 1 : 0.4, height: at.interpolate({ inputRange: [0, from, from + 0.3, 1], outputRange: [0, 0, tall, tall] }) }]} />; })}</Tap>)}</View>
    <View style={styles.floor} /><Txt role="meta" tone="soft" accessibilityLiveRegion="polite">{on ? `${nameOf(on.id)}: ${on.sets.map((y) => saySet(y, on.id, s.profile.units)).join('; ')}` : flat ? 'Each bar is a set.' : 'Each bar is a set. Taller ones moved more.'}</Txt></View>;
}
function Count({ to }: { to: number }) {
  const { calm, roomy } = useLook(), [n, setN] = useState(calm ? to : 0);
  useEffect(() => { if (calm) { setN(to); return undefined; } const from = Date.now(), timer = setInterval(() => { const part = Math.min(1, (Date.now() - from) / 1400); setN(Math.round(to * (1 - (1 - part) ** 2))); if (part === 1) clearInterval(timer); }, 32); return () => clearInterval(timer); }, [calm, to]);
  return <Txt role="stat" digits testID="finish-total" accessibilityLabel={to.toLocaleString('en-US')} style={roomy ? undefined : text.count}>{n.toLocaleString('en-US')}</Txt>;
}

/* ---------------- choosing who sees it ---------------- */

function useShare(x?: Session) {
  const { pals, kept, keep } = useCrew(), [to, setTo] = useState<string[]>([]), [weights, setWeights] = useState(false), [words, setWords] = useState(''), names = pals.filter((p) => to.includes(p.id)).map((p) => p.name), everyone = to.length > 1 && to.length === pals.length;
  return { to, setTo, weights, setWeights, said: words, setWords, loaded: !!x && totalLifted(x.moves) > 0, words: `Share with ${everyone ? 'everyone' : names.length > 2 ? `${names.length} people` : together(names)}`,
    send: () => { if (!x || !to.length) return; const g: Given = { id: `mine-${x.id}`, session: x.id, to, weights, words: words.trim() }; keep({ given: [g, ...kept.given.filter((y) => y.session !== x.id)] }, `Shared with ${everyone ? 'everyone' : together(names)}.`); } };
}
function ShareWith({ to, setTo, weights, setWeights, said, setWords, loaded }: ReturnType<typeof useShare>) {
  const { pals, group } = useCrew(), styles = useStyles(), every = to.length === pals.length;
  return <View style={styles.share}>
    <View style={styles.faces}>{pals.map((p) => { const on = to.includes(p.id); return <Tap key={p.id} role="checkbox" testID={`to-${p.id}`} chosen={on} label={p.name} onPress={() => setTo(on ? to.filter((y) => y !== p.id) : [...to, p.id])} style={styles.pick}><View style={[styles.ring, on && styles.ringOn]}><Face pal={{ ...p, today: undefined }} all={pals} of={box.pic - space.s8} done={on} /></View><Txt role="caption" tone={on ? 'ink' : 'soft'} numberOfLines={1}>{p.name}</Txt></Tap>; })}</View>
    {pals.length > 1 ? <Links><Link testID="to-all" label={every ? 'Nobody' : `Everyone in ${group?.name}`} onPress={() => setTo(every ? [] : pals.map((p) => p.id))} /></Links> : null}
    {to.length ? <><Txt role="meta" tone="soft">{`They see the movements and reps${weights ? ', with your weights' : ''}. Nothing else.`}</Txt>{loaded ? <Switch testID="share-weights" title="Show my weights too" on={weights} onChange={setWeights} /> : null}<Field hideLabel label="Say something with it" placeholder="Say something with it, if you like" value={said} onChangeText={setWords} /></> : null}
  </View>;
}
/** The same choice for any earlier workout. */
export function Share({ p }: { p: Params }) {
  const { s, back } = useForm(), { alone } = useCrew(), x = s.sessions.find((y) => y.id === p.id) ?? s.sessions[0], share = useShare(x); if (!x) return <Below><Txt tone="soft">Your first workout can go here.</Txt></Below>;
  if (alone) return <Below testID="share-sheet"><Txt tone="soft">There is no one to share with yet. Your workouts stay with you.</Txt></Below>;
  return <Below testID="share-sheet" footer={<Button testID="share-send" disabled={!share.to.length} label={share.to.length ? share.words : 'Choose who sees it'} onPress={() => { back(); share.send(); }} />}><Txt tone="soft">{`${x.name}, ${longDay(x.date)}, ${plural(countSets(x.moves), 'set')}`}</Txt><ShareWith {...share} /></Below>;
}
const useStyles = makeStyles(({ c, roomy, narrow, short }) => ({
  page: { flex: 1, backgroundColor: wash.sand }, none: { justifyContent: 'center', padding: size.gutter, gap: space.s20 }, grow: { flex: 1, minWidth: 0 },
  top: { backgroundColor: c.panel, paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s16, borderBottomLeftRadius: round.stage, borderBottomRightRadius: round.stage },
  rise: { gap: space.s8 }, bars: { height: short ? box.barsShort : box.bars, flexDirection: 'row', alignItems: 'flex-end', gap: space.s12 }, group: { height: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: box.inner }, bar: { flex: 1, borderTopLeftRadius: box.barRound, borderTopRightRadius: box.barRound }, floor: { height: box.hair, backgroundColor: c.line, marginTop: -space.s8 },
  facts: { flexDirection: roomy || narrow ? 'column' : 'row', alignItems: roomy || narrow ? 'flex-start' : 'flex-end', gap: space.s12 }, small: narrow && !roomy ? { flexDirection: 'row', gap: space.s16 } : { alignItems: roomy ? 'flex-start' : 'flex-end' },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s24, gap: space.s32 }, logs: { gap: space.s12 }, foot: { backgroundColor: c.panel, paddingHorizontal: size.gutter, paddingTop: space.s12, borderTopWidth: box.hair, borderTopColor: c.line }, done: { minHeight: box.log },
  share: { gap: space.s8 }, faces: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, marginLeft: -space.s8 }, pick: { width: box.labelRoom, alignItems: 'center', gap: space.s4, minHeight: size.target }, ring: { borderWidth: face.ring, borderRadius: box.full, borderColor: clear, padding: box.thin }, ringOn: { borderColor: c.action },
}));
