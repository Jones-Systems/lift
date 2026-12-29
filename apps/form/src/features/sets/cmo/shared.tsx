// The screens that are the same in all ten versions: the workout, History, Settings, what is saved, and each part's own page.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { DAY, Gear, LIFT_LINE, LIFT_TITLE, MOVES, Page, useApp } from './app';
import { blocked, isOn, part, PARTS, saved, type PartId } from './model';
import { Btn, Changed, Field, Icon, Person, Pill, Rise, Seg, T, Tap, useLook, useOpen, useX } from './ui';

const weight = (kg: number, pounds: boolean) => (pounds ? `${Math.round(kg * 2.205)} lb` : `${kg} kg`);

/* ---------------- the workout ---------------- */

export function WorkoutScreen() {
  const { lift, setLift, s, pounds } = useApp(), { x } = useLook(), [asked, setAsked] = useState(false), m = MOVES[lift.move], total = MOVES.reduce((n, v) => n + v.sets, 0), done = lift.logged.length >= total;
  if (!lift.begun) return (
    <Page back={false} title={LIFT_TITLE} line={LIFT_LINE} foot={<Btn testID="cmo-begin" label="Start workout" onPress={() => setLift({ ...lift, begun: true })} />}>
      <View style={x('gap-16 pt-4')}>{MOVES.map((v) => <View key={v.name} style={x('row between gap-12 wrap')}><T k="strong">{v.name}</T><T k="small" c="soft">{`${v.sets} × ${v.reps} · ${weight(v.kg, pounds)}`}</T></View>)}</View>
    </Page>
  );
  if (done) return <Page back={false} title="Workout saved" line={`${total} sets. It is in History.`} foot={<Btn label="Done" onPress={() => setLift({ begun: false, move: 0, set: 1, reps: 10, kg: 40, logged: [] })} />}><View /></Page>;
  const step = (patch: Partial<typeof lift>) => setLift({ ...lift, ...patch });
  const log = () => {
    const logged = [...lift.logged, { move: lift.move, set: lift.set, reps: lift.reps, kg: lift.kg }], last = lift.set >= m.sets, next = MOVES[lift.move + 1];
    setLift(last && next ? { ...lift, logged, move: lift.move + 1, set: 1, reps: next.reps, kg: next.kg } : { ...lift, logged, set: lift.set + 1 });
  };
  return (
    <Page back={false} foot={
      <View style={x('gap-10')}>
        <View style={x('row gap-12')}><Stepper label="Reps" value={String(lift.reps)} less={() => step({ reps: Math.max(1, lift.reps - 1) })} more={() => step({ reps: lift.reps + 1 })} /><Stepper label="Weight" value={weight(lift.kg, pounds)} less={() => step({ kg: Math.max(0, lift.kg - 2.5) })} more={() => step({ kg: lift.kg + 2.5 })} /></View>
        <Btn testID="cmo-log" label="Log set" onPress={log} />
      </View>
    }>
      <View style={x('gap-4 pt-4')}><T k="note" c="soft">{`Movement ${lift.move + 1} of ${MOVES.length}`}</T><T k="title" header>{m.name}</T><T c="soft">{`Set ${lift.set} of ${m.sets}`}</T></View>
      <T k="head">{m.cue}</T>
      {lift.move === 0 || lift.move === 3 ? <View style={x('center')}><Person still={lift.move ? 'hinge' : 'squat'} high={210} label={`A person doing a ${m.name.toLowerCase()}`} /></View> : null}
      {lift.logged.length ? <View style={x('row between')}><T c="soft">{`${lift.logged.length} of ${total} sets logged`}</T><Btn kind="word" icon="undo-2" label="Undo last" onPress={() => { const last = lift.logged[lift.logged.length - 1]; setLift({ ...lift, ...last, logged: lift.logged.slice(0, -1) }); }} /></View> : null}
      {isOn(s, 'coach') ? (asked ? <Rise style={x('bg-quiet r-20 p-16 gap-6')}><T>{`If ${weight(lift.kg, pounds)} feels too heavy today, take a little off and keep the same reps.`}</T><Btn kind="word" label="Close" onPress={() => setAsked(false)} /></Rise> : <Btn kind="quiet" icon="message-circle" label="Ask Coach" style={x('start')} onPress={() => setAsked(true)} />) : null}
    </Page>
  );
}
function Stepper({ label, value, less, more }: { label: string; value: string; less: () => void; more: () => void }) {
  const x = useX();
  return <View style={x('fill row between bg-quiet r-24 h-54')}><Tap label={`Less ${label.toLowerCase()}`} onPress={less} style={x('w-44 h-54 center mid')}><Icon name="minus" s={18} /></Tap><View style={x('center')}><T k="tab" c="soft">{label}</T><T k="strong">{value}</T></View><Tap label={`More ${label.toLowerCase()}`} onPress={more} style={x('w-44 h-54 center mid')}><Icon name="plus" s={18} /></Tap></View>;
}

