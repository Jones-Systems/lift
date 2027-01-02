// The end. Today's movements once more, one after another, then what was done for each reason, the numbers, and every set.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { longDay, TODAY } from '../../whole/core/dates';
import { countSets, heaviest, nameOf, plural, sayMove, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Session } from '../../whole/core/types';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { clipFor } from '../../movements/figure/clips';
import { Glow } from '../shared/Glow';
import { Both, Line, Part, Pill, Pills, Sets, useTone } from './parts';
import { at, gutter } from './tokens';
import { chaptersOf, nextFor, nextWorkout, reasonById, keptBy, reasonsOf, type Chapter } from './why';
import { heading } from './Ready';
import type { DoneMove } from '../../whole/core/types';

const feels = [['easy', 'Easy'], ['right', 'Just right'], ['hard', 'Hard']] as const;
const after = (feel: NonNullable<Session['feel']>) => (feel === 'easy' ? 'Noted. Coach can add a little next time if you ask.' : feel === 'right' ? 'Noted. Next time stays about the same.' : 'Noted. Coach can take a little off next time if you ask.');

export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), spot = useSpot(), { short, roomy } = useLook(), [under, setUnder] = useState(false), done = s.sessions[0]; if (!done) return <View style={[styles.page, { paddingTop: spot.top }]}><Button label="Go home" onPress={() => home('today')} /></View>;
  const only = done.snack ? keptBy(s).only : null, chapters: Chapter<DoneMove>[] = only ? [{ key: only, reason: reasonById(s, only) ?? null, moves: done.moves }] : chaptersOf(s, done.moves), total = totalLifted(done.moves), best = heaviest(done.moves), units = s.profile.units, next = nextWorkout(s), missed = done.snack ? [] : reasonsOf(s).filter((r) => !chapters.some((c) => c.reason?.id === r.id)), name = s.profile.name;
  return <View testID="finish" style={styles.page}><ScrollView testID="finish-scroll" scrollEventThrottle={32} onScroll={(e) => { const now = e.nativeEvent.contentOffset.y > space.s8; if (now !== under) setUnder(now); }} contentContainerStyle={{ paddingBottom: space.s24 }}>
    <View style={[styles.top, { paddingTop: spot.top + space.s8 }]}><Glow from="aqua" to="sun" end="white" />
      <Txt role="display" accessibilityRole="header">{done.snack ? `That counts${name ? `, ${name}` : ''}.` : `${longDay(TODAY)} is done${name ? `, ${name}` : ''}.`}</Txt>
      <Again moves={done.moves} style={short || roomy ? at.finishShort : at.finish} />
    </View>
    <View style={styles.sheets}>{chapters.map((c, i) => <Arrive key={c.key} rise={space.s24 * (i + 1)}><For c={c} /></Arrive>)}
      {missed.map((r) => { const then = nextFor(s, r); return then ? <Txt key={r.id} tone="soft" style={styles.missed}>{`Nothing for ${r.about} this time. It comes up on ${longDay(then.workout.date)}.`}</Txt> : null; })}</View>
    <View style={styles.body}>
      <Part title="The numbers"><View>{total ? <Line title="Weight lifted" right={`${(units === 'kg' ? Math.round(total / 2.205) : total).toLocaleString('en-US')} ${units}`} /> : null}<Line title="Sets" right={`${countSets(done.moves)}`} /><Line title="Time" right={`${done.minutes} min`} last={!best} />{best ? <Line title="Heaviest set" sub={nameOf(best.id)} right={saySet(best.set, best.id, units)} last /> : null}</View></Part>
      <Part title="How did it feel?"><Pills>{feels.map(([id, label]) => <Pill key={id} role="radio" testID={`feel-${id}`} label={label} on={done.feel === id} onPress={() => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel: id } : x)) }))} />)}</Pills>{done.feel ? <Txt tone="soft">{after(done.feel)}</Txt> : null}</Part>
      <Part title="Every set">{done.moves.map((m, i) => <View key={`${m.id}-${i}`}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>)}</Part>
      {next ? <Txt tone="soft">{`Next is ${next.name} on ${longDay(next.date)}.`}</Txt> : null}
    </View></ScrollView>
    {under ? <View pointerEvents="none" style={[styles.clock, { height: spot.top - space.s8 }]} /> : null}
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}><Both><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} /></Both></View>
  </View>;
}
/** What you just did, shown once more: each movement in turn, one full time through. */
function Again({ moves, style }: { moves: readonly DoneMove[]; style: { height: number } }) {
  const { calm } = useLook(), styles = useStyles(), { s } = useForm(), [n, setN] = useState(0), m = moves[n % moves.length];
  useEffect(() => { if (calm || moves.length < 2) return undefined; const timer = setTimeout(() => setN((x) => (x + 1) % moves.length), clipFor(m.id).durationMs + 300); return () => clearTimeout(timer); }, [calm, m.id, moves.length, n]);
  return <View><View style={style}><Person id={m.id} /></View><Txt role="bodyStrong" style={styles.middle}>{nameOf(m.id)}</Txt><Txt role="meta" tone="soft" digits style={styles.middle}>{sayMove(m, s.profile.units)}</Txt></View>;
}
function For({ c }: { c: Chapter<DoneMove> }) {
  const styles = useStyles(), tone = useTone(c.reason), { c: color } = useLook(), sets = countSets(c.moves), total = totalLifted(c.moves), { s } = useForm(), units = s.profile.units;
  return <View style={[styles.slab, { backgroundColor: c.reason ? tone : color.quiet }]}><Txt role="sectionTitle">{heading(c.reason)}</Txt><Txt digits>{`${plural(sets, 'set')}${total ? `, ${(units === 'kg' ? Math.round(total / 2.205) : total).toLocaleString('en-US')} ${units} lifted` : ''}. ${c.moves.map((m) => nameOf(m.id)).join(', ')}.`}</Txt></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.panel }, top: { paddingHorizontal: gutter, paddingBottom: space.s32, gap: space.s8 }, middle: { textAlign: 'center' as const },
  sheets: { paddingHorizontal: space.s12, gap: space.s8 }, slab: { borderRadius: at.sheetRound, paddingHorizontal: space.s20, paddingVertical: space.s16, gap: space.s4 }, missed: { paddingHorizontal: space.s12, paddingTop: space.s8 },
  body: { paddingHorizontal: gutter, paddingTop: space.s32, gap: space.s40 }, foot: { paddingHorizontal: gutter, paddingTop: space.s12, borderTopWidth: at.line, borderTopColor: c.line, backgroundColor: c.panel },
}));
