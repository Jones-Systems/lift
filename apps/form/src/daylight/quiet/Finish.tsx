// The end of a workout, set like the last page of a good book: what you moved in very large type, and under it every set as a step up.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { resultsOf } from '../../whole/areas/workout/results';
import { longDay } from '../../whole/core/dates';
import { lifted, nameOf, nextWorkout, plural, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Arrive, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { lifeOf } from '../shared/training/life';
import { CoachWord } from './CoachWord';
import { Stair } from './lines';
import { Act, Ground, Link, Links, Part, Row, Rule, Serif, setsLine, Steady, useGutter, usePaper, Words } from './parts';
import { k } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
const felt = (how: 'easy' | 'right' | 'hard') => (how === 'easy' ? 'Coach can offer a little more next time.' : how === 'hard' ? 'Coach can offer a little less next time.' : 'Next time stays about the same.');
export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), edge = useGutter(), ground = usePaper(), { short, roomy, narrow } = useLook(), x = s.sessions[0];
  const head = <View style={styles.head}><Txt role="bodyStrong" style={styles.grow}>{x?.name ?? ''}</Txt><CoachWord /></View>;
  if (!x) return <View testID="finish" style={[styles.page, { paddingTop: top, paddingHorizontal: edge, paddingBottom: bottom }]}>{head}<View style={styles.grow}><Serif as="title">Nothing to show yet</Serif></View><Act testID="finish-done" label="Go to Today" onPress={() => home('today')} /></View>;
  const r = resultsOf(s, x), units = s.profile.units, before = s.sessions.find((y) => y.id !== x.id && y.name === x.name), more = before ? totalLifted(x.moves) - totalLifted(before.moves) : 0, next = nextWorkout(s), life = lifeOf(s, x), loaded = totalLifted(x.moves) > 0; let run = 0;
  const steps = x.moves.flatMap((m) => m.sets.filter((y) => !loaded || lifted(y, m.id) > 0).map((y, i) => { run += loaded ? lifted(y, m.id) : y.secs ?? y.reps ?? 0; return { key: `${m.id}-${i}`, n: run, label: `${nameOf(m.id)}, set ${i + 1}` }; }));
  return <View testID="finish" style={styles.page}><Ground /><ScrollView testID="finish-scroll" contentContainerStyle={{ paddingTop: top, paddingBottom: space.s24 }}><View style={{ paddingHorizontal: edge }}>{head}<Serif as={short ? 'titleShort' : 'title'} cap={narrow ? 1.1 : 1.3} accessibilityRole="header">{r.title}</Serif></View>
    <View style={[styles.sum, { paddingHorizontal: edge }]}><Total to={r.total} /><Serif as="cue" cap={1.3}>{r.of}</Serif>{life ? <Txt role="bodyStrong" tone="action">{life.title}</Txt> : null}<Txt tone="soft">{[`${plural(r.sets, 'set')} in ${plural(x.minutes, 'minute')}`, more > 0 && loaded ? `${more.toLocaleString('en-US')} lb more than last time` : ''].filter(Boolean).join('. ')}</Txt></View>
    <View style={{ paddingHorizontal: edge }}><Txt role="bodyStrong" testID="finish-line">{loaded ? 'Each set with weight is one step up' : 'Each set is one step up'}</Txt><Stair id={x.id} steps={[{ key: 'start', n: 0, label: 'Start' }, ...steps]} high={short ? k.stairShort - space.s20 : k.stair + space.s16} draw={1600} /><Rule ink /><View style={styles.ends}><Txt role="meta" tone="soft" digits>First set</Txt><Txt role="meta" tone="soft" digits>Last set</Txt></View></View>
    <Arrive style={[styles.body, { paddingHorizontal: edge }]}>
      <View><Txt role="bodyStrong">How did it feel?</Txt><Words label="How did it feel?" testID="feel" options={feels} value={x.feel ?? null} onChange={(feel) => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === x.id ? { ...y, feel } : y)) }))} />{x.feel ? <Txt tone="soft" style={styles.sub}>{felt(x.feel)}</Txt> : null}</View>
      {r.ups.length || r.found.length ? <View><Txt role="bodyStrong" style={styles.sub}>{r.ups.length ? 'More than before' : 'Your starting weights'}</Txt><Rule />{r.ups.length ? r.ups.map((u) => <Row key={u.id} title={nameOf(u.id)} sub={u.words} onPress={() => go('movement', { id: u.id })} testID={`up-${u.id}`} />) : r.found.map((u) => <Row key={u.id} title={nameOf(u.id)} right={`${u.load} ${units}`} />)}</View> : null}
      <Part title="What you did">{x.moves.map((m, i) => <View key={`${m.id}-${i}`} style={[styles.did, roomy && styles.tall]}><Txt style={roomy ? undefined : styles.grow}>{nameOf(m.id)}</Txt><Txt tone="soft" digits>{setsLine(m.sets, m.id, units)}</Txt></View>)}<Links><Link testID="finish-fix" label="Fix something" onPress={() => { home('progress'); go('session', { id: x.id }); }} /><Link testID="finish-share" label="Show your group" onPress={() => go('share', { id: x.id })} /></Links></Part>
      <Txt tone="soft">{[r.planned ? `${r.finished} of ${plural(r.planned, 'workout')} this week` : '', next ? `${next.name} is next, on ${longDay(next.date)}` : ''].filter(Boolean).join('. ')}.</Txt>
    </Arrive></ScrollView>
    <View pointerEvents="none" style={[styles.clock, ground, { height: top - space.s4 }]} />
    <View style={{ paddingHorizontal: edge, paddingBottom: bottom + space.s8, paddingTop: space.s8 }}><Act testID="finish-done" label="Done" onPress={() => home('today')} /></View></View>;
}
/** Counts up once, as the line under it climbs. */
function Total({ to }: { to: number }) {
  const { calm, narrow } = useLook(), [n, setN] = useState(calm ? to : 0);
  useEffect(() => { if (calm) { setN(to); return undefined; } const from = Date.now(), timer = setInterval(() => { const part = Math.min(1, (Date.now() - from) / 1600); setN(Math.round(to * part)); if (part === 1) clearInterval(timer); }, 32); return () => clearInterval(timer); }, [calm, to]);
  return <Steady to={1}><Serif as={narrow ? 'count' : 'huge'} cap={1.15} digits testID="finish-total" accessibilityLabel={to.toLocaleString('en-US')}>{n.toLocaleString('en-US')}</Serif></Steady>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, clock: { position: 'absolute', top: 0, left: 0, right: 0 }, head: { flexDirection: 'row', alignItems: 'center', minHeight: k.head }, sum: { paddingTop: space.s16, paddingBottom: space.s8 }, body: { paddingTop: space.s24, gap: space.s32 }, sub: { paddingVertical: space.s8 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.s4 }, did: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12, paddingVertical: space.s4 }, tall: { flexDirection: 'column', gap: 0 },
}));
