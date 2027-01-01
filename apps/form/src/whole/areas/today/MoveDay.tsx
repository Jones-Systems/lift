// Moving a workout. Pick a day and the calendar shows what happens before anything changes; one button makes it so, and Undo puts it back.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { addDays, monday, TODAY } from '../../core/dates';
import { setTime, workoutOn } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Arrive, Button, Icon, Row, Rows, SheetBody, Slide, Stack, Tap, Toggle, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { canGo, canSwap, capital, clock, dayWord, minutesAt, near, nextFree, onDay, openDay, place, sayShifts, shiftsFor, type How, type Shift } from './changes';
import { Weeks } from './Weeks';

const MORNING = 450;
export function MoveDay({ p }: { p: Params }) {
  const { s, back, change } = useForm(), styles = useStyles(), { calm, short } = useLook(), w = s.workouts.find((x) => x.id === p.id);
  const [to, setTo] = useState<string | null>(null), [how, setHow] = useState<How>('swap'), [ease, setEase] = useState(false), [time, setTimeTo] = useState<number | null>(() => minutesAt(w?.time));
  // Opens on the next good day, and lets the workout be seen travelling there.
  const first = w ? p.to ?? nextFree(s, w.date < TODAY ? addDays(TODAY, -1) : w.date, w.id) : TODAY;
  useEffect(() => { const timer = setTimeout(() => setTo((was) => was ?? first), calm ? 0 : motion.move); return () => clearTimeout(timer); }, [first, calm]);
  const plan = useMemo(() => {
    if (!w || !to) return { shifts: [] as Shift[], facts: s, close: null };
    const base = shiftsFor(s, w.id, to, how), close = near(place(s, base), w.id), shifts = ease && close?.ease ? [...base.filter((x) => x.id !== close.ease!.id), { ...close.ease, from: s.workouts.find((x) => x.id === close.ease!.id)!.date }] : base;
    return { shifts, facts: place(s, shifts), close };
  }, [s, w, to, how, ease]);
  if (!w) return null;
  const there = to && to !== w.date ? workoutOn(s, to) : undefined, stays = !to || to === w.date, words = time === null ? undefined : clock(time), timed = words !== w.time, swaps = canSwap(w.date), { close, shifts } = plan;
  const choose = (date: string) => { setTo(date); setHow(swaps ? 'swap' : 'along'); setEase(false); };
  const save = () => { back(); change(shifts.length ? `${sayShifts(shifts)}${timed && words ? ` At ${words}.` : ''}` : words ? `${w.name} is at ${words}.` : `${w.name} has no set time.`, (f) => { const next = place(f, shifts), done = timed ? setTime(next, w.id, words) : next; return openDay(done, to ?? w.date); }); };
  return <SheetBody testID="move-day" footer={<Button testID="move-save" label={!stays ? `Move to ${dayWord(to)}` : timed ? 'Save the time' : 'Pick a day'} disabled={stays && !timed} onPress={save} />}>
    <View style={styles.calendar}><Weeks testID="to" from={monday(TODAY)} rows={short ? 2 : 3} facts={plan.facts} moving={w.id} picked={to ?? w.date} onPick={choose} off={(d) => d !== w.date && !canGo(s, w.id, d)} say={(d) => (d === w.date ? 'It is here now' : '')} /></View>
    <Stack gap="s12">
      {stays ? <Txt tone="soft">{`${w.name} is ${onDay(w.date)}.`}</Txt> : <Arrive key={`${to}-${there?.id ?? ''}`} fast rise={4}><Stack gap="s12">
        {there ? <><Txt role="bodyStrong">{`${capital(dayWord(to))} already has ${there.name}.`}</Txt>
          <Rows label={`What happens to ${there.name}`}>
            {swaps ? <Pick testID="how-swap" on={how === 'swap'} title="They change places" sub={`${there.name} goes to ${dayWord(w.date)}`} onPress={() => { setHow('swap'); setEase(false); }} /> : null}
            <Pick testID="how-along" on={how === 'along'} title={`Move ${there.name} along`} sub={`It goes to ${dayWord(shiftsFor(s, w.id, to, 'along')[1]?.to ?? to)}`} onPress={() => { setHow('along'); setEase(false); }} /></Rows></>
          : <View style={styles.result}><Pic id={w.moves[0]?.id ?? ''} box={size.step} /><View style={styles.grow}><Txt role="bodyStrong">{w.name}</Txt><View style={styles.way}><Txt tone="soft">{capital(dayWord(w.date))}</Txt><Icon name="arrow-right" tone="soft" box={size.iconSmall} /><Txt role="bodyStrong" tone="action">{capital(dayWord(to))}</Txt></View></View></View>}
        {close?.ease ? <Rows><Toggle testID="ease" title="Keep a rest day between" sub={`${close.other.name} is the next day. Move it to ${dayWord(close.ease.to)}.`} on={ease} onChange={setEase} /></Rows> : close && close.other.id !== there?.id ? <Txt tone="soft">{`${close.other.name} is ${close.other.done ? 'done' : 'planned'} the day ${close.other.date < to ? 'before' : 'after'}. Two days in a row is fine now and then.`}</Txt> : null}
      </Stack></Arrive>}
      <Rows><Toggle testID="set-time" title="Set a time" sub={words ?? 'Any time that day'} on={time !== null} onChange={(on) => setTimeTo(on ? minutesAt(w.time) ?? MORNING : null)} /></Rows>
      {time === null ? null : <Slide testID="move-time" label="Time" value={time} min={300} max={1290} step={15} say={clock} onChange={setTimeTo} />}
    </Stack>
  </SheetBody>;
}
const Pick = ({ on, title, sub, onPress, testID }: { on: boolean; title: string; sub: string; onPress: () => void; testID: string }) => <Row testID={testID} role="radio" chosen={on} title={title} sub={sub} onPress={onPress} />;
const useStyles = makeStyles(({ c }) => ({ calendar: { backgroundColor: c.stage, borderRadius: size.radius, paddingHorizontal: space.s8, paddingVertical: space.s12 }, result: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, way: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, grow: { flex: 1, minWidth: 0 } }));
