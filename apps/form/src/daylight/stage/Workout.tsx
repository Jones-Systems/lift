// Doing the workout. The stage shows how, then the cues take the panel and the person goes small. The set, the numbers and the
// main button are pinned to the bottom of the screen and never move. A rest warms the light and shows what comes next.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { cuesFor, lastTime, nameOf, perSide, sayAmount, sayLoad, sayMove, saySet } from '../../whole/core/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { Board, Part } from './Board';
import { CueList } from './Movement';
import { Dial, SetTable } from './parts';
import type { Level } from './scene';

const TWO: readonly Level[] = ['low', 'full'];
/** The person starts moving again for the last seconds of a rest. */
const READY = 10_000;

export function Workout(_: { p: Params }) {
  const t = useTraining(), { home } = useForm(), { showing } = useSpot(), { live, paused, held, resume } = t;
  // Coming back to a paused workout carries on with it.
  useEffect(() => { if (showing && paused && !held) resume(); }, [held, paused, resume, showing]);
  if (!live) return <Board testID="workout" title="No workout is open" line="Start one from Now or your week." foot={<Button label="Go to Now" onPress={() => home('today')} />} scene={{ id: 'calf-raise', pose: 'stands', title: 'Ready when you are' }} />;
  if (!t.move) return <Board testID="workout" trail levels={['low']} title="That’s every set" line={live.name} scene={{ id: live.moves[live.moves.length - 1].id, title: 'All done', warm: 1, pose: 'settles' }} foot={<Button testID="finish" label="Finish" onPress={t.finish} />} />;
  return <Doing key={t.move.key} t={t} />;
}

