// Parts of the app around the feature: the workout screen with controls that never move, the tabs a version does not
// change, and one way to say what a place has.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import {
  date, dayDate, dayLong, dose, doseLoad, fit, FLOOR, gain, GYM, KIND_WORD, LEFT, load, MOVES, pairsText, placeOn, plannedText, RACK, THING_IDS, THINGS, tally, TODAY, weekTruth, workoutsIn,
  type Fit, type Kit, type Place, type Stay, type Thing,
} from './data';
import { Back, Btn, Choice, Field, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useTell, Wrap, type TabId } from './look';

/* ---------------- the workout ---------------- */

/** The weight only moves along the pairs that are really here. */
export function Run({ name, fits, kit, where, away, onClose, onScreen, extra, start = 0, closeLabel = 'Today' }: {
  name: string; fits: readonly Fit[]; kit: Kit; where: string; away?: boolean; onClose: () => void; onScreen: () => void; extra?: (at: number) => ReactNode; start?: number; closeLabel?: string;
}) {
  const look = useLook(), large = useLarge(), todo = fits.filter((one) => one.move);
  const [sets, setSets] = useState<readonly { at: number; reps: number; lb?: number }[]>([]), [edit, setEdit] = useState<{ reps?: number; lb?: number }>({}), [at, setAt] = useState(start);
  const here = todo[Math.min(at, todo.length - 1)], move = here.move!, done = sets.filter((set) => set.at === at).length, finished = at >= todo.length;
  useScreen(finished ? 'done' : `run-${at}`, onScreen);
  const planned = here.lb, lb = edit.lb ?? planned, reps = edit.reps ?? here.reps;
  const ladder = move.load === 'pair' || move.load === 'one' ? kit.pairs : [], spot = lb === undefined ? -1 : ladder.indexOf(lb), by = move.load === 'stack' ? 10 : 5;
  const turn = (way: 1 | -1) => { if (ladder.length) setEdit({ ...edit, lb: ladder[Math.max(0, Math.min(ladder.length - 1, spot + way))] }); else if (lb !== undefined) setEdit({ ...edit, lb: Math.max(by, lb + way * by) }); };
  const log = () => { setSets([...sets, { at, reps, lb }]); if (done + 1 >= here.sets) { setAt(at + 1); setEdit({}); } };
  const back = () => { const last = sets[sets.length - 1]; if (!last) return; setSets(sets.slice(0, -1)); setAt(last.at); setEdit({ reps: last.reps, lb: last.lb }); };
  if (finished) {
    return (
      <Page id="run-done" top={<Back label={closeLabel} onPress={onClose} />} dock={<Btn label="Done" onPress={onClose} testID="run-close" />}>
        <Gap h={28} /><T v="display" header>{name} is logged</T><Gap h={12} />
        <T v="lead">{`${sets.length} sets, ${where}.`}</T><Gap />
        <T c={look.soft}>{away ? 'These sets are kept in your history and marked as away. They don’t move the weights you left at home, up or down.' : 'Your weights for next time are saved.'}</T>
        <Gap /><Undo text="Last set logged" onUndo={back} />
      </Page>
    );
  }
  const steady = load(lb, move) || (move.id.startsWith('band') ? 'Your band' : 'Body weight');
  return (
    <Page id={`run-${at}`} top={<Back label="Stop" onPress={onClose} right={<T v="small" c={look.soft}>{`${at + 1} of ${todo.length}, ${where}`}</T>} />}
      dock={(
        <View style={css.controls}>
          <View style={css.logged}>{sets.length ? <Undo text={done ? `Set ${done} logged` : `${todo[at - 1]?.move?.name ?? 'Set'} done`} onUndo={back} /> : <T v="small" c={look.soft}>Nothing logged yet</T>}</View>
          <Stepper label="Repeats" value={reps} text={`${reps}${move.unit === 'seconds' ? ' sec' : move.unit === 'steps' ? ' steps' : ' reps'}`} min={reps <= 1} onMinus={() => setEdit({ ...edit, reps: reps - (reps > 20 ? 5 : 1) })} onPlus={() => setEdit({ ...edit, reps: reps + (reps >= 20 ? 5 : 1) })} />
          <Stepper label="Weight" value={lb ?? 0} text={steady} min={lb === undefined || (ladder.length > 0 && spot <= 0)} max={lb === undefined || (ladder.length > 0 && spot >= ladder.length - 1)} onMinus={() => turn(-1)} onPlus={() => turn(1)} />
          <Btn label={`Log set ${done + 1} of ${here.sets}`} onPress={log} testID="run-log" />
        </View>
      )}>
      <Reveal key={at}>
        <Gap h={large ? 8 : 20} /><T v="display" header>{move.name}</T><Gap h={6} />
        <T c={look.soft}>{here.move!.id === here.slot.move ? `Planned: ${doseLoad(here)}` : `Instead of ${MOVES[here.slot.move].name.toLowerCase()}`}</T>
        <Gap h={22} />
        {move.cues.map((cue) => <T key={cue} v="title" style={css.cue}>{cue}</T>)}
        {here.kind === 'lighter' ? <><Gap h={10} /><T c={look.soft}>{here.note}</T></> : null}
      </Reveal>
      {extra ? <><Gap h={12} />{extra(at)}</> : null}
    </Page>
  );
}

