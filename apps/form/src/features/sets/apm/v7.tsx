// 7. You choose when Form may ask. Form never interrupts. Its four questions wait in one place, and the person gives each a
// moment: now, after a workout, on Sunday, or never. A question then turns up only at that moment.
import { useState } from 'react';
import { View } from 'react-native';
import { B, Back, Btn, I, Page, PIC, Rise, Said, T, Tap, Word } from './kit';
import { ABOUT, NOTHING_BACK, statusOf, WAYS, WORKOUT, type Kind } from './model';
import { Chips, Lead, Moves, SetFoot, TapCount, TodayHead, useSet } from './parts';
import { useScreen, useX } from './store';
import { plain, WAY } from './system';

type When = 'after' | 'sunday' | 'never';
const ORDER: readonly Kind[] = ['camera', 'health', 'notify', 'mic'];
const ASK: Record<Kind, [question: string, now: string]> = {
  camera: ['Should Form count your reps with the camera?', 'For now, you tap each rep.'], health: ['Should Form read how you slept?', 'For now, you tell it when it matters.'],
  notify: ['Should Form remind you on training days?', 'For now, Today shows what’s next.'], mic: ['Should Form write down what you say?', 'For now, you type your notes.'],
};
const WHEN: Record<When, string> = { after: 'After today’s workout', sunday: 'On Sunday', never: 'Don’t ask me' };
const LEAD: Record<Kind, [string, string]> = {
  camera: ['Your iPhone asks about the camera next', 'Form counts your reps with it, on this phone, and only during a set.'], health: ['Your iPhone shows its Health list next', 'Form needs one thing on it: sleep.'],
  notify: ['Your iPhone asks about notifications next', 'Form sends one line, “Time to train”, Mon, Wed and Fri at 6:00 PM.'], mic: ['Your iPhone asks two short questions next', 'One is about turning speech into text, one about the microphone. Form listens only after you press Speak.'],
};
const YES: Record<Kind, string> = { camera: 'Yes, count for me', health: 'Yes, read my sleep', notify: 'Yes, remind me', mic: 'Yes, let me speak' };

