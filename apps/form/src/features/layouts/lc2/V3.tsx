// 3. Movement above, notes below. The upper half shows the movement; the lower half holds what somebody like you changed.
// Kept notes: a note you keep stands beside the log the next time you do that movement.
import { useState } from 'react';
import { Figure } from './Figure';
import { moveNames, notes, person, type Note } from './data';
import { CareSheet } from './shared';
import { toggle } from './state';
import { Bar, Box, Button, Changed, Choice, Enter, Glyph, Letter, Plain, Round, Screen, Tap, useFrame, useRoom, useStoreNow, W } from './ui';

export function useNotes() {
  const s = useStoreNow(), [move, setMove] = useState<Note['move']>('reverse-lunge'), [at, setAt] = useState(0), [plays, setPlays] = useState(0);
  const list = notes.filter((n) => n.move === move && !s.quiet.includes(n.from)), note = list[Math.min(at, list.length - 1)] ?? null;
  return { move, list, note, at: Math.min(at, Math.max(0, list.length - 1)), plays, play: () => setPlays((n) => n + 1), step: (by: number) => { s.settle(); setAt((i) => (Math.min(i, list.length - 1) + by + list.length) % list.length); }, choose: (m: Note['move']) => { s.settle(); setMove(m); setAt(0); },
    keep: (n: Note) => s.set({ kept: toggle(s.kept, n.id) }, { where: 'note', text: s.kept.includes(n.id) ? 'The note is no longer kept.' : `Kept for your next ${moveNames[n.move].toLowerCase()}.` }) };
}
/** Where a kept note turns up: beside the log, in the middle of a workout. */
export function KeptInWorkout({ onBack }: { onBack: () => void }) {
  const { look } = useFrame(), s = useStoreNow(), kept = notes.find((n) => s.kept.includes(n.id)) ?? notes[0], [set, setSet] = useState(0), [reps, setReps] = useState([8, 8, 8]), [done, setDone] = useState<readonly number[]>([]);
  const change = (by: number) => setReps((r) => r.map((x, i) => (i === set ? Math.max(0, x + by) : x))), isDone = done.includes(set);
  return <Screen step="workout" head={<Bar back="The note" onBack={onBack} />} foot={<Button id="log" text={isDone ? 'Take this set back' : 'Log this set'} quiet={isDone} onPress={() => { setDone(isDone ? done.filter((x) => x !== set) : [...done, set]); if (!isDone && set < 2) setSet(set + 1); }} />}>
    <Box f={1} between gap={16} pt={8}><Box gap={8}><W k="small" soft>Friday, lower body. This is how it will look.</W><W k="display">{moveNames[kept.move]}</W><W k="lead" soft>{kept.move === 'reverse-lunge' ? 'Drop straight down between both feet. The front foot stays flat.' : 'Head, hips and heels stay in one line.'}</W></Box>
      <Box gap={16}>
      <Box row gap={14} p={18} r={look.radius} bg={look.tone}><Letter who={kept.from} s={44} light /><Box f={1} gap={4}><W k="strong">{person(kept.from).name}’s note, which you kept</W><W k="lead">{kept.text}</W></Box></Box>
      <Box gap={10}><Box row gap={10}>{reps.map((r, i) => <Tap key={i} id={`set-${i}`} role="tab" on={set === i} label={`Set ${i + 1}, ${r} repetitions${done.includes(i) ? ', logged' : ''}`} onPress={() => setSet(i)} f={1} center middle py={10} r={22} bg={set === i ? look.panel : look.pale} edge={set === i ? look.accent : look.pale}><W k="small" soft>Set {i + 1}</W><Box row center gap={4}><W k="strong">{r}</W>{done.includes(i) ? <Glyph name="check" s={18} c={look.accent} /> : null}</Box></Tap>)}</Box>
        <Box row center between py={6}><Round id="less" name="minus" label="One repetition less" onPress={() => change(-1)} /><Box center f={1}><W k="display" mid>{reps[set]}</W><W soft mid>repetitions, bodyweight</W></Box><Round id="plus" name="plus" label="One repetition more" onPress={() => change(1)} /></Box></Box></Box></Box></Screen>;
}
export function V3({ state }: { state: string }) {
  const { look } = useFrame(), s = useStoreNow(), n = useNotes(), { high, tight, big } = useRoom(), [step, setStep] = useState(state === 'workout' ? 'workout' : 'notes'), [care, setCare] = useState(state === 'report'), note = n.note, kept = !!note && s.kept.includes(note.id);
  if (step === 'workout') return <KeptInWorkout onBack={() => setStep('notes')} />;
  return <><Screen step={`note-${note?.id ?? 'none'}`} tabs pad={false} still head={<Box row gap={8} wrap pb={10}>{(['reverse-lunge', 'push-up'] as const).map((m) => <Choice key={m} id={`move-${m}`} role="tab" text={moveNames[m]} on={n.move === m} onPress={() => n.choose(m)} />)}</Box>}
    foot={note ? <Box row center gap={10}><Round id="note-back" name="chevron-left" label="The note before" onPress={() => n.step(-1)} /><Button id="keep" f={1} quiet={kept} text={kept ? 'See it in your log' : 'Keep this note'} onPress={() => { if (kept) { s.settle(); setStep('workout'); } else n.keep(note); }} /><Round id="note-next" name="chevron-right" label="The next note" onPress={() => n.step(1)} /></Box> : undefined}>
    <Box h={big ? 220 : Math.round(high * (tight ? 0.29 : 0.37))} clip bg={look.figure.sky}><Figure move={n.move} plays={n.plays} label={`3D figure standing ready for a ${moveNames[n.move].toLowerCase()}, bodyweight.`} />
      <Box at={{ r: 16, b: 14 }}><Tap id="play" label="Show the movement once" onPress={n.play} row center gap={8} px={18} r={24} bg={look.panel}><Glyph name="play" s={18} c={look.accent} /><W k="strong" c={look.accent}>Show me</W></Tap></Box></Box>
    <Box f={1} px={24} pt={tight ? 14 : 22}>{note ? <Enter id={note.id} from="right" f={1}><Box f={1} gap={tight ? 8 : 12}><W k={tight ? 'heading' : 'title'}>{note.short}</W><W k={tight ? 'body' : 'lead'}>{note.text}</W>
      {s.change?.where === 'note' ? <Changed where="note" /> : <Box row center gap={12}><Letter who={note.from} s={44} /><Box f={1}><W k="strong">{person(note.from).name}, {person(note.from).age}</W><W k="small" soft>{note.why}</W></Box>{kept ? <Plain id="remove" text="Remove" label="Remove this kept note" onPress={() => n.keep(note)} /> : null}<Round id="note-care" name="ellipsis" label={`Report or stop seeing ${person(note.from).name}`} onPress={() => setCare(true)} /></Box>}
</Box></Enter> : <Box gap={10}><W k="heading">There are no more notes for this movement.</W><Changed where="note" /></Box>}</Box>
  </Screen>{care && note ? <CareSheet about={note.from} where="note" onClose={() => setCare(false)} /> : null}</>;
}
