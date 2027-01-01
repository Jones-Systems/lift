// Body and health: sore spots, unwell days, health numbers, and when to get help.
import { useState } from 'react';
import { movementById, type Family } from '../../../movements';
import { nameOf, moveWorkout, removeMove, shorten, skipMove, todays } from '../../core/facts';
import { addDays, TODAY } from '../../core/dates';
import type { Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import { soreNames } from '../../core/care';
import type { Params } from '../../core/types';
import { Button, Chip, Chips, Note, Page, Row, Rows, Section, Segments, Stack, Txt } from '../../kit';

const spots: [string, string, Family[]][] = [['knee', 'Knee', ['legs']], ['hip', 'Hip', ['legs', 'hips']], ['back', 'Lower back', ['hips', 'back']], ['shoulder', 'Shoulder', ['chest', 'arms', 'back']], ['wrist', 'Wrist', ['chest']], ['neck', 'Neck', ['arms']]];
const start = { sore: [] as string[] };
function Body() {
  const { s, go } = useForm();
  return <Page testID="body" title="Body and health">
    <Rows><Row icon="person-standing" title="Something is sore" sub={soreNames(s).length ? `Going easy on: ${soreNames(s).join(', ')}` : 'Change a workout around it'} onPress={() => go('sore')} /><Row icon="heart" title="I don't feel well" sub="Move or shorten a workout" onPress={() => go('unwell')} /></Rows>
    <Section title="Keep track"><Rows><Row icon="activity" title="Health numbers" sub="Body weight, sleep, heart rate" onPress={() => go('health')} /></Rows></Section>
    <Section title="Know when to stop"><Rows><Row icon="shield-check" tone="stop" title="When to get help" onPress={() => go('get-help')} /></Rows></Section>
  </Page>;
}
function Sore({ p }: { p: Params }) {
  const { s, go, back, change, mine } = useForm(), [spot, setSpot] = useState<string | null>(null), [sharp, setSharp] = useState<'no' | 'yes' | ''>(''), [kept, keep] = mine('body', start), w = todays(s), found = spots.find((x) => x[0] === spot), during = p.from === 'workout' && !!s.live;
  const touch = found && w && !w.done ? w.moves.filter((m) => found[2].includes(movementById[m.id]?.family)) : [];
  return <Page testID="sore" title={during ? 'Stop for a moment' : 'What is sore?'}>
    <Chips label="Sore spot">{spots.map(([id, label]) => <Chip key={id} testID={`spot-${id}`} label={label} on={spot === id} onPress={() => { setSpot(id); setSharp(''); }} />)}</Chips>
    {found ? <Section title="Is it sharp, or getting worse?"><Segments label="Sharp or getting worse" testID="sharp" options={[{ id: 'no', label: 'No, just sore' }, { id: 'yes', label: 'Yes' }]} value={sharp as 'no'} onChange={setSharp} /></Section> : null}
    {sharp === 'yes' ? <><Note kind="stop" icon="shield-check" title="Leave it alone today">Don't work through sharp pain. If it stays, swells, or you can't put weight on it, see someone.</Note><Button kind="stop" label="When to get help" onPress={() => go('get-help')} /></> : null}
    {found && sharp === 'no' ? <Stack gap="s12"><Txt>{during ? `You can skip ${nameOf(p.id)} and keep the rest.` : touch.length ? `Today has ${touch.map((m) => nameOf(m.id).toLowerCase()).join(' and ')}, which ${touch.length > 1 ? 'use' : 'uses'} that part.` : 'Nothing in today’s workout leans on that part.'}</Txt>
      {during ? <Button testID="sore-skip" label="Skip it and keep going" onPress={() => { back(); change(`Skipped ${nameOf(p.id)}.`, skipMove); }} /> : touch.length && w ? <Button testID="sore-out" label={`Take ${touch.length > 1 ? 'them' : 'it'} out of today`} onPress={() => { keep({ sore: [...new Set([...kept.sore, found[1].toLowerCase()])] }); change('Today is easier on that part.', (f) => touch.reduce((x, m) => (todays(x)!.moves.length > 1 ? removeMove(x, w.id, m.key) : x), f)); go('today'); }} /> : null}</Stack> : null}
  </Page>;
}
function Unwell() {
  const { s, go, home, change } = useForm(), w = todays(s), [signs, setSigns] = useState(false);
  return <Page testID="unwell" title="Not feeling well">
    <Txt>Missing a day costs you nothing. Your plan waits.</Txt>
    {signs ? <Note kind="stop" icon="shield-check" title="Stop and get help now">Chest pain, trouble breathing, or feeling faint needs urgent help. In the US, call 911.</Note> : null}
    <Rows>{w && !w.done ? <Row icon="calendar-days" title="Move today to tomorrow" plain onPress={() => { home('today'); change(`${w.name} is now tomorrow.`, (f) => moveWorkout(f, w.id, addDays(TODAY, 1))); }} /> : null}{w && !w.done && w.minutes > 20 && !s.live ? <Row icon="timer" title="Do a shorter one" sub="20 minutes" plain onPress={() => { home('today'); change('Today is now 20 minutes.', (f) => shorten(f, w.id)); }} /> : null}<Row icon="shield-check" tone="stop" title="Chest pain, faint, or short of breath" plain onPress={() => setSigns(true)} /></Rows>
    <Button kind="quiet" label="When to get help" onPress={() => go('get-help')} />
  </Page>;
}
function Health() {
  const { go, mine } = useForm(), [kept, keep] = mine('body', { ...start, linked: false });
  return <Page testID="health" title="Health numbers"><Rows><Row icon="weight" title="Body weight" sub="Sample: steady this month" right="168 lb" /><Row icon="moon" title="Sleep" right={kept.linked ? '7 h 10 min' : 'Not linked'} /><Row icon="heart" title="Resting heart rate" right={kept.linked ? '64' : 'Not linked'} /></Rows>
    <Note icon="lock" title="You choose what Form can read">Nothing is shared with your group or a trainer unless you turn it on.</Note><Button kind="quiet" label={kept.linked ? 'Stop reading Apple Health' : 'Link Apple Health'} onPress={() => keep({ linked: !kept.linked }, kept.linked ? 'Apple Health is off.' : 'Apple Health is linked (sample).')} /><Button kind="plain" label="See permissions" onPress={() => go('permissions')} /></Page>;
}
function Help() {
  return <Page testID="get-help" title="When to get help"><Note kind="stop" icon="shield-check" title="Call 911 for">Chest pain or pressure, fainting, trouble breathing, sudden weakness or trouble speaking.</Note><Section title="See someone soon for"><Stack gap="s8">{['Sharp pain that comes back each time', 'Swelling, numbness or tingling', 'Pain that wakes you or lasts more than a week'].map((x) => <Txt key={x}>{x}</Txt>)}</Stack></Section><Txt tone="soft">Form can't tell you what is wrong. It can help you leave things out until you know.</Txt></Page>;
}
export const screens: Screens = {
  body: { title: 'Body and health', Component: Body, place: 'page', tab: 'more' }, sore: { title: 'Sore', Component: Sore, place: 'page', tab: 'more' }, unwell: { title: 'Not feeling well', Component: Unwell, place: 'page', tab: 'more' },
  health: { title: 'Health numbers', Component: Health, place: 'page', tab: 'more' }, 'get-help': { title: 'When to get help', Component: Help, place: 'page', tab: 'more' },
};
