// What can change while a workout is open: this movement, a set already logged, one number, or the whole thing on a pause.
import { useState } from 'react';
import { View } from 'react-native';
import { shortDate, longDay } from '../../whole/core/dates';
import { correctSet, fewerNow, lastTime, lighterNow, nameOf, pause, plural, sayLoad, saySet, setDraft, setsDone, skipMove, stopWorkout, swapNow } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Live, Params, SetGoal } from '../../whole/core/types';
import { Button, Empty, Field, Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { stepAmount, stepLoad } from '../tally/edits';
import { Choose } from './Choose';
import { Dial, Line, Log, Part } from './parts';
import { sizes } from './tokens';

const None = () => <SheetBody><Empty title="No workout is open">Start one from Today.</Empty></SheetBody>;
export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), { finish } = useWorkout(), [swap, setSwap] = useState(p.part === 'swap'), live = s.live, m = live?.moves[live.at]; if (!live) return <None />;
  if (!m || p.part === 'sets') return <SheetBody testID="change-sheet" footer={<Button label="Done" testID="sets-done" onPress={back} />}><Logged live={live} /></SheetBody>;
  const name = nameOf(m.id), act = (words: string, make: Parameters<typeof change>[1]) => { back(); change(words, make); };
  if (swap) return <Choose line={`In place of ${name.toLowerCase()}`} from={m.id} taken={live.moves.map((x) => x.id)} say={(x) => `Use ${x.toLowerCase()}`} onUse={(id) => act(`${nameOf(id)} instead of ${name.toLowerCase()}.`, (f) => swapNow(f, id))} />;
  return <SheetBody testID="change-sheet"><View><Txt tone="soft">{`${name}, ${plural(m.sets.length - live.set, 'set')} left`}</Txt>
    {live.draft.load ? <Line testID="lighter" icon="minus" title="Make it lighter" sub={`5 lb less than ${sayLoad(live.draft, m.id, s.profile.units)}, for the sets you have left`} onPress={() => act(`${name} is 5 lb lighter now.`, (f) => lighterNow(f))} first /> : null}
    <Line testID="swap" icon="repeat" title="Swap it" sub="For one that works the same part" onPress={() => setSwap(true)} first={!live.draft.load} />
    <Line testID="fewer" icon="circle-minus" title="One set fewer" onPress={() => act('One set fewer.', fewerNow)} />
    <Line testID="skip" icon="skip-forward" title="Skip this movement" onPress={() => act(`${name} skipped.`, skipMove)} />
    <Line testID="hurts" icon="shield-check" tone="stop" title="Something hurts" sub="Stop first. Then we’ll work around it." onPress={() => go('sore', { from: 'workout', id: m.id })} />
    <Line testID="finish-early" icon="flag" title="Finish here" sub={setsDone(live) ? `Keeps the ${plural(setsDone(live), 'set')} you did` : undefined} onPress={finish} /></View>
    {setsDone(live) ? <Part title="Logged so far"><Logged live={live} /></Part> : null}</SheetBody>;
}
/** Two dials for one set. */
export function SetDials({ id, set, units, onChange, testID = 'fix', stacked }: { /** One under the other, where there is half the width. */ stacked?: boolean; id: string; set: SetGoal; units: 'lb' | 'kg'; onChange: (next: SetGoal) => void; testID?: string }) {
  const styles = useStyles(), secs = set.secs !== undefined, [amount, ...unit] = sayLoad(set, id, units).split(' ');
  return <View style={[styles.dials, stacked && styles.stacked]}><Dial small testID={`${testID}-reps`} label={secs ? 'seconds' : 'reps'} unit={secs ? 'seconds' : 'reps'} value={`${set.secs ?? set.reps ?? 0}`} less={() => onChange(stepAmount(set, -1))} more={() => onChange(stepAmount(set, 1))} style={stacked ? undefined : styles.grow} />{set.load ? <Dial small testID={`${testID}-load`} label="weight" unit={unit.join(' ')} value={amount} less={() => onChange(stepLoad(set, -1))} more={() => onChange(stepLoad(set, 1))} lessOff={set.load <= 5} style={stacked ? undefined : styles.grow} /> : null}</View>;
}
function Logged({ live }: { live: Live }) {
  const { s, set } = useForm(), styles = useStyles(), [open, setOpen] = useState<string | null>(null), { units } = s.profile, moves = live.moves.filter((m) => live.done[m.key]?.length); if (!moves.length) return <Txt tone="soft">Nothing logged yet.</Txt>;
  return <View style={styles.log}>{moves.map((m) => <View key={m.key}><Txt role="bodyStrong">{nameOf(m.id)}</Txt>{live.done[m.key].map((x, i) => { const key = `${m.key}-${i}`, on = open === key; return <View key={key}>
    <Tap testID={`logged-${i}`} label={`Set ${i + 1}, ${saySet(x, m.id, units)}. Correct it`} open={on} onPress={() => setOpen(on ? null : key)} style={styles.set}><Txt role="meta" tone="soft" style={sizes.setName}>{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits style={styles.grow}>{saySet(x, m.id, units)}</Txt><Icon name={on ? 'chevron-up' : 'pencil'} tone="soft" box={size.iconSmall} /></Tap>
    {on ? <SetDials id={m.id} set={x} units={units} onChange={(next) => set((f) => correctSet(f, m.key, i, next))} /> : null}</View>; })}</View>)}</View>;
}
export function Pause() {
  const { s, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), live = s.live; if (!live) return <None />;
  const done = setsDone(live), m = live.moves[live.at];
  return <SheetBody testID="pause-sheet" footer={<Button icon="play" testID="resume" label="Keep going" onPress={back} />}><View><Txt tone="soft">{m ? `${nameOf(m.id)}, set ${live.set + 1}. The clock has stopped.` : 'Every set is done. The clock has stopped.'}</Txt>
    <Line first testID="not-right" icon="settings-2" title="This workout isn’t right today" sub="Lighter, shorter or something else" onPress={() => go('change')} />
    <Line testID="unwell" icon="heart" title="I’m not feeling well" onPress={() => go('unwell', { from: 'workout' })} />
    <Line testID="ask-coach" icon="message-circle" title="Ask Coach" onPress={() => coach(true)} />
    <Line testID="leave" icon="arrow-left" title="Look around the app" sub="Keep going stays in the bar" onPress={() => home('today')} />
    {done ? <Line testID="end-save" icon="flag" title="Finish here" sub={`Keeps the ${plural(done, 'set')} you did`} onPress={finish} /> : null}
    <Line testID="end-drop" icon="x" tone="stop" title={done ? 'Leave and save nothing' : 'Leave the workout'} onPress={() => { home('today'); change(done ? 'Workout closed. Nothing was saved.' : 'Workout closed.', (f) => stopWorkout(pause(f, Date.now()))); }} /></View></SheetBody>;
}
/** One number: step it or type it. */
function Amount({ what }: { what: 'load' | 'reps' | 'secs' }) {
  const { s, set, back } = useForm(), live = s.live, m = live?.moves[live.at], [typed, setTyped] = useState(''); if (!live || !m) return <None />;
  const { units } = s.profile, d = live.draft, kg = what === 'load' && units === 'kg', step = what === 'reps' ? 1 : 5, now = (what === 'load' ? d.load : d[what]) ?? 0, put = (n: number) => set((f) => setDraft(f, { [what]: Math.max(what === 'reps' ? 1 : 5, Math.min(what === 'load' ? 500 : 600, n)) })), unit = what === 'load' ? sayLoad({ load: now || 5 }, m.id, units).split(' ').slice(1).join(' ') : what === 'reps' ? 'reps' : 'seconds', last = lastTime(s, m.id);
  return <SheetBody testID="amount" footer={<Button testID="amount-done" label="Done" onPress={back} />}>
    <Dial testID="amount-by" label={unit} unit={unit} value={now ? `${kg ? Math.round(now / 2.205) : now}` : 'Pick'} lessOff={now <= step} less={() => { setTyped(''); put(now - step); }} more={() => { setTyped(''); put(now + step); }} />
    <Field label="Or type it" testID="amount-type" keyboardType="number-pad" value={typed} placeholder={what === 'load' ? '30' : what === 'reps' ? '12' : '45'} onChangeText={(words) => { const n = Number(words.replace(/[^0-9.]/g, '')); setTyped(words); if (n) put(kg ? Math.round(n * 2.205) : n); }} />
    {last ? <Part title={`${longDay(last.date)}, ${shortDate(last.date)}`}><Log id={m.id} sets={last.sets} units={units} now={live.set} /></Part> : <Txt tone="soft">{what === 'load' ? 'Your first time. Pick one you could lift two or three more times at the end.' : 'Your first time doing this one.'}</Txt>}
  </SheetBody>;
}
export const Weight = () => <Amount what="load" />; export const Reps = () => <Amount what="reps" />; export const Seconds = () => <Amount what="secs" />;
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, log: { gap: space.s16 }, set: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, stacked: { flexDirection: 'column', gap: space.s8 }, dials: { flexDirection: 'row', gap: space.s24, paddingVertical: space.s8 } }));