/* ---------------- one movement and what happened to it ---------------- */

/** A movement as a line of text that opens in place. What changed is said in words, not only by color. */
export function MoveLine({ one, open, onOpen, children, quiet }: { one: Fit; open?: boolean; onOpen?: () => void; children?: ReactNode; quiet?: boolean }) {
  const look = useLook(), large = useLarge(), planned = MOVES[one.slot.move], changed = one.kind !== 'same', name = one.move?.name ?? planned.name;
  const swapped = one.move && one.move.id !== planned.id;
  const under = one.kind === 'wait' ? 'Waits until you’re home' : swapped ? `Instead of ${planned.name.toLowerCase()}${one.kind === 'lighter' ? ', lighter' : ''}` : changed ? `Lighter, planned ${plannedText(one.slot)}` : null;
  const body = (
    <View style={css.move}>
      <View style={[css.head, large && css.stack]}>
        <T v="strong" c={one.kind === 'wait' ? look.soft : look.ink} style={large ? undefined : css.fill}>{name}</T>
        {one.kind === 'wait' ? null : <T v="small" c={look.soft} style={large ? undefined : css.dose}>{doseLoad(one)}</T>}
        {onOpen && !large ? <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={look.soft} /> : null}
      </View>
      {under && !quiet ? <T v="small" c={one.kind === 'other' ? look.accent : look.wait}>{under}</T> : null}
    </View>
  );
  if (!onOpen) return body;
  return (
    <View>
      <Tap label={`${name}, ${KIND_WORD[one.kind].toLowerCase()}, ${doseLoad(one)}`} on={open} onPress={onOpen}>{body}</Tap>
      {open ? <Reveal><View style={[css.opened, { borderLeftColor: look.tintDeep }]}><T v="small" c={look.soft}>{one.note}</T>{children}</View></Reveal> : null}
    </View>
  );
}
export function MoveList({ fits, more }: { fits: readonly Fit[]; more?: (one: Fit) => ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  return <View>{fits.map((one) => <MoveLine key={one.slot.id} one={one} open={open === one.slot.id} onOpen={() => setOpen(open === one.slot.id ? null : one.slot.id)}>{more?.(one)}</MoveLine>)}</View>;
}

/* ---------------- what a place has ---------------- */

/** Things as words. Dumbbells open their weights right there: the heaviest, and the steps between. */
export function KitEditor({ kit, onChange, deep }: { kit: Kit; onChange: (kit: Kit, text: string) => void; deep?: boolean }) {
  const look = useLook(), on = kit.has.dumbbells === true, top = kit.pairs[kit.pairs.length - 1] ?? 20, some = kit.pairs.length > 0 && kit.pairs.length <= 3;
  const flip = (thing: Thing) => {
    const next = kit.has[thing] !== true;
    onChange({ has: { ...kit.has, [thing]: next }, pairs: thing === 'dumbbells' ? (next ? RACK.filter((lb) => lb <= 20) : []) : kit.pairs }, `${THINGS[thing].name} ${next ? 'added' : 'taken off'}`);
  };
  return (
    <View>
      <Wrap>{THING_IDS.map((thing) => <Choice key={thing} role="checkbox" deep={deep} label={THINGS[thing].name} on={kit.has[thing] === true} onPress={() => flip(thing)} />)}</Wrap>
      {on ? (
        <Reveal><Gap h={14} />
          <T v="strong">{some ? 'Which pairs?' : 'Heaviest pair'}</T><Gap h={8} />
          {some ? <PairPicker kit={kit} onChange={onChange} deep={deep} /> : (
            <Stepper label="Heaviest pair" value={top} text={`${top} lb each`} min={top <= 5} max={top >= 50} onMinus={() => onChange({ ...kit, pairs: RACK.filter((lb) => lb <= top - 5) }, `Heaviest is ${top - 5} lb`)} onPlus={() => onChange({ ...kit, pairs: RACK.filter((lb) => lb <= top + 5) }, `Heaviest is ${top + 5} lb`)} />
          )}
          <Btn kind="plain" wide={false} label={some ? 'It’s a whole rack' : 'Only a few pairs'} onPress={() => onChange({ ...kit, pairs: some ? RACK.filter((lb) => lb <= Math.max(20, top)) : [Math.max(5, top - 10), top].filter((lb, i, all) => all.indexOf(lb) === i) }, some ? 'Every 5 lb up to the heaviest' : 'Only a few pairs')} />
          <T v="small" c={look.soft}>{some ? 'Big steps between pairs mean more repeats before more weight.' : 'Steps of 5 lb are assumed until you say otherwise.'}</T>
        </Reveal>
      ) : null}
    </View>
  );
}
export function PairPicker({ kit, onChange, deep }: { kit: Kit; onChange: (kit: Kit, text: string) => void; deep?: boolean }) {
  return (
    <Wrap>{RACK.map((lb) => {
      const on = kit.pairs.includes(lb), only = on && kit.pairs.length === 1;
      return <Choice key={lb} role="checkbox" deep={deep} label={String(lb)} say={`${lb} pound pair`} on={on} onPress={() => { if (!only) onChange({ ...kit, pairs: on ? kit.pairs.filter((x) => x !== lb) : [...kit.pairs, lb].sort((a, b) => a - b) }, `${lb} lb pair ${on ? 'taken off' : 'added'}`); }} />;
    })}</Wrap>
  );
}

/* ---------------- the tabs a version leaves as they are ---------------- */

export type Work = { name: string; minutes: number; fits: readonly Fit[]; kit: Kit; at: string; away?: boolean };
export function OtherTab({ tab, go, stay = null, places, day = TODAY, link, onLink, say, work }: { tab: TabId; /** Today's workout as this version has it now. Without it, the plan and the place decide. */ work?: Work; go: (tab: TabId) => void; stay?: Stay | null; places: readonly Place[]; day?: number; /** How this version's feature is called, and the way to it. */ link: string; onLink: () => void; say: string }) {
  const look = useLook(), [open, setOpen] = useState<number | null>(null), [text, setText] = useState(''), [talk, setTalk] = useState<readonly { mine: boolean; text: string }[]>([]), [running, setRunning] = useState(false), tell = useTell();
  useEffect(() => { setRunning(false); }, [tab]);
  const at = (id: string) => places.find((place) => place.id === id) ?? GYM, tabs = <Tabs at={tab} onGo={go} />;
  const LinkRow = <Tap label={link} onPress={onLink} style={[css.link, { backgroundColor: look.tint, borderRadius: look.round }]}><View style={css.line}><T v="strong" style={css.fill}>{link}</T><Icon name="chevron-right" size={20} color={look.accent} /></View></Tap>;
  if (tab === 'plan') {
    return (
      <Page id="plan" tabs={tabs}><Gap h={10} /><T v="display" header>Your plan</T><Gap h={14} />{LinkRow}<Gap />
        {workoutsIn(day, day + 10).map(({ day: on, workout }) => {
          const place = at(placeOn(on, stay)), fits = fit(workout, place.kit), changed = fits.filter((one) => one.kind !== 'same').length;
          return (
            <View key={on}><Tap label={`${dayLong(on)}, ${workout.name}, ${place.name}`} on={open === on} onPress={() => setOpen(open === on ? null : on)}>
              <View style={css.line}><T v="small" c={look.soft} style={css.day}>{dayDate(on)}</T><View style={css.fill}><T v="strong">{workout.name}</T><T v="small" c={look.soft}>{changed ? `${place.name}, ${changed} of ${fits.length} different` : place.name}</T></View><Icon name={open === on ? 'chevron-up' : 'chevron-down'} size={18} color={look.soft} /></View>
            </Tap>{open === on ? <Reveal style={css.inset}>{fits.map((one) => <MoveLine key={one.slot.id} one={one} />)}</Reveal> : null}</View>
          );
        })}
      </Page>
    );
  }
  if (tab === 'workout') {
    const next = workoutsIn(day, day + 6)[0], place = at(placeOn(next.day, stay)), here: Work = work ?? { name: next.workout.name, minutes: next.workout.minutes, fits: fit(next.workout, place.kit), kit: place.kit, at: place.at, away: place.id !== 'home' && place.id !== 'gym' };
    if (running) return <Run name={here.name} fits={here.fits} kit={here.kit} where={here.at} away={here.away} onClose={() => setRunning(false)} onScreen={tell} closeLabel="Workout" />;
    return (
      <Page id="workout" tabs={tabs} dock={<Btn label="Start" onPress={() => setRunning(true)} testID="tab-start" />}><Gap h={10} />
        <T c={look.soft}>{`${dayLong(next.day)} ${date(next.day)} January`}</T><Gap h={4} /><T v="display" header>{here.name}</T><Gap h={6} /><T c={look.soft}>{`${here.minutes} minutes, ${here.at}`}</T><Gap h={14} />
        <MoveList fits={here.fits} /><Gap h={14} />{LinkRow}
      </Page>
    );
  }
  if (tab === 'progress') {
    return (
      <Page id="progress" tabs={tabs}><Gap h={10} /><T v="display" header>Progress</T><Gap h={14} />{LinkRow}<Gap h={20} />
        <T v="title">Weights you use at home</T><Gap h={6} />
        {LEFT.map((one) => <View key={one.move} style={css.line}><T style={css.fill}>{MOVES[one.move].name}</T><T c={look.soft}>{`${dose({ sets: 3, reps: one.reps, move: MOVES[one.move] })}, ${one.lb} lb`}</T></View>)}
        <Gap h={12} /><T v="small" c={look.soft}>Only you can see this. Sets done away are kept apart and don’t change these.</T>
      </Page>
    );
  }
  const answer = (mine: string) => {
    const low = mine.toLowerCase(), reply = /light|okay|ok|worse|lose/.test(low) ? 'It’s a lighter week, and that’s fine to say out loud. You keep the habit and the small muscles working. The heavy lifts wait, and you come back to the weights you left.' : /hurt|pain/.test(low) ? 'If something hurts, stop there and have someone look at it. I can take that movement out until you know more.' : say;
    setTalk([...talk, { mine: true, text: mine }, { mine: false, text: reply }]); setText('');
  };
  return (
    <Page id="coach" tabs={tabs} end={talk.length || undefined} dock={<><Wrap>{['I’m somewhere else next week', 'Is a lighter week okay?'].map((one) => <Choice key={one} role="radio" on={false} label={one} onPress={() => answer(one)} />)}</Wrap><Gap h={4} /><View style={css.line}><View style={css.fill}><Field label="Write to Coach" placeholder="Write to Coach" value={text} onChange={setText} onDone={() => text.trim() && answer(text.trim())} /></View><Tap label="Send" off={!text.trim()} onPress={() => answer(text.trim())} style={[css.send, { backgroundColor: look.accent }]}><Icon name="send" size={20} color={look.onAccent} /></Tap></View></>}>
      <Gap h={10} /><T v="display" header>Coach</T><Gap h={14} /><T>What you have and where you are change the plan. Ask, or tell me.</T><Gap />
      {talk.map((one, i) => <Reveal key={i} style={[css.talk, one.mine ? { alignSelf: 'flex-end', backgroundColor: look.tint, borderRadius: look.round, paddingHorizontal: 16, paddingVertical: 10 } : null]}><T>{one.text}</T></Reveal>)}
      {talk.length ? LinkRow : null}
    </Page>
  );
}

/* ---------------- shared words ---------------- */

export function Truth({ fits }: { fits: readonly Fit[] }) { const look = useLook(); return <T c={look.soft}>{weekTruth(tally(fits))}</T>; }
export const heaviestText = (kit: Kit) => (kit.has.dumbbells ? pairsText(kit.pairs) : 'No dumbbells');
export { FLOOR, gain };

export const css = StyleSheet.create({
  fill: { flex: 1 }, controls: { gap: 8 }, logged: { minHeight: 44, justifyContent: 'center' }, cue: { marginBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 5 }, move: { minHeight: 50, paddingVertical: 6, justifyContent: 'center' }, head: { flexDirection: 'row', alignItems: 'center', gap: 12 }, stack: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 }, dose: { maxWidth: '58%', textAlign: 'right' }, opened: { borderLeftWidth: 2, paddingLeft: 14, paddingBottom: 6, marginBottom: 8, gap: 4 },
  link: { paddingHorizontal: 18, paddingVertical: 4 }, day: { width: 62 }, inset: { paddingLeft: 62, paddingBottom: 8 }, send: { width: 52, height: 52, borderRadius: 26, alignItems: 'center' }, talk: { marginBottom: 14, maxWidth: '88%' },
});
