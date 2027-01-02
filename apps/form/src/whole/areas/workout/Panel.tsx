// The log. It keeps its place whatever is above it: a new movement, the cues, a rest or a hold. Only the button's words change.
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { nameOf, perSide, sayAmount, sayLoad, setDraft } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Live } from '../../core/types';
import { Button, Icon, IconButton, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { shows } from '../account';
import { takesWeight } from './moves';
import { Dial, LastRow, loadParts } from './parts';
import { sizes } from './tokens';

/** Body-weight movements that also work with a weight in the hands. */
const canHold = new Set(['sit-to-stand', 'bodyweight-squat', 'split-squat', 'reverse-lunge', 'step-up', 'calf-raise', 'single-leg-calf-raise', 'glute-bridge', 'hip-hinge', 'single-leg-deadlift']);
/** When the button has just changed its job, a tap meant for the old one is let go. */
const SWITCH = 600;

export function Panel({ live, holding, timed, warming, brief, fold, onLog, onStart, onHold, onStop, film }: { live: Live; /** Seconds left of a hold under way. */ holding: number | null; /** This hold has been timed. */ timed: boolean; /** A warm-up is on. Starting the set ends it. */ warming: boolean; /** The coach's words share the screen, so the top of the log takes less. The numbers and the button stay where they are. */ brief: boolean; /** Where room is short, last time makes way while someone is being talked through the movement or asked something. */ fold: boolean; onLog: () => void; onStart: () => void; onHold: () => void; onStop: () => void; /** Filming this set. */ film: { on: boolean; /** Past the count. */ going: boolean; start: () => void; stop: () => void; cancel: () => void } }) {
  const { s, set, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), small = short || roomy || brief, /** The picture needs the room more than last time and the numbers do while it films. */ tight = short || roomy, { bottom } = useSpot(), m = live.moves[live.at], { draft } = live, units = s.profile.units, secs = draft.secs, n = live.set + 1;
  const loaded = draft.load !== null || takesWeight(m.id), [weight, unit] = draft.load ? loadParts(draft.load, m.id, units) : ['None', 'weight'], resting = live.phase === 'rest', busy = holding !== null;
  const job = film.on ? 'film' : warming ? 'warm' : resting ? 'start' : busy ? 'stop' : secs !== undefined && !timed ? 'hold' : 'log', was = useRef({ job, at: 0 }); if (was.current.job !== job) was.current = { job, at: Date.now() };
  const press = (act: () => void) => () => { if (Date.now() - was.current.at >= SWITCH) act(); }, said = [sayAmount(draft), sayLoad(draft, m.id, units)].filter(Boolean).join(', ');
  const load = (by: number) => set((f) => setDraft(f, { load: Math.max(0, (f.live?.draft.load ?? 0) + by) || null }));
  return <View testID="panel" style={[styles.panel, { paddingBottom: bottom }]}>
    <View style={small ? [styles.titleShort, !short && !roomy && styles.titleBrief] : undefined}><Tap testID="movement-link" label={`${nameOf(m.id)}. See how it’s done`} disabled={busy} onPress={() => go('movement', { id: m.id })} style={styles.name}><Txt role={small ? 'sectionTitle' : 'exerciseTitle'} numberOfLines={2} style={styles.nameWords}>{nameOf(m.id)}</Txt>{busy ? null : <Icon name="chevron-right" tone="soft" box={short ? size.iconSmall : undefined} />}</Tap>
      <View style={styles.where}><Txt role={short ? 'bodyStrong' : 'button'} digits testID="set-now">{`Set ${n} of ${m.sets.length}`}</Txt>{perSide(m.id) && !small ? <Txt tone="soft">, each side</Txt> : null}{small ? null : <Txt role="meta" tone="soft" digits style={styles.count}>{`Movement ${live.at + 1} of ${live.moves.length}`}</Txt>}</View></View>
    {shows(s.prefs, 'set-by-set') && !fold && !(film.on && tight) ? <LastRow id={m.id} now={live.set} brief={brief} /> : null}
    {film.on && tight ? null : <View style={styles.dials}>
      {secs !== undefined ? <Dial testID="secs" label="seconds" value={`${holding ?? secs}`} unit="seconds" off={busy} downOff={secs <= 5} onDown={() => set((f) => setDraft(f, { secs: Math.max(5, secs - 5) }))} onUp={() => set((f) => setDraft(f, { secs: secs + 5 }))} onOpen={() => go('seconds')} />
        : <Dial testID="reps" label="reps" value={`${draft.reps ?? 0}`} unit="reps" downOff={(draft.reps ?? 0) <= 1} onDown={() => set((f) => setDraft(f, { reps: Math.max(1, (f.live?.draft.reps ?? 1) - 1) }))} onUp={() => set((f) => setDraft(f, { reps: (f.live?.draft.reps ?? 0) + 1 }))} onOpen={() => go('reps')} />}
      {loaded ? <Dial testID="load" label="weight" value={weight} unit={unit} off={busy} downOff={!draft.load} onDown={() => load(-5)} onUp={() => load(5)} onOpen={() => go('weight')} />
        : <View style={styles.body}>{canHold.has(m.id) && !busy ? <Tap testID="add-weight" label="Body weight. Add a weight" onPress={() => load(5)} style={styles.add}><Txt role="bodyStrong">Body weight</Txt><View style={styles.addLine}><Icon name="plus" tone="action" box={size.iconSmall} /><Txt role="caption" tone="action">Add weight</Txt></View></Tap> : <Txt role="bodyStrong" tone="soft">Body weight</Txt>}</View>}
    </View>}
    {job === 'film' ? <Button testID="film-stop" kind={film.going ? 'main' : 'quiet'} label={film.going ? `Finish and log set ${n}` : 'Not yet'} onPress={film.going ? film.stop : film.cancel} />
      : job === 'warm' ? <Button testID="skip-warm-up" icon="play" label={`Start set ${n}`} onPress={press(onStart)} />
      : job === 'start' ? <Button testID="skip-rest" icon="play" label={`Start set ${n}`} onPress={press(onStart)} />
      : job === 'stop' ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={press(onStop)} />
      : job === 'hold' ? <View style={styles.two}><Button testID="hold-start" icon="timer" label="Start timer" onPress={press(onHold)} style={styles.grow} /><IconButton icon="check" testID="log" label={`Log set ${n}, ${said}, without the timer`} onPress={press(onLog)} /></View>
      : <View style={styles.two}><Button testID="log" icon="check" label={`Log set ${n}`} spoken={`Log set ${n}, ${said}`} onPress={press(onLog)} style={styles.grow} />
        {roomy ? <IconButton icon="camera" testID="film-set" label={`Film set ${n} to check your form`} onPress={film.start} /> : <Button kind="quiet" icon="camera" testID="film-set" label="Film" spoken={`Film set ${n} to check your form`} onPress={film.start} style={styles.film} />}</View>}
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  panel: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingHorizontal: size.gutter, paddingTop: short ? space.s12 : space.s16, gap: short ? space.s8 : space.s12 }, grow: { flex: 1, minWidth: 0 },
  titleBrief: { alignItems: 'center' as const }, titleShort: { flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'baseline' as const, justifyContent: 'space-between', columnGap: space.s12 }, where: { flexDirection: 'row', alignItems: 'baseline' as const }, count: { marginLeft: 'auto' as const },
  dials: { flexDirection: 'row', gap: short ? space.s12 : space.s20 }, body: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: short ? sizes.dialShort : sizes.dial }, add: { alignItems: 'center', justifyContent: 'center', minHeight: size.target }, addLine: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: short ? 0 : space.s4, alignSelf: 'flex-start' as const, maxWidth: '100%', minHeight: size.target, marginTop: short ? -space.s8 : -space.s4, marginBottom: -space.s4 }, nameWords: { flexShrink: 1 },
  film: { paddingHorizontal: space.s16 }, two: { flexDirection: 'row', gap: space.s12, alignItems: 'center' },
}));