/* ---------------- History ---------------- */

const PAST = [{ id: 'dec25', day: 'Friday 25 December', min: 33 }, { id: 'dec22', day: 'Tuesday 22 December', min: 36 }, { id: 'dec18', day: 'Friday 18 December', min: 35 }];
export function HistoryScreen() {
  const { s, open: openPart, pounds } = useApp(), { x } = useLook(), { open, toggle } = useOpen();
  return (
    <Page back={false} right={<Gear />} title="History" line="Eight workouts in four weeks">
      {isOn(s, 'reports') ? <Rise><Tap testID="cmo-report" onPress={() => openPart('reports')} label="Your week. Two workouts, 22 sets" style={x('row between gap-12 bg-quiet r-22 p-18')}><View style={x('fill gap-2')}><T k="strong">Your week</T><T k="small" c="soft">{part('reports').line}</T></View><Icon name="chevron-right" /></Tap></Rise> : null}
      {PAST.map((w) => (
        <View key={w.id}>
          <Tap expanded={open === w.id} onPress={() => toggle(w.id)} style={x('row between gap-12 minh-56')}><View style={x('fill')}><T k="strong">{w.day}</T><T k="small" c="soft">{`${LIFT_TITLE} · ${w.min} min`}</T></View><Icon name={open === w.id ? 'chevron-up' : 'chevron-down'} c="soft" /></Tap>
          {open === w.id ? <Rise style={x('gap-6 pt-6 pb-8')}>{MOVES.map((v) => <T key={v.name} k="small" c="soft">{`${v.name}: ${v.sets} × ${v.reps} at ${weight(v.kg, pounds)}`}</T>)}</Rise> : null}
        </View>
      ))}
    </Page>
  );
}

/* ---------------- Settings and what is saved ---------------- */

