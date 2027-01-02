// The end. What was done leads, with the person going through it once more, then every set under the reason it was for.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { longDay, TODAY } from '../../whole/core/dates';
import { countSets, heaviest, nameOf, plural, saySet, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Session } from '../../whole/core/types';
import { Arrive, Button, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { clipFor } from '../../movements/figure/clips';
import { Glow } from '../shared/Glow';
import { Both, Part, Pill, Pills, Sets } from './parts';
import { NothingOpen } from './Before';
import { Band } from './Pile';
import { at, gutter } from './tokens';
import { chaptersOf, nextFor, nextWorkout, reasonById, keptBy, reasonsOf, type Chapter } from './why';
import { heading } from './Ready';
import type { DoneMove } from '../../whole/core/types';

const feels = [['easy', 'Easy'], ['right', 'Just right'], ['hard', 'Hard']] as const;
const after = (feel: NonNullable<Session['feel']>) => (feel === 'easy' ? 'Noted. Coach can add a little next time if you ask.' : feel === 'right' ? 'Noted. Next time stays about the same.' : 'Noted. Coach can take a little off next time if you ask.');

export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), spot = useSpot(), { short, roomy } = useLook(), [under, setUnder] = useState(false), done = s.sessions[0]; if (!done) return <NothingOpen testID="finish-none" title="Nothing finished yet" words="When you finish a workout, every set you did shows here." />;
  const only = done.snack ? keptBy(s).only : null, chapters: Chapter<DoneMove>[] = only ? [{ key: only, reason: reasonById(s, only) ?? null, moves: done.moves }] : chaptersOf(s, done.moves), total = totalLifted(done.moves), best = heaviest(done.moves), units = s.profile.units, next = nextWorkout(s), missed = done.snack ? [] : reasonsOf(s).filter((r) => !chapters.some((c) => c.reason?.id === r.id)), name = s.profile.name;
  const weight = (lb: number) => `${(units === 'kg' ? Math.round(lb / 2.205) : lb).toLocaleString('en-US')} ${units}`, sets = countSets(done.moves), lead = chapters[0]?.moves[0]?.id;
  return <View testID="finish" style={styles.page}><ScrollView testID="finish-scroll" scrollEventThrottle={32} onScroll={(e) => { const now = e.nativeEvent.contentOffset.y > space.s8; if (now !== under) setUnder(now); }} contentContainerStyle={styles.grows}>
    <View style={[styles.top, { paddingTop: spot.top + space.s16 }]}><Glow from="sun" to="sun" end="paper" />
      <View style={styles.words}><Txt role="pageTitle" accessibilityRole="header">{done.snack ? `That counts${name ? `, ${name}` : ''}.` : `${longDay(TODAY)} is done${name ? `, ${name}` : ''}.`}</Txt>
        <Txt role={roomy ? 'bodyStrong' : 'button'} digits testID="finish-numbers">{[plural(sets, 'set'), `${done.minutes} min`, total ? `${weight(total)} lifted` : ''].filter(Boolean).join('\n')}</Txt></View>
      {lead && !roomy ? <Again moves={done.moves} box={short ? at.headPersonShort : at.headPerson} /> : null}</View>
    {chapters.map((c, i) => <Arrive key={c.key} rise={space.s24 * (i + 1)}><Done c={c} /></Arrive>)}
    <View style={styles.after}>
      <Part title="How did it feel?"><Pills>{feels.map(([id, label]) => <Pill key={id} role="radio" testID={`feel-${id}`} label={label} on={done.feel === id} onPress={() => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel: id } : x)) }))} />)}</Pills>{done.feel ? <Txt tone="soft">{after(done.feel)}</Txt> : null}</Part>
      {best ? <Txt>{`Your heaviest set was ${nameOf(best.id).toLowerCase()}: ${saySet(best.set, best.id, units)}.`}</Txt> : null}
      {missed.map((r) => { const then = nextFor(s, r); return then ? <Txt key={r.id} tone="soft">{`Nothing for ${r.about} this time. It comes up on ${longDay(then.workout.date)}.`}</Txt> : null; })}
      {next ? <Txt tone="soft">{`Next is ${next.name} on ${longDay(next.date)}.`}</Txt> : null}
    </View></ScrollView>
    {under ? <View pointerEvents="none" style={[styles.clock, { height: spot.top - space.s8 }]} /> : null}
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}><Both><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} /></Both></View>
  </View>;
}
/** What you just did, shown once more: each movement in turn, one full time through. */
function Again({ moves, box }: { moves: readonly DoneMove[]; box: { width: number; height: number } }) {
  const { calm } = useLook(), styles = useStyles(), [n, setN] = useState(0), m = moves[n % moves.length];
  useEffect(() => { if (calm || moves.length < 2) return undefined; const timer = setTimeout(() => setN((x) => (x + 1) % moves.length), clipFor(m.id).durationMs + 300); return () => clearTimeout(timer); }, [calm, m.id, moves.length, n]);
  return <View style={[box, styles.person]}><Person id={m.id} /></View>;
}
/** One reason, with every set that went to it. */
function Done({ c }: { c: Chapter<DoneMove> }) {
  return <Band tone={c.reason ? c.reason.tone : 'sand'} title={`${heading(c.reason)}: ${plural(countSets(c.moves), 'set')}`}>{c.moves.map((m, i) => <View key={`${m.id}-${i}`}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>)}</Band>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grows: { flexGrow: 1 }, clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.page },
  top: { paddingHorizontal: gutter, paddingBottom: at.over, minHeight: roomy ? 0 : short ? at.stageShort.height : at.finish.height }, words: { gap: space.s12, paddingBottom: space.s24 }, person: { position: 'absolute', right: 0, bottom: at.over - space.s12 },
  after: { flexGrow: 1, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, marginTop: -at.over, backgroundColor: c.panel, paddingHorizontal: gutter, paddingTop: space.s32, paddingBottom: space.s24, gap: space.s16 }, foot: { paddingHorizontal: gutter, paddingTop: space.s12, borderTopWidth: at.line, borderTopColor: c.line, backgroundColor: c.panel },
}));
