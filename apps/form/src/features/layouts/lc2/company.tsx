// Keep company: two people begin at the same time, each at home. It lists the workout and asks before anything starts.
import { useState } from 'react';
import { listNames, person, type Day } from './data';
import { toggle } from './state';
import { Box, Button, Changed, Choice, Glyph, Plain, Sheet, useFrame, useStoreNow, W } from './ui';

const PLAN: Record<string, readonly string[]> = { wed: ['Back squat', 'Bench press', 'Bent-over row', 'Romanian deadlift', 'Calf raise'], fri: ['Reverse lunge, bodyweight', 'Calf raise', 'Romanian deadlift'], sat: ['Meet at the bridge at ten', 'Forty minutes, on level ground', 'Coffee afterwards, for anyone who likes'] };
export const joinWords = (d: Day): string => (d.id === 'sat' ? 'I will come along' : `Begin with ${person(d.who[0]).name} at ${d.at}`);
export const joinedWords = (d: Day): string => (d.id === 'sat' ? 'You are coming on Saturday.' : `You and ${person(d.who[0]).name} begin at ${d.at}.`);
export const joinedLine = (d: Day): string => (d.id === 'sat' ? 'You meet at the bridge at ten. The walk takes forty minutes.' : `Each of you is at home. ${person(d.who[0]).name} sees when you begin and when you finish, and nothing else.`);
export function useJoin() { const s = useStoreNow(); return (d: Day) => { const on = s.together.includes(d.id); s.set({ together: toggle(s.together, d.id) }, { where: `day-${d.id}`, text: on ? 'You have stepped back.' : joinedWords(d) }); }; }

/** What somebody wrote that day, and a private way to encourage them. Nobody else sees it and nothing is counted. */
export function DayWord({ day }: { day: Day }) {
  const { look } = useFrame(), s = useStoreNow(), w = day.word; if (!w || s.quiet.includes(w.from) || s.left) return null;
  const id = `word-${day.id}`, sent = s.thanked.includes(id), name = person(w.from).name;
  return <Box gap={2}><W k="quote">“{w.text}”</W><Box row wrap center gap={8}><W k="small" soft>{name}</W>{sent ? s.change?.where === id ? <Changed where={id} /> : <W k="small" c={look.accent}>has your kind word</W> : <Plain id={`encourage-${day.id}`} text="Send a kind word" label={`Send ${name} a kind word, privately`} onPress={() => s.set({ thanked: [...s.thanked, id] }, { where: id, text: `Only ${name} sees it.` })} />}</Box></Box>;
}
export function CompanySheet({ day, onClose }: { day: Day; onClose: () => void }) {
  const { look } = useFrame(), s = useStoreNow(), walk = day.id === 'sat', friend = person(day.who[0]), [step, setStep] = useState<'plan' | 'going' | 'done'>('plan'), thanked = s.thanked.includes(friend.id);
  if (step === 'going') return <Sheet id="going" title="You have both begun." onClose={onClose}><W k="lead">{friend.name} can see that you are training. Neither of you sees the other’s weights or repetitions.</W><Button id="finish" text="I have finished" onPress={() => setStep('done')} /></Sheet>;
  if (step === 'done') return <Sheet id="finished" title={`${friend.name} has finished as well.`} onClose={onClose}><W k="lead">Would you like to leave a word?</W>
    <Box gap={10}>{['It was good to have company.', 'Same time next week?'].map((t, i) => <Choice key={t} id={`word-${i}`} role="checkbox" text={t} on={s.thanked.includes(t)} onPress={() => s.set({ thanked: [...toggle(s.thanked, t).filter((x) => x !== friend.id), friend.id] })} />)}</Box>
    <Button id="done" text={thanked ? 'Send and close' : 'Close'} onPress={onClose} /></Sheet>;
  return <Sheet id="company" title={walk ? 'Saturday’s walk' : `${day.mine}, ${day.length}`} onClose={onClose}>
    <Box gap={10}>{(PLAN[day.id] ?? []).map((t) => <W key={t} k="lead">{t}</W>)}</Box>
    <Box row gap={12} p={16} r={18} bg={look.pale}><Box pt={2}><Glyph name={walk ? 'footprints' : 'users-round'} c={look.accent} /></Box><W f={1}>{walk ? `${listNames(day.who)} are coming.` : `You each train in your own home. ${friend.name} sees that you have begun and when you have finished, and nothing else.`}</W></Box>
    {walk ? null : <Button id="start-workout" text={day.today ? 'Start my workout' : 'Keep it for Friday'} onPress={() => (day.today ? setStep('going') : onClose())} />}
    <Button id="step-back" quiet text={walk ? 'I cannot come after all' : 'Train by myself instead'} onPress={() => { s.set({ together: s.together.filter((x) => x !== day.id) }, { where: `day-${day.id}`, text: 'You have stepped back.' }); onClose(); }} /></Sheet>;
}
/** The name of a day, standing on the line between two people. */
export function DayMark({ name, now }: { name: string; now?: boolean }) { const { look } = useFrame(); return <Box row middle><Box px={14} py={3} r={16} bg={now ? look.accent : look.page}><W k="smallStrong" c={now ? look.onAccent : look.soft}>{name}</W></Box></Box>; }