export function SettingsScreen() {
  const { go, version, pounds, setPounds } = useApp(), { x } = useLook();
  return (
    <Page title="Settings">
      <Tap testID="cmo-change" onPress={() => go('change')} style={x('row between gap-12 minh-64 bg-quiet r-22 px-18 py-14')}><View style={x('fill gap-2')}><T k="strong">{version.setting.title}</T><T k="small" c="soft">{version.setting.line}</T></View><Icon name="chevron-right" /></Tap>
      <Tap testID="cmo-saved" onPress={() => go('saved')} style={x('row between gap-12 minh-64 px-18')}><View style={x('fill gap-2')}><T k="strong">What is saved</T><T k="small" c="soft">Look at it or delete it, part by part</T></View><Icon name="chevron-right" /></Tap>
      <View style={x('px-18 gap-10')}><T k="strong">Weights</T><Seg label="Weights" value={pounds ? 'lb' : 'kg'} options={[{ value: 'kg', label: 'Kilograms' }, { value: 'lb', label: 'Pounds' }]} onChange={(v) => setPounds(v === 'lb')} /></View>
    </Page>
  );
}
/** Deleting lives here and nowhere else. Turning a part off never leads to it by itself. */
export function SavedScreen() {
  const { s, act } = useApp(), { x } = useLook(), { open, set } = useOpen();
  return (
    <Page title="What is saved" line="Turning a part off keeps all of this. Deleting is separate, and only happens here.">
      {PARTS.map((p) => {
        const gone = s.deleted.includes(p.id), none = !gone && !saved(s, p.id);
        return (
          <View key={p.id} style={x('gap-8')}>
            <View style={x('row between gap-12 minh-44')}>
              <View style={x('fill')}><T k="strong">{p.name}</T><T k="small" c="soft">{gone || none ? 'Nothing saved' : `${p.kept}${isOn(s, p.id) ? '' : ' · off'}`}</T></View>
              {gone || none || open === p.id ? null : <Tap testID={`cmo-delete-${p.id}`} label={`Delete what ${p.name} saved`} onPress={() => set(p.id)} style={x('minh-44 mid px-8')}><T k="note" c="soft">Delete</T></Tap>}
            </View>
            {open === p.id && !gone ? <Rise style={x('bg-quiet r-20 p-16 gap-10')}><T>{`Delete ${p.kept.replace(/^Your/, 'your')}? ${p.name} stays ${isOn(s, p.id) ? 'on' : 'off'}.`}</T><View style={x('row gap-10 wrap')}><Btn kind="line" label="Keep" onPress={() => set(null)} /><Btn kind="line" label="Delete" testID="cmo-delete-yes" onPress={() => { act({ type: 'delete', part: p.id }); set(p.id); }} /></View></Rise> : null}
            {gone && open === p.id ? <Changed text="Deleted" note="You can undo this until you leave." onUndo={() => { act({ type: 'put-back', part: p.id }); set(null); }} /> : null}
          </View>
        );
      })}
    </Page>
  );
}

/* ---------------- what some parts need first ---------------- */

/** Turning a part on never asks for anything by itself. This says what it would like, and each answer leads somewhere. */
export function Needs({ id, bare }: { id: PartId; /** Without its own tone behind it. */ bare?: boolean }) {
  const { s, ask, act } = useApp(), { x } = useLook(), p = part(id); if (!p.need) return null;
  const answer = s.access[p.need], box = (words: ReactNode, more?: ReactNode) => <Rise key={answer} style={x(bare ? 'gap-10' : 'gap-10 bg-quiet r-20 p-16')} testID={`cmo-needs-${id}`}>{words}{more ? <View style={x('row wrap gap-10')}>{more}</View> : null}</Rise>;
  if (p.need === 'notices') return answer === 'yes' ? box(<T>Notices are allowed. Tuesday and Friday, 7:30 am.</T>)
    : answer === 'no' ? box(<><T k="strong">No notices, then.</T><T>Your next lifting day shows on Today instead. You can allow notices later in your phone’s settings.</T></>)
    : box(<T>Reminders can send a notice, if your phone allows it. Or your next lifting day can just show on Today.</T>, <><Btn kind="line" label="Ask my phone" testID="cmo-ask" onPress={() => ask('notices')} /><Btn kind="line" label="Show it on Today" testID="cmo-without" onPress={() => act({ type: 'answer', need: 'notices', answer: 'no' })} /></>);
  if (p.need === 'camera') return answer === 'yes' ? box(<T>The camera opens only while you do a check. Pictures stay on this phone.</T>)
    : answer === 'no' ? box(<><T k="strong">No camera, then.</T><T>Nothing is missing: you follow the steps and answer by hand.</T></>)
    : box(<T>The camera can check how you stand. You do not need it.</T>, <><Btn kind="line" label="Use the camera" testID="cmo-ask" onPress={() => ask('camera')} /><Btn kind="line" label="Without it" testID="cmo-without" onPress={() => act({ type: 'answer', need: 'camera', answer: 'no' })} /></>);
  return <Invite bare={bare} />;
}
export function Invite({ onJoined, bare }: { onJoined?: () => void; bare?: boolean }) {
  const { s, act, ask } = useApp(), { x } = useLook(), [code, setCode] = useState(''), [wrong, setWrong] = useState(false), [sent, setSent] = useState(false), answer = s.access.invite;
  // The code opens a question that says who will see what. Only a yes there joins.
  const join = () => { if (code.trim().length < 4) { setWrong(true); return; } setSent(true); ask('invite'); };
  useEffect(() => { if (sent && answer === 'yes') { setSent(false); onJoined?.(); } }, [sent, answer, onJoined]);
  if (answer === 'yes') return <Rise style={x(bare ? 'gap-6' : 'gap-6 bg-quiet r-20 p-16')}><T k="strong">You are in the Tuesday group.</T><T>They see your first name and the days you lift. Nothing else.</T></Rise>;
  if (answer === 'no') return <Rise style={x(bare ? 'gap-6' : 'gap-6 bg-quiet r-20 p-16')} testID="cmo-no-invite"><T k="strong">Community stays off.</T><T>It opens with an invitation from someone in a group. Nobody was told you looked.</T><Btn kind="word" label="I have one now" onPress={() => act({ type: 'answer', need: 'invite', answer: 'unasked' })} /></Rise>;
  return (
    <Rise style={x(bare ? 'gap-10' : 'gap-10 bg-quiet r-20 p-16')} testID="cmo-invite">
      <T>Community opens with an invitation. Type the code from yours.</T>
      <Field label="Invitation code" placeholder="Code" value={code} onChange={(v) => { setCode(v); setWrong(false); }} onSend={join} sendLabel="Join" testID="cmo-code" />
      {wrong ? <T k="small" c="soft" live>That code is too short. It has at least four letters.</T> : null}
      <Btn kind="word" label="I don’t have one" testID="cmo-no-code" onPress={() => act({ type: 'answer', need: 'invite', answer: 'no' })} />
    </Rise>
  );
}

