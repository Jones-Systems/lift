// Panels every layout can open: what others see, and reporting, muting or leaving. The words and the rules are the same everywhere.
import { useState } from 'react';
import { group, person, reasons, sees, type PersonId } from './data';
import { toggle } from './state';
import { Box, Button, Changed, Choice, Glyph, Pick, Plain, Sheet, useFrame, useStoreNow, W } from './ui';
import { space } from './tokens';

export function PrivacyChoices() {
  const s = useStoreNow();
  return <Box gap={10}>
    <W k="strong">Who may see me</W><Box gap={0}>{sees.who.map((t, i) => <Pick key={t} id={`who-${i}`} text={t} on={s.who === i} onPress={() => s.set({ who: i }, { where: 'privacy', text: i === 2 ? 'Nobody sees you now.' : `${t} may see you.` })} />)}</Box>
    {s.who === 2 ? null : <><W k="strong">What they may see</W><Box gap={0}>{sees.what.map((t, i) => <Pick key={t} id={`what-${i}`} text={t} on={s.what === i} onPress={() => s.set({ what: i }, { where: 'privacy', text: 'Changed.' })} />)}</Box></>}
    <W k="small" soft>Your weights and your health answers are never shown.</W><Changed where="privacy" />
  </Box>;
}
export function PrivacySheet({ onClose }: { onClose: () => void }) { return <Sheet id="privacy" title="What others see of you" onClose={onClose}><PrivacyChoices /><Button id="done" text="Done" onPress={onClose} /></Sheet>; }

/** Report, mute or leave. Each step says what will happen before it happens. */
export function CareSheet({ about, onClose, onLeft, where = 'care' }: { about?: PersonId; onClose: () => void; onLeft?: () => void; where?: string }) {
  const s = useStoreNow(), { look } = useFrame(), [step, setStep] = useState<'menu' | 'report' | 'sent' | 'leave'>('menu'), [why, setWhy] = useState<number | null>(null), who = about ? person(about) : null;
  if (step === 'report') return <Sheet id="report" title={who ? `What is wrong with what ${who.name} wrote?` : 'What would you like to report?'} onClose={onClose}>
    <Box>{reasons.map((r, i) => <Pick key={r} id={`reason-${i}`} text={r} on={why === i} onPress={() => setWhy(i)} />)}</Box>
    <W k="small" soft>A person on the Form team reads every report. {who ? `${who.name} will not know it was you.` : 'Nobody in the group will know it was you.'}</W>
    <Button id="send-report" text="Send this report" off={why === null} onPress={() => { s.set({ reported: about ?? 'walter' }); setStep('sent'); }} /></Sheet>;
  if (step === 'sent') return <Sheet id="reported" title="Thank you. We have your report." onClose={onClose}>
    <W>{who ? `Would you like to stop seeing ${who.name} as well?` : 'Somebody will read it today.'}</W>
    {who ? s.quiet.includes(who.id) ? <W k="strong">You will not see {who.name} any more.</W> : <Button id="mute-too" quiet text={`Stop seeing ${who.name}`} onPress={() => s.set({ quiet: toggle(s.quiet, who.id) }, { where, text: `You no longer see ${who.name}.` })} /> : null}
    <Button id="done" text="Done" onPress={onClose} /></Sheet>;
  if (step === 'leave') return <Sheet id="leave" title={`Leave ${group.name}?`} onClose={onClose}>
    <W>Your messages go with you, and the others see only that you have left. You can come back within thirty days.</W>
    <Button id="leave-yes" text="Leave the group" onPress={() => { s.set({ left: true }, { where: 'left', text: 'You have left the group.' }); onClose(); onLeft?.(); }} /><Button id="leave-no" quiet text="Stay" onPress={onClose} /></Sheet>;
  const line = (id: string, icon: Parameters<typeof Glyph>[0]['name'], text: string, detail: string, go: () => void) => <Box key={id} row gap={14} py={4}><Box pt={12}><Glyph name={icon} c={look.accent} /></Box><Box f={1}><Plain id={id} text={text} onPress={go} /><W k="small" soft style={{ paddingLeft: space.s4 }}>{detail}</W></Box></Box>;
  return <Sheet id="care" title={who ? `About ${who.name}` : 'About this group'} onClose={onClose}>
    {line('report', 'flag', 'Report something', 'A person on the Form team reads it.', () => setStep('report'))}
    {who ? line('mute', 'eye-off', `Stop seeing ${who.name}`, 'Nobody is told.', () => { s.set({ quiet: toggle(s.quiet, who.id) }, { where, text: `You no longer see ${who.name}.` }); onClose(); }) : null}
    {line('leave', 'log-out', 'Leave the group', 'You are asked once more first.', () => setStep('leave'))}
  </Sheet>;
}
/** Shown by a layout once its group has been left, with the way back. */
export function LeftNote() { const s = useStoreNow(); return s.left ? <Box gap={6} py={12}><Changed where="left" />{s.change?.where === 'left' ? null : <Plain id="rejoin" text="Come back to the group" onPress={() => s.set({ left: false })} />}</Box> : null; }
/** Ready sentences in one row of taps, for anyone who prefers not to type. */
export function Ready({ lines, value, onPick, id }: { lines: readonly string[]; value: string; onPick: (v: string) => void; id: string }) { return <Box gap={10}>{lines.map((t, i) => <Choice key={t} id={`${id}-${i}`} text={t} on={value === t} onPress={() => onPick(t)} />)}</Box>; }