export default function V7() {
  const { s, go, opening, tight } = useX(), direct = ['ask', 'yes', 'no', 'settings', 'back'].includes(opening);
  const [plan, setPlan] = useState<Partial<Record<Kind, When>>>(opening === 'later' ? { mic: 'never', camera: 'after' } : opening === 'see' ? { mic: 'never', notify: 'after' } : direct || opening === 'some' ? { health: 'sunday', notify: 'after', mic: 'never' } : {});
  const [at, setAt] = useState<'today' | 'ask' | 'list' | 'set' | 'done' | 'sunday'>(opening === 'see' ? 'list' : direct ? 'ask' : opening === 'some' ? 'ask' : opening === 'later' ? 'sunday' : 'today'), [kind, setKind] = useState<Kind>(opening === 'some' ? 'health' : 'camera'), x = useSet(2), [lead, setLead] = useState<Kind | null>(null);
  useScreen(`${at}-${kind}-${x.phase}-${lead}`);
  const waiting = ORDER.filter((k) => statusOf(s, k) === 'unasked' && !plan[k]), due = (w: When) => ORDER.filter((k) => plan[k] === w && statusOf(s, k) === 'unasked');
  const open = (k: Kind) => { setKind(k); setAt('ask'); if (s.news) go({ type: 'heard' }); };
  const put = (w: When) => { const nextPlan = { ...plan, [kind]: w }; setPlan(nextPlan); const left = ORDER.find((k) => statusOf(s, k) === 'unasked' && !nextPlan[k]); if (left) setKind(left); else setAt('list'); };
  const st = statusOf(s, kind), sunday = at === 'sunday';

  /** A question that has reached its moment. It never covers anything. */
  const Due = ({ k, why }: { k: Kind; why: string }) => { const v = statusOf(s, k); return <B bg="mist" r={24} p={20} g={12}><T s={16} c="soft">{why}</T>
    {v === 'unasked' ? <><T s={25} f="title">{ASK[k][0]}</T><T s={17}>{`${ABOUT[k].does} ${ABOUT[k].careful}`}</T><Btn id={`due-yes-${k}`} label={YES[k]} onPress={() => { setKind(k); setLead(k); }} /><Btn kind="line" id={`due-later-${k}`} label={plan[k] === 'sunday' ? 'Another time' : 'Sunday instead'} onPress={() => setPlan({ ...plan, [k]: plan[k] === 'sunday' ? undefined : 'sunday' })} /></>
      : <Rise id={v}><T s={22} f="title">{v === 'on' ? `${WAYS[k].auto} from now on.` : v === 'nothing' ? 'Nothing readable came back.' : 'That’s settled then.'}</T><T s={17} mt={6}>{v === 'on' ? ABOUT[k].careful : v === 'nothing' ? NOTHING_BACK : `${ASK[k][1].replace('For now, y', 'Y').replace('For now, ', '')} This question won’t come back.`}</T></Rise>}</B>; };

  if (lead) return <Lead pic={PIC[lead]} title={LEAD[lead][0]} words={LEAD[lead][1]} onNext={() => { setLead(null); go({ type: 'ask', kind: lead, types: ['sleep'] }); }} />;
  if (at === 'ask') { const left = waiting.filter((k) => k !== kind).length; return (
    <Page id={`ask-${kind}`} gutter={28} head={<Back label={st === 'unasked' ? 'Today' : 'All questions'} onPress={() => { setAt(st === 'unasked' ? 'today' : 'list'); go({ type: 'heard' }); }} right={left && st === 'unasked' ? <T s={16} c="soft">{`${left} more after this`}</T> : null} />}
      foot={st === 'unasked' ? <B g={tight ? 6 : 10}><Btn id="now" label={YES[kind]} onPress={() => setLead(kind)} /><T s={16} c="soft" mid style={{ marginTop: tight ? 0 : 6 }}>Or pick a better moment</T><B row g={8}>{(['after', 'sunday'] as const).map((w) => <Tap key={w} id={`when-${w}`} label={WHEN[w]} onPress={() => put(w)} f={1} centre minH={56} r={24} px={10} bg="mist"><T s={17} f="strong" mid lh={1.2}>{w === 'after' ? 'After my workout' : WHEN[w]}</T></Tap>)}</B><Word id="when-never" label="Don’t ask me about this" onPress={() => put('never')} style={{ alignSelf: 'center' }} /></B>
        : <B g={10}>{st === 'off' || st === 'nothing' ? <Btn kind="line" id="settings" label="Open iPhone Settings" onPress={() => go({ type: 'trip', kind })} /> : null}<Btn id="next-question" label={waiting.length ? 'Next question' : 'Done'} onPress={() => { go({ type: 'heard' }); if (waiting.length) setKind(waiting[0]); else setAt('list'); }} /></B>}>
      <Rise id={`${kind}-${st}`} style={{ flex: 1, justifyContent: 'center' }}><B w={64} h={64} r={64} bg="mist" centre mb={tight ? 14 : 26}><I n={PIC[kind]} s={30} c="main" /></B>
        {st === 'unasked' ? <><T s={tight ? 32 : 38} f="title" head lh={1.16}>{ASK[kind][0]}</T><T s={19} mt={16}>{ABOUT[kind].does}</T><T s={19} mt={10}>{ABOUT[kind].careful}</T><T s={17} c="soft" mt={16}>{ASK[kind][1]}</T></>
          : <><T s={tight ? 32 : 38} f="title" head lh={1.16}>{st === 'on' ? `${WAYS[kind].auto} from now on.` : st === 'nothing' ? 'Nothing readable came back.' : 'That’s settled then.'}</T><T s={19} mt={16}>{s.news?.from === 'trip' && st === 'on' ? 'You changed your mind, and nothing was lost on the way.' : st === 'on' ? ABOUT[kind].careful : st === 'nothing' ? NOTHING_BACK : `${ABOUT[kind].byHand}, as before. This question won’t come back.`}</T>{st === 'off' || st === 'nothing' ? <T s={17} c="soft" mt={16}>{`If you ever change your mind: ${WAY[kind][0].toLowerCase()}${WAY[kind].slice(1)}`}</T> : null}</>}</Rise>
    </Page>); }

  if (at === 'list') { const group = (title: string, items: readonly Kind[]) => (items.length ? <B mt={22}><T s={16} c="soft">{title}</T>{items.map((k) => { const v = statusOf(s, k); return <Tap key={k} id={`item-${k}`} label={ASK[k][0]} onPress={() => { if (v === 'unasked') { setPlan({ ...plan, [k]: undefined }); open(k); } else if (v === 'on') go({ type: 'use', kind: k, on: false, say: `${ABOUT[k].name} is not used any more.` }); else if (v === 'resting') go({ type: 'use', kind: k, on: true, say: `${ABOUT[k].name} is in use again.` }); else open(k); }} row mid g={14} py={10} minH={64}><I n={PIC[k]} c={v === 'on' ? 'main' : 'soft'} /><View style={{ flex: 1 }}><T s={20} f="title">{v === 'on' ? WAYS[k].auto : v === 'unasked' ? ASK[k][0] : WAYS[k].hand}</T>{v === 'unasked' ? null : <T s={16} c="soft">{plain(v)}</T>}</View><T s={16} f="strong" under>{v === 'on' ? 'Stop' : v === 'resting' ? 'Use' : v === 'unasked' ? 'Move' : 'Why'}</T></Tap>; })}</B> : null);
    return <Page id="list" gutter={28} head={<Back label="Today" onPress={() => setAt('today')} />}><T s={36} f="title" head>What Form can see, and when it may ask</T>
      {group('Answered', ORDER.filter((k) => statusOf(s, k) !== 'unasked'))}{group('Whenever you like', waiting)}{group('After today’s workout', due('after'))}{group('On Sunday', due('sunday'))}{group('Never, unless you open it here', due('never'))}<Said mt={14} />
    </Page>; }

  if (at === 'set') return <Page id="set" gutter={26} head={<Back label="Today" onPress={() => setAt('today')} />} foot={<SetFoot x={x} label={x.phase === 'lift' ? 'Confirm set' : 'Finish workout'} onPress={x.phase === 'lift' ? x.confirm : () => setAt('done')} />}><B g={14}><T s={36} f="title" head>Back squat</T><Chips x={x} />{x.phase === 'lift' ? <B h={tight ? 190 : 300} bg="mist" r={26} p={6}><TapCount x={x} /></B> : <Rise id="rest"><B row mid spread><T s={20} f="title">{`${x.value} reps logged.`}</T><Word id="undo-set" label="Undo" onPress={x.undo} /></B><T s={17} c="soft">Last set of the day. No questions during a workout.</T></Rise>}</B></Page>;
  if (at === 'done') return <Page id="done" gutter={26} foot={<Btn kind="quiet" id="to-sunday" label="Skip ahead to Sunday" onPress={() => { go({ type: 'heard' }); setAt('sunday'); }} />}><T s={38} f="title" head mt={22}>Workout saved</T><T s={18} c="soft" mt={4} mb={22}>{`Back squat, 3 sets at ${x.weight} kg`}</T>
    <B g={14}>{ORDER.filter((k) => plan[k] === 'after').map((k) => <Due key={k} k={k} why="You asked for this question now" />)}</B>{ORDER.some((k) => plan[k] === 'after') ? null : <T s={18}>Nothing is waiting for you.</T>}</Page>;

  return <Page id={at} gutter={26} head={sunday ? <B row mid spread minH={48}><T s={24} f="title">form</T><T s={16} c="soft">Sun, Oct 11</T></B> : <TodayHead day={0} />} foot={sunday ? undefined : <Btn id="start" label="Start workout" onPress={() => setAt('set')} />}>
    <T s={38} f="title" head mt={14}>{sunday ? 'A day off' : WORKOUT.name}</T><T s={18} c="soft" mt={4} mb={14}>{sunday ? 'Next workout: Monday' : WORKOUT.about}</T>
    {sunday ? <B g={14}>{ORDER.filter((k) => plan[k] === 'sunday').map((k) => <Due key={k} k={k} why="You asked for this question on Sunday" />)}{ORDER.some((k) => plan[k] === 'sunday') ? null : <T s={18}>No questions today.</T>}</B> : <Moves />}
    <Tap id="questions" label="Questions waiting" onPress={() => (waiting.length && !sunday ? open(waiting[0]) : setAt('list'))} row mid g={14} mt={20} py={12}><I n="inbox" c="main" /><View style={{ flex: 1 }}><T s={19} f="title">{waiting.length ? `${waiting.length === 4 ? 'Four' : waiting.length === 3 ? 'Three' : waiting.length === 2 ? 'Two' : 'One'} question${waiting.length === 1 ? '' : 's'} from Form` : 'What Form can see'}</T><T s={16} c="soft">{waiting.length ? 'No hurry. You choose when.' : 'And when it may ask'}</T></View><I n="chevron-right" c="soft" s={20} /></Tap>
  </Page>;
}