function Doing({ t }: { t: Training }) {
  const { go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), live = t.live!, m = t.move!, name = nameOf(m.id), { resting } = t;
  const [look, setLook] = useState<number | null>(null), [up, setUp] = useState(false), [room, setRoom] = useState(0), units = useForm().s.profile.units, away = look !== null && look !== live.at ? look : null, turns = useTurns(m.id, m.key, t.held || t.paused || resting || away !== null);
  useEffect(() => { setLook(null); setUp(false); }, [live.at, live.set, live.phase]);
  const seen = away === null ? m : live.moves[away], own = resting || away !== null, level: Level = own ? (up ? 'full' : 'low') : turns.person ? 'low' : 'full', full = level === 'full', fresh = live.set === 0;
  const walk = (by: 1 | -1) => { const to = (away ?? live.at) + by; if (live.moves[to]) setLook(to); };
  const past = away !== null ? live.done[seen.key] ?? [] : [], justKey = fresh ? live.moves[live.at - 1]?.key : m.key, just = justKey ? live.done[justKey]?.at(-1) : undefined, justId = fresh ? live.moves[live.at - 1]?.id : m.id;
  const scene = away !== null ? { id: seen.id, title: nameOf(seen.id), line: `Movement ${away + 1} of ${live.moves.length}`, pose: 'plays' as const }
    : resting ? { id: m.id, title: t.rest.words, number: true, line: fresh ? `Rest. Next is ${name}.` : `Rest. Next is set ${live.set + 1} of ${m.sets.length}.`, pose: t.rest.left > READY ? 'settles' as const : 'plays' as const, warm: Math.round((1 - t.rest.share) * 20) / 20 }
    : { id: m.id, title: name, line: `Movement ${live.at + 1} of ${live.moves.length}${perSide(m.id) ? ', each side' : ''}` };
  const count = `Set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}`;
  return <Board testID="workout" trail levels={TWO} level={level} onLevel={(next) => { if (own) setUp(next === 'full'); else if (next === 'low') turns.showPerson(); else turns.showCues(); }} scene={scene}
    acts={{ trail: { at: away, go: (i) => setLook(i === live.at ? null : i) }, walk: own ? walk : undefined, tap: own ? () => setUp(true) : turns.showCues, tapLabel: `Show the cues for ${nameOf(seen.id)}` }}
    title={full ? nameOf(seen.id) : undefined} line={full ? (away !== null ? scene.line : resting ? 'Next, after your rest' : count) : undefined}
    under={full || (short && roomy) ? undefined : away !== null ? <View style={styles.peek}><Txt role="bodyStrong" style={styles.grow}>{past.length ? `${past.length} of ${seen.sets.length} sets done` : 'Coming up'}</Txt>{past.length ? <Button small kind="plain" icon="pencil" testID="fix-set" label="Change a set" onPress={() => go('change', { part: 'sets' })} style={styles.tight} /> : null}</View>
      : resting ? <View style={styles.peek}>{just && justId ? <Tap testID="fix-set" label={`Logged ${saySet(just, justId)}. Change it`} onPress={() => go('change', { part: 'sets' })} style={[styles.grow, styles.logged]}>{roomy ? null : <Icon name="check" tone="action" box={size.iconSmall} />}<Txt role="bodyStrong" digits style={styles.shrink} numberOfLines={2}>{saySet(just, justId)}</Txt><Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap> : <View style={styles.grow} />}<Button small kind="quiet" testID="more-rest" label={roomy ? '+30 sec' : '30 sec more'} spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></View>
      : <FirstCue id={m.id} onPress={turns.showCues} />}
    foot={<View onLayout={(e) => { const n = e.nativeEvent.layout.height; if (away === null && n) setRoom(n); }} style={away === null ? null : [styles.away, { minHeight: room }]}>{away === null ? <Controls t={t} count={count} /> : <><Txt tone="soft">{past.length ? past.map((x, i) => `Set ${i + 1}: ${saySet(x, seen.id, units)}`).join('\n') : sayMove(seen, units)}</Txt><Button testID="back-to-set" label={`Back to ${name}`} onPress={() => setLook(null)} /></>}</View>}>
    <Part><CueList id={seen.id} /><Button small kind="plain" icon="pencil" testID="edit-cues" label="Edit cues" onPress={() => go('cues', { id: seen.id })} style={styles.edit} /></Part>
    <Before id={seen.id} sets={seen.sets} now={away === null ? live.set : undefined} />
  </Board>;
}
/** One line to remember while the person still fills the stage. The rest is a tap away. */
function FirstCue({ id, onPress }: { id: string; onPress: () => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), text = cuesFor(s, id).find((x) => !x.hidden)?.text; if (!text) return null;
  return <Tap testID="peek" label={`Cues. ${text}`} hint="Shows every cue" onPress={onPress} style={styles.peek}><Txt role="bodyStrong" style={styles.grow} numberOfLines={roomy ? 3 : 2}>{text}</Txt>{roomy ? <Icon name="chevron-up" tone="action" /> : <Txt role="bodyStrong" tone="action">All cues</Txt>}</Tap>;
}
function Before({ id, sets, now }: { id: string; sets: Parameters<typeof SetTable>[0]['sets']; now?: number }) {
  const { s } = useForm(), last = lastTime(s, id);
  return <Part title="Your sets"><SetTable id={id} sets={sets} title="Today" now={now} then={last ? { title: `Last time, ${shortDate(last.date)}`, sets: last.sets } : null} />{last ? null : <Txt tone="soft">Your first time doing this one.</Txt>}</Part>;
}
/** The part that never moves: which set, the numbers, the button. */
function Controls({ t, count }: { t: Training; count: string }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), live = t.live!, m = t.move!, units = s.profile.units, last = lastTime(s, m.id), was = last?.sets[Math.min(live.set, last.sets.length - 1)], [amount, ...unit] = sayLoad(t.draft, m.id, units).split(' '), [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`;
  useEffect(() => { setTimed(false); }, [key]);
  return <View testID="controls" style={styles.controls}>
    <View style={styles.where}><Txt role="bodyStrong" numberOfLines={1}>{count}</Txt>{roomy ? null : <Txt role="meta" tone="soft" digits numberOfLines={1} style={styles.was}>{was ? `${shortDate(last!.date)}: ${saySet(was, m.id, units)}` : t.loaded && !t.draft.load ? 'Start light, with reps to spare' : 'First time'}</Txt>}</View>
    <View style={[styles.dials, roomy && styles.tall]}>
      {t.timed ? <Dial testID="secs" label="seconds" unit="seconds" value={`${hold.on ? hold.left : t.draft.secs}`} less={t.lessTime} more={t.moreTime} lessOff={hold.on || (t.draft.secs ?? 0) <= 5} /> : <Dial testID="reps" label="reps" unit="reps" value={`${t.draft.reps ?? 0}`} less={t.lessReps} more={t.moreReps} lessOff={(t.draft.reps ?? 0) <= 1} />}
      {t.loaded ? <Dial testID="load" label="weight" unit={t.draft.load ? unit.join(' ') : 'weight'} value={t.draft.load ? amount : 'Pick'} less={t.lessLoad} more={t.moreLoad} lessOff={!t.draft.load || t.draft.load <= 5} /> : null}
    </View>
    {t.resting ? <Button testID="skip-rest" label={`Start set ${live.set + 1}`} onPress={t.rest.skip} />
      : t.timed && hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={hold.stop} />
      : t.timed && !timed ? <Buttons><Button fill testID="hold-start" icon="timer" label="Start timer" onPress={() => { setTimed(true); hold.start(); }} /><Button fill kind="quiet" testID="log" label="Log it" onPress={() => t.log()} /></Buttons>
      : <Button testID="log" icon="check" label={`Log set ${live.set + 1}`} spoken={`Log set ${live.set + 1}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} onPress={() => t.log()} />}
  </View>;
}
const useStyles = makeStyles(({ short, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, peek: { flexDirection: 'row', alignItems: 'center', gap: space.s12, marginHorizontal: size.gutter, minHeight: size.target }, logged: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, tight: { paddingHorizontal: 0 }, edit: { paddingHorizontal: 0, alignSelf: 'flex-start' },
  away: { justifyContent: 'space-between', gap: space.s8 }, controls: { gap: short ? space.s8 : space.s12 }, where: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' as const, gap: space.s12 }, was: { flexShrink: 1 }, dials: { flexDirection: 'row', gap: narrow ? space.s12 : space.s24 }, tall: { flexDirection: 'column', gap: 0 },
}));
