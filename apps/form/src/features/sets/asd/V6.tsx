// 6. Refined. Your data as a diary, a page for each day. Cross a line out and it's gone from Form; the copy is the same diary.
import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { diaryLines, dayName, GROUP_KEYS, GROUPS, ITEMS, kept, LEAVE, monthOf, NAME as SETTING, type GroupKey, type Item, type State } from './data';
import { Arrive, Button, Choose, Done, Glyph, Link, Page, Pick, Sheet, st, Switch, Txt, UndoFor, useForm, useScreen } from './kit';
import { CheckAgain, Confirm, CopyMaker, DiaryPreview, Membership, ProgressLines, RequestLine, SheetPreview, SignedOut, SignOut, Stays, useStage } from './parts';

const NAME = 'Your training diary';
const DAYS_WITH = [...new Set(ITEMS.filter((i) => i.group !== 'health').map((i) => i.ago))].sort((a, b) => a - b);
const daysLeft = (s: State, open: number) => DAYS_WITH.filter((d) => d === open || kept(s).some((i) => i.group !== 'health' && i.ago === d));
export default function V6({ state }: { state: string }) {
  const { s } = useForm(), [at, setAt] = useState<'progress' | 'diary' | 'copy' | 'leave' | 'after'>(state === 'start' ? 'progress' : state === 'copy' || state === 'problem' ? 'copy' : state === 'leave' || state === 'after' ? state : 'diary'), [day, setDay] = useState(7);
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('progress')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'diary') return <Diary first={state === 'crossed' ? ['w7'] : []} day={day} setDay={setDay} onBack={() => setAt('progress')} onCopy={() => setAt('copy')} />;
  if (at === 'copy') return <Take failFirst={state === 'problem'} onBack={() => setAt('diary')} onLeave={() => setAt('leave')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('copy')} onGone={() => setAt('after')} />;
  return <Progress onOpen={() => setAt('diary')} />;
}
function Progress({ onOpen }: { onOpen: () => void }) {
  const { s, look } = useForm(), w = kept(s, 'workouts'); useScreen(`${NAME}: progress`);
  return <Page foot={<Button testID="open-diary" label="Open your diary" onPress={onOpen} />}><View style={{ gap: 26, paddingTop: 24 }}>
    <View><Txt as="small" tone={look.soft}>Since September</Txt><Txt as="number">{w.length}</Txt><Txt as="head">workouts, written down day by day</Txt></View>
    <DiaryPreview days={2} />
    <Txt tone={look.soft}>The diary holds what Form keeps about each day: the sets, what you wrote, what you told Coach. Only you can read it.</Txt>
  </View></Page>;
}
function Diary({ first, day, setDay, onBack, onCopy }: { first: string[]; day: number; setDay: (d: number) => void; onBack: () => void; onCopy: () => void }) {
  const { s, act, look } = useForm(), [crossed, setCrossed] = useState<string[]>(first), [how, setHow] = useState(false), days = daysLeft(s, day), at = days.indexOf(day); useScreen(`${NAME}: ${dayName(day)}`);
  const all = ITEMS.filter((i) => i.group !== 'health' && i.ago === day), here = all.filter((i) => !s.removed.includes(i.id) || crossed.includes(i.id)), months = [...new Set(days.map(monthOf))];
  const go = useRef<(by: number) => void>(() => undefined); go.current = (by) => { const to = days[at + by]; if (to !== undefined) { setDay(to); setCrossed([]); } };
  const swipe = useRef(PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6, onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 40) go.current(g.dx > 0 ? 1 : -1); } })).current;
  const cross = (i: Item) => { act({ do: 'remove', ids: [i.id] }); setCrossed([...crossed, i.id]); }, back = (i: Item) => { act({ do: 'putBack', ids: [i.id] }); setCrossed(crossed.filter((x) => x !== i.id)); };
  return <View style={{ flex: 1 }} {...swipe.panHandlers}><Page key={day} back="Progress" onBack={onBack} right={<Link testID="how-written" label="Aa" spoken="How the diary is written" onPress={() => setHow(true)} style={{ marginRight: -10 }} />}
    foot={<><View style={st.between}><Link testID="earlier" icon="arrow-left" label="Earlier" onPress={() => go.current(1)} style={[{ marginLeft: -10 }, at >= days.length - 1 && st.off]} /><Link testID="later" label={at <= 0 ? 'Latest page' : 'Later'} icon={at <= 0 ? undefined : 'arrow-right'} onPress={() => go.current(-1)} style={[{ marginRight: -10 }, at <= 0 && st.off]} /></View><Button testID="take" kind="quiet" label="Take the diary with you" onPress={onCopy} /></>}>
    <View style={{ gap: 22 }}>
      <Txt as="title">{dayName(day)}</Txt>
      {here.map((i) => { const out = crossed.includes(i.id), line = out ? { textDecorationLine: 'line-through' as const, color: look.soft } : null; return <View key={i.id} style={{ gap: 4 }}>
        <Txt as="head" style={line}>{i.group === 'workouts' ? `${i.title}, ${i.pages} minutes` : i.group === 'coach' ? 'You told Coach' : i.group === 'photos' ? `Photo, ${i.title.toLowerCase()} view` : i.title}</Txt>
        {i.group === 'workouts' ? <>{diaryLines(i, s.settings.unit).map((t) => <Txt key={t} style={line}>{t}</Txt>)}{i.note ? <Txt style={line}>{`You wrote: “${i.note}”`}</Txt> : null}</> : <Txt style={line}>{i.group === 'coach' ? `“${i.detail('lb')}”` : i.group === 'photos' ? 'Only on this phone.' : i.detail(s.settings.unit)}</Txt>}
        {out ? <Done text="Crossed out. Gone for good once you turn the page." onUndo={() => back(i)} /> : <Link testID={`cross-${i.group}`} label="Cross this out" spoken={`Cross out ${i.title}`} onPress={() => cross(i)} tone={look.soft} style={{ marginLeft: -10 }} />}
      </View>; })}
      {here.length === 0 ? <Txt tone={look.soft}>This page is empty now.</Txt> : null}
      <View style={{ gap: 8 }}><Txt as="small" tone={look.soft}>Turn to</Txt><Choose name="Month" value={monthOf(day)} options={months.map((m) => ({ value: m, label: m }))} onPick={(m) => { const to = days.find((d) => monthOf(d) === m); if (to !== undefined) { setDay(to); setCrossed([]); } }} /></View>
    </View></Page>
    {how ? <Sheet label="How it's written" onClose={() => setHow(false)}><Txt as="title">How it’s written</Txt>{(['unit', 'text', 'voice', 'reminders'] as const).map((key) => <View key={key} style={{ gap: 8 }}><Txt as="smallStrong">{SETTING[key]}</Txt><Pick setting={key} /><UndoFor keys={[key]} /></View>)}<Button label="Done" onPress={() => setHow(false)} /></Sheet> : null}
  </View>;
}
function Take({ failFirst, onBack, onLeave }: { failFirst: boolean; onBack: () => void; onLeave: () => void }) {
  const { s, act, look } = useForm(), [file, setFile] = useState<'read' | 'sheet'>('read'), [parts, setParts] = useState(false); useScreen(`${NAME}: take the diary with you`);
  return <Page back="Diary" onBack={onBack} foot={<CopyMaker failFirst={failFirst} />}><View style={{ gap: 22 }}>
    <View style={{ gap: 8 }}><Txt as="title">Take it with you</Txt><Txt>Two files that open without Form. What you crossed out isn’t in them.</Txt></View>
    <Choose name="File" value={file} options={[{ value: 'read', label: 'To read' }, { value: 'sheet', label: 'Spreadsheet' }]} onPick={setFile} testID="file" />
    <Arrive key={file} style={{ backgroundColor: look.lifted, borderRadius: look.small, padding: 20, boxShadow: '0 6px 22px #1f3a3517' }}>{s.leftOut.includes('workouts') ? <Txt tone={look.soft}>Workouts are left out, so there is nothing to show here.</Txt> : file === 'read' ? <DiaryPreview days={2} /> : <SheetPreview rows={6} />}</Arrive>
    <View><Link testID="parts" label={parts ? 'Done choosing' : `Choose what’s in it${s.leftOut.length ? `, ${s.leftOut.length} left out` : ''}`} onPress={() => setParts(!parts)} style={{ marginLeft: -10 }} />{parts ? <Arrive>{GROUP_KEYS.map((g: GroupKey) => <View key={g} style={st.between}><Txt style={{ flex: 1 }}>{GROUPS[g].name}</Txt><Switch testID={`in-${g}`} name={`${GROUPS[g].name} in the copy`} on={!s.leftOut.includes(g)} onPress={() => act({ do: 'leaveOut', group: g })} /></View>)}</Arrive> : null}</View>
    <Txt as="small" tone={look.soft}>Taking a copy changes nothing in Form. Records that can’t be put in the files are listed on the diary’s last page.</Txt>
    <View style={{ gap: 10, marginTop: 10 }}><Txt as="head">Done with Form for now?</Txt><SignOut /></View>
    <Link testID="leave" label="Delete my account" onPress={onLeave} tone={look.alert} style={{ marginLeft: -10 }} />
  </View></Page>;
}

