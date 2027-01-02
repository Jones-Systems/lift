// Other people's day, as they chose to show it: training now, a finished workout, a day of rest. Words and logs on paper, never cards.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, TODAY, weekday, weekOf } from '../../whole/core/dates';
import { countSets, nameOf, plural, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing } from '../../whole/place';
import { Face } from './Faces';
import { Lane } from './Lane';
import { Cheer, Did, Indent, Link, Switch } from './parts';
import { logDay, farOf, nth, setsOf, useCrew, useSlowly, type Given, type Pal, type Shared } from './people';
import { Replies } from './Replies';
import { box, face, round, text, wash } from './tokens';

function Head({ pal, me, sub, right }: { pal?: Pal; me?: boolean; sub: string; right?: React.ReactNode }) {
  const styles = useStyles(), { go } = useForm(), { pals } = useCrew(), name = pal?.name ?? 'You';
  const who = <><Face pal={pal} me={me} all={pals} done={pal?.today === 'done'} /><View style={styles.grow}><Txt role="bodyStrong">{name}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View></>;
  return <View style={styles.head}>{pal ? <Tap testID={`open-${pal.id}`} label={`${name}, ${sub}`} onPress={() => go('friend', { id: pal.id })} style={styles.who}>{who}</Tap> : <View style={styles.who}>{who}</View>}{right}</View>;
}
/** Training now: where they are, in words and on their lane. Their weights stay theirs. */
export function Doing({ pal, head = true }: { pal: Pal; head?: boolean }) {
  const { s } = useForm(), styles = useStyles(), { pals, kept, keep, cheer } = useCrew(), { roomy } = useLook(), w = todays(s), asks = head && !s.profile.onHold && !!w && !w.done, now = useSlowly(useShowing()), far = farOf(pal, now);
  return <View testID={`doing-${pal.id}`} style={styles.now}>
    {head ? <Head pal={pal} sub={`Training since ${pal.going!.since}`} right={<Cheer testID={`cheer-${pal.id}`} name={pal.name} sent={kept.cheers.includes(pal.id)} onPress={() => cheer(pal)} />} /> : null}
    <View style={styles.nowRow}>{roomy ? null : <Pic id={far.move.id} box={box.now} plain />}<View style={styles.grow}><Txt role="caption" tone="soft">{`On the ${nth(far.at)} movement`}</Txt><Txt role="sectionTitle">{nameOf(far.move.id)}</Txt><Txt role="meta" tone="soft">{`Set ${far.set} of ${far.move.sets}`}</Txt></View></View>
    <Lane groups={setsOf(pal)} done={far.done} label={`${pal.name}, ${far.done} of ${far.all} sets`} rider={<Face pal={pal} all={pals} of={face.lane} />} />
    {asks ? <View style={styles.ask}><Switch testID="show-me" title={`Let ${pal.name} follow yours`} sub="If you like. Your sets as you finish them, never your weights." on={kept.show} onChange={(show) => keep({ show })} /></View> : null}
  </View>;
}
/** A workout someone shared: their words, then the log. Long ones fold after two movements. */
export function Log({ x, from, fold = 2, replies = true }: { x: Shared; from: string; fold?: number; replies?: boolean }) {
  const [open, setOpen] = useState(false), hidden = x.moves.length - fold, styles = useStyles();
  return <View style={styles.log}>
    {x.words ? <Txt style={text.said}>{x.words}</Txt> : null}
    {(open ? x.moves : x.moves.slice(0, fold)).map((m, i) => <Did key={`${m.id}-${i}`} m={m} weights={x.weights} />)}
    {hidden > 0 ? <Link testID={`unfold-${x.id}`} icon={open ? 'chevron-up' : 'chevron-down'} label={open ? 'Show less' : `${hidden} more ${hidden === 1 ? 'movement' : 'movements'}`} onPress={() => setOpen(!open)} /> : null}
    {replies ? <Replies to={x.id} from={from} given={x.replies} /> : null}
  </View>;
}
export const aboutLog = (x: Shared) => [x.name, `${x.minutes} min`, plural(countSets(x.moves), 'set')].join(', ');
export function Entry({ pal }: { pal: Pal }) {
  const { kept, cheer } = useCrew(), today = pal.shared.find((x) => x.date === TODAY), sent = kept.cheers.includes(pal.id), heart = <Cheer testID={`cheer-${pal.id}`} name={pal.name} sent={sent} onPress={() => cheer(pal)} />, styles = useStyles();
  if (pal.today === 'doing') return <Doing pal={pal} />;
  if (today) return <View testID={`entry-${pal.id}`} style={styles.entry}><Head pal={pal} sub={`${today.at ? `${today.at}. ` : ''}${aboutLog(today)}`} right={heart} /><Indent><Log x={today} from={pal.name} /></Indent></View>;
  const next = pal.days?.find((d) => d > weekday(TODAY)), day = next === undefined ? undefined : longDay(weekOf(TODAY)[next]);
  return <View testID={`entry-${pal.id}`} style={styles.entry}><Head pal={pal} sub={pal.words ?? (day ? `Trains ${day}` : 'Keeps training private')} right={pal.today ? heart : undefined} /></View>;
}
/** A workout this person gave to the group. It sits among the others, and can be taken back. */
export function Mine({ g }: { g: Given }) {
  const { s } = useForm(), { named, pals, keep, kept } = useCrew(), styles = useStyles(), x = s.sessions.find((y) => y.id === g.session); if (!x) return null;
  const all = pals.length > 1 && pals.every((p) => g.to.includes(p.id)), names = g.to.map((id) => named(id)?.name).filter((n): n is string => !!n);
  return <View testID={`given-${g.id}`} style={styles.entry}><Head me sub={`${x.date === TODAY ? 'You shared this' : `You shared ${logDay(x.date)}`} with ${all ? 'everyone here' : names.join(', ')}`} />
    <Indent><Log from="yourself" x={{ id: g.id, date: x.date, name: x.name, minutes: x.minutes, moves: x.moves, weights: g.weights, words: g.words || undefined }} />
      <Link icon="eye-off" tone="soft" testID={`unshare-${g.id}`} label="Stop sharing it" onPress={() => keep({ given: kept.given.filter((y) => y.id !== g.id) }, 'Only you can see it again.')} /></Indent></View>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, entry: { gap: space.s12 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, who: { flex: 1, minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, log: { gap: space.s16 },
  now: { backgroundColor: wash.sun, borderRadius: round.sheet, padding: space.s16, gap: space.s8, marginHorizontal: -space.s8 }, ask: { borderTopWidth: box.hair, borderTopColor: wash.glow, marginTop: space.s4 }, nowRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
}));