/* ---------------- the parts themselves ---------------- */

const REPLY: Record<string, string> = { 'I have 20 minutes': 'Do the squat, the bench press and the row: 7 sets, about 20 minutes. Shall I change today?', 'Why these movements?': 'Together they cover your legs, back, chest and shoulders in one visit.' };
function CoachBody() {
  const x = useX(), [said, setSaid] = useState<readonly { me: boolean; text: string }[]>([]), [text, setText] = useState('');
  const say = (words: string) => { setSaid((now) => [...now, { me: true, text: words }, { me: false, text: REPLY[words] ?? 'I can shorten today, swap a movement or explain one. Which would help?' }]); setText(''); };
  return (
    <View style={x('gap-12')}>
      <T>Today is full-body strength, about 35 minutes. Anything you want to change?</T>
      {said.map((m, i) => <Rise key={i} style={x(m.me ? 'bg-ink r-20 px-16 py-12 maxw-300 middle' : 'bg-quiet r-20 px-16 py-12')}><T c={m.me ? 'on' : 'ink'}>{m.text}</T></Rise>)}
      <View style={x('row wrap gap-8')}>{Object.keys(REPLY).map((words) => <Pill key={words} role="button" label={words} onPress={() => say(words)} />)}</View>
      <Field label="Ask Coach" placeholder="Ask about this workout" value={text} onChange={setText} onSend={() => { if (text.trim()) say(text.trim()); }} />
    </View>
  );
}
function CommunityBody() {
  const x = useX(), [sent, setSent] = useState(false);
  return (
    <View style={x('gap-14')}>
      <T k="head">Three of five lifted this week</T><T c="soft">Private to the group. They see first names and lifting days.</T>
      {sent ? <Changed text="Sent: “See you Tuesday.”" onUndo={() => setSent(false)} /> : <Btn kind="quiet" label="Say “See you Tuesday”" style={x('start')} onPress={() => setSent(true)} />}
    </View>
  );
}
function SnackBody() {
  const x = useX(), [n, setN] = useState(0);
  return (
    <View style={x('gap-14')}>
      <T k="head">Sit down and stand up slowly, eight times</T><T c="soft">Any firm chair. Feet flat, a slow count of three on the way down. Stop if something hurts.</T>
      {n ? <Changed text="Written down. That is seven." onUndo={() => setN(0)} /> : <Btn kind="quiet" label="I did it" style={x('start')} onPress={() => setN(1)} />}
    </View>
  );
}
function BodyBody() {
  const x = useX(), [at, setAt] = useState(0), steps = ['Stand tall with your back near a wall.', 'Slide your shoulder blades down and a little back. Hold for a slow breath.', 'Raise your arms as far as they go easily, then lower them.'];
  return (
    <View style={x('gap-12')}>
      <Needs id="body" />
      <View style={x('center bg-quiet r-22 py-8')}><Person still="stand" high={200} label="A person standing tall" /></View>
      <T k="note" c="soft">{at < 3 ? `Shoulder blades, four minutes · step ${at + 1} of 3` : 'Shoulder blades'}</T><T k="head" live>{steps[at] ?? 'That is all three.'}</T>
      <View style={x('row gap-10')}>{at && at < 3 ? <Btn kind="line" label="Back a step" onPress={() => setAt(at - 1)} /> : null}<Btn kind="quiet" label={at < 3 ? (at < 2 ? 'Next step' : 'Finish') : 'Go through it again'} onPress={() => setAt(at < 3 ? at + 1 : 0)} /></View>
      <T k="small" c="soft">If it hurts, stop. Pain that stays is a reason to see someone.</T>
    </View>
  );
}
const NOTES = ['Monday: soup and bread, an apple', 'Sunday: eggs, then roast chicken with the family'];
function FoodBody() {
  const x = useX(), { s } = useApp(), [text, setText] = useState(''), [mine, setMine] = useState<readonly string[]>([]), old = s.deleted.includes('food') ? [] : NOTES;
  return (
    <View style={x('gap-14')}>
      <Field label="Food note" placeholder="What did you eat?" value={text} onChange={setText} testID="cmo-food" sendLabel="Save note" onSend={() => { if (text.trim()) { setMine([text.trim(), ...mine]); setText(''); } }} />
      {mine.length ? <Changed text={`Saved: ${mine[0]}`} onUndo={() => setMine(mine.slice(1))} /> : null}
      {mine.slice(1).map((n) => <T key={n}>{`Today: ${n}`}</T>)}{old.map((n) => <T key={n}>{n}</T>)}
      <T k="small" c="soft">{old.length ? '12 earlier notes. Only you can see them.' : 'Only you can see these.'}</T>
    </View>
  );
}
function RemindersBody() {
  const x = useX(), [days, setDays] = useState<readonly string[]>(['Tue', 'Fri']), [time, setTime] = useState('7:30 am');
  return (
    <View style={x('gap-14')}>
      <Needs id="reminders" />
      <View style={x('row wrap gap-8')}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <Pill key={d} role="checkbox" label={d} on={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((v) => v !== d) : [...days, d])} />)}</View>
      <Seg label="Time" value={time} options={['7:30 am', 'Noon', '5 pm'].map((v) => ({ value: v, label: v }))} onChange={setTime} />
      <T c="soft">{days.length ? `One line, at ${time}. Never twice.` : 'No days chosen, so nothing is sent.'}</T>
    </View>
  );
}
function ReportsBody() {
  const x = useX();
  return <View style={x('gap-12')}><T k="head">Two workouts, 22 sets, 69 minutes</T><T>Your bench press went from 27.5 to 30 kilograms. Everything else stayed the same.</T><T c="soft">Next page: Sunday.</T></View>;
}
export const PART_BODY: Record<PartId, () => ReactNode> = { coach: CoachBody, community: CommunityBody, snacks: SnackBody, body: BodyBody, food: FoodBody, reminders: RemindersBody, reports: ReportsBody };

/** A part's own page. When it is off, the page says what is kept and how it comes back. */
export function PartScreen() {
  const { screen, version, s } = useApp(), x = useX(), id = (screen.startsWith('part:') ? screen.slice(5) : screen) as PartId, p = part(id), Body = PART_BODY[id], tab = p.place === 'tab', on = isOn(s, id) && !blocked(s, id);
  return (
    <Page back={!tab} right={tab ? <Gear /> : null} title={p.name}>
      {on ? <Body /> : null}
      <View style={x('pt-8')}><version.WayOut id={id} /></View>
    </Page>
  );
}
export const shared = { workout: WorkoutScreen, history: HistoryScreen, settings: SettingsScreen, saved: SavedScreen, part: PartScreen, coach: PartScreen, community: PartScreen };
export { DAY };