/* The copy leads: with it in hand, the rest is short. */
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { s, act, look } = useForm(), [sure, setSure] = useState(false), has = s.copy === 'saved'; useScreen(`${NAME}: delete account`);
  return <Page back="Copy" onBack={onBack}><View style={{ gap: 24 }}>
    <View style={{ gap: 8 }}><Txt as="title">Close the diary for good</Txt><Txt>{LEAVE.final}</Txt></View>
    <View style={{ backgroundColor: has ? look.wash : look.lifted, borderRadius: look.corner, padding: 20, gap: 12 }}><View style={st.row}><Glyph name={has ? 'circle-check' : 'copy'} tone={look.deep} /><Txt as="head" style={{ flex: 1 }}>{has ? 'You have your diary' : 'You haven’t taken your diary'}</Txt></View>{has ? <Txt>It’s yours to keep, whatever you do here.</Txt> : <><Txt>After deleting, there is nothing left to copy. It’s fine to go on without it.</Txt><CopyMaker quiet /></>}</View>
    <Txt>{`Deleting removes ${LEAVE.goes.map((g) => g[0].toLowerCase() + g.slice(1)).join('; ')}.`}</Txt>
    <View style={{ gap: 10 }}><Txt as="head">What stays behind</Txt><Stays /></View><Membership />
    {sure ? <Arrive style={{ gap: 14 }}><Txt as="head">Confirm it’s you</Txt><Confirm method="password" onDone={() => { act({ do: 'delete' }); onGone(); }} /></Arrive> : <Button testID="delete" kind="alert" label="Delete my account" onPress={() => setSure(true)} />}<Button kind="quiet" label="Keep my account" onPress={onBack} />
  </View></Page>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body } = useStage(), { s, look } = useForm(); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 22, paddingTop: 30 }}><View><Txt as="small" tone={look.soft}>The last page. Tuesday, December 29</Txt><Txt as="title">{title}</Txt></View><Txt>{body}</Txt>{s.copy === 'saved' ? <Txt>The copy you saved is still yours. Deleting doesn’t touch it.</Txt> : null}<ProgressLines /><Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
