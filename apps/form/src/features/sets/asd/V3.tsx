// 3. Standard. The settings changed most come down over any screen, even mid-set, and the screen below shows the change.
import { useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import type { IconName } from '../../shared/icons';
import { GROUPS, LEAVE, NAME as SETTING, SIGN_IN, type GroupKey, type SettingKey } from './data';
import { Arrive, Button, Glyph, Link, Page, Pick, st, Txt, UndoFor, useForm, useScreen } from './kit';
import { Bullets, CheckAgain, Confirm, CopyMaker, DiaryPreview, GroupThings, Membership, PlaceMark, ProgressLines, RequestLine, SignedOut, SignOut, Stays, useCounts, useStage } from './parts';
import { Workout } from './today';

const NAME = 'Pull down';
const CAN: readonly SettingKey[] = ['text', 'unit', 'rest', 'voice', 'reminders', 'cover'], MOST = 4;
export default function V3({ state }: { state: string }) {
  const { s } = useForm(), [at, setAt] = useState<'workout' | 'data' | 'leave' | 'after'>(state === 'data' || state === 'leave' || state === 'after' ? state : 'workout');
  const [down, setDown] = useState(['panel', 'changed', 'choose'].includes(state)), [choosing, setChoosing] = useState(state === 'choose'), [mine, setMine] = useState<SettingKey[]>(['text', 'unit', 'rest']);
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('workout')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'data') return <Data onBack={() => setAt('workout')} onLeave={() => setAt('leave')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('data')} onGone={() => setAt('after')} />;
  return <Workout onBack={() => setAt('data')} backLabel="Your data" top={<Handle down={false} onPress={() => setDown(true)} />}
    over={down ? <Panel mine={mine} setMine={setMine} choosing={choosing} setChoosing={setChoosing} onUp={() => { setDown(false); setChoosing(false); }} onData={() => { setDown(false); setAt('data'); }} /> : null} />;
}
/** Tap it, or drag it the way it points. */
function Handle({ down, onPress }: { down: boolean; onPress: () => void }) {
  const { look } = useForm(), go = useRef(onPress); go.current = onPress;
  const drag = useRef(PanResponder.create({ onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8, onPanResponderRelease: (_, g) => { if (down ? g.dy < -12 : g.dy > 12) go.current(); } })).current;
  return <View {...drag.panHandlers} style={{ alignItems: 'center' }}><Pressable testID={down ? 'panel-up' : 'panel-down'} accessibilityRole="button" accessibilityState={{ expanded: down }} accessibilityLabel={down ? 'Close quick settings' : 'Quick settings'} onPress={onPress} style={({ pressed }) => [st.row, { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, gap: 6, backgroundColor: pressed ? look.quietDown : down ? 'transparent' : look.quiet }]}>
    <Glyph name={down ? 'chevrons-up' : 'chevrons-down'} size={18} tone={look.deep} /><Txt as="smallStrong" tone={look.deep}>{down ? 'Close' : 'Quick settings'}</Txt></Pressable></View>;
}
function Panel({ mine, setMine, choosing, setChoosing, onUp, onData }: { mine: SettingKey[]; setMine: (k: SettingKey[]) => void; choosing: boolean; setChoosing: (on: boolean) => void; onUp: () => void; onData: () => void }) {
  const { look } = useForm(); useScreen(`${NAME}: ${choosing ? 'choosing what’s here' : 'quick settings'}`);
  return (
    <Arrive from={-30} style={{ backgroundColor: look.lifted, marginTop: -60, paddingTop: 62, paddingHorizontal: look.edge, borderBottomLeftRadius: look.corner + 4, borderBottomRightRadius: look.corner + 4, boxShadow: '0 14px 34px #193d3826' }}>
      {choosing ? <View style={{ gap: 4 }}>
        <Txt as="head">{`Keep up to ${MOST} here`}</Txt>
        {CAN.map((key) => { const on = mine.includes(key), full = !on && mine.length >= MOST; return <Pressable key={key} testID={`keep-${key}`} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: full }} disabled={full} onPress={() => setMine(on ? mine.filter((k) => k !== key) : [...mine, key])} style={[st.row, { minHeight: 46, opacity: full ? 0.45 : 1 }]}><Glyph name={on ? 'circle-check' : 'circle-dashed'} tone={on ? look.deep : look.soft} /><Txt style={{ flex: 1 }}>{SETTING[key]}</Txt></Pressable>; })}
        <Button testID="choose-done" label="Done" onPress={() => setChoosing(false)} />
      </View> : <View style={{ gap: 16 }}>
        {mine.map((key) => (key === 'text' ? <Sizes key={key} /> : key === 'rest' ? <Rest key={key} /> : <View key={key} style={{ gap: 7 }}><Txt as="smallStrong">{SETTING[key]}</Txt><Pick setting={key} /></View>))}
        {mine.length ? null : <Txt tone={look.soft}>Nothing here yet. Add the settings you change most.</Txt>}
        <UndoFor keys={mine} />
        <View style={[st.between, { flexWrap: 'wrap', gap: 0, marginHorizontal: -10 }]}><Link testID="panel-choose" label="Change what’s here" icon="pencil" onPress={() => setChoosing(true)} /><Link testID="panel-data" label="My data" icon="shield-check" onPress={onData} /></View>
      </View>}
      <Handle down onPress={onUp} />
    </Arrive>
  );
}
/** The choice looks like what it does. */
function Sizes() {
  const { s, act, look } = useForm();
  return <View style={{ gap: 7 }}><Txt as="smallStrong">Text size</Txt><View accessibilityRole="radiogroup" accessibilityLabel="Text size" style={{ flexDirection: 'row', backgroundColor: look.quiet, borderRadius: 28, padding: 4 }}>{([0, 1, 2] as const).map((n) => { const on = s.settings.text === n; return <Pressable key={n} testID={`set-text-${n}`} accessibilityRole="radio" accessibilityLabel={['Usual', 'Larger', 'Largest'][n]} accessibilityState={{ checked: on }} onPress={() => act({ do: 'set', key: 'text', to: n })} style={{ flex: 1, minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? look.deep : 'transparent' }}><Txt as="strong" tone={on ? look.onDeep : look.ink} style={{ fontSize: 17 + n * 6, lineHeight: 34 }}>Aa</Txt></Pressable>; })}</View></View>;
}
function Rest() {
  const { s, act, look } = useForm(), ways: [typeof s.settings.rest, IconName, string][] = [['sound', 'volume-2', 'Sound'], ['buzz', 'vibrate', 'Buzz'], ['silent', 'volume-x', 'Silent']];
  return <View style={{ gap: 7 }}><Txt as="smallStrong">When rest ends</Txt><View accessibilityRole="radiogroup" accessibilityLabel="When rest ends" style={{ flexDirection: 'row', gap: 8 }}>{ways.map(([to, icon, name]) => { const on = s.settings.rest === to, ink = on ? look.onDeep : look.ink; return <Pressable key={to} testID={`set-rest-${to}`} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => act({ do: 'set', key: 'rest', to })} style={{ flex: 1, minHeight: 62, paddingVertical: 8, borderRadius: look.small, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? look.deep : look.quiet }}><Glyph name={icon} size={20} tone={ink} /><Txt as="small" tone={ink}>{name}</Txt></Pressable>; })}</View></View>;
}

/* Data sits apart from settings: five groups, then the account. */
type Row = GroupKey | 'copy' | 'out';
function Data({ onBack, onLeave }: { onBack: () => void; onLeave: () => void }) {
  const { look } = useForm(), counts = useCounts(), [open, setOpen] = useState<Row | null>(null); useScreen(`${NAME}: your data`);
  const row = (id: Row, name: string, note: string, inside: ReactNode) => <View key={id}><Pressable testID={`data-${id}`} accessibilityRole="button" accessibilityState={{ expanded: open === id }} onPress={() => setOpen(open === id ? null : id)} style={({ pressed }) => [st.between, { minHeight: 62, opacity: pressed ? 0.6 : 1 }]}><View style={{ flex: 1 }}><Txt as="strong">{name}</Txt><Txt as="small" tone={look.soft}>{note}</Txt></View><Glyph name={open === id ? 'chevron-up' : 'chevron-down'} size={20} tone={look.soft} /></Pressable>{open === id ? <Arrive style={{ gap: 10, paddingBottom: 14 }}>{inside}</Arrive> : null}</View>;
  return <Page back="Workout" onBack={onBack}><View style={{ gap: 6 }}>
    <Txt as="title">Your data</Txt><Txt tone={look.soft} style={{ marginBottom: 8 }}>{`${SIGN_IN.google.by}. Nobody else in Form sees any of this.`}</Txt>
    {counts.map(({ group, n }) => row(group, `${n || 'No'} ${n === 1 ? GROUPS[group].one : GROUPS[group].many}`, GROUPS[group].where, <><Txt>{GROUPS[group].use}</Txt><GroupThings group={group} first={3} /></>))}
    <View style={{ height: 14 }} />
    {row('copy', 'Take a copy', 'A diary to read and a spreadsheet', <><DiaryPreview days={1} /><CopyMaker /></>)}
    {row('out', 'Sign out', 'Here, or on every device', <SignOut />)}
    <Pressable testID="leave" accessibilityRole="button" onPress={onLeave} style={({ pressed }) => [st.between, { minHeight: 62, opacity: pressed ? 0.6 : 1 }]}><View style={{ flex: 1 }}><Txt as="strong">Delete my account</Txt><Txt as="small" tone={look.soft}>Three short steps</Txt></View><Glyph name="chevron-right" size={20} tone={look.soft} /></Pressable>
  </View></Page>;
}

/* Three steps, one thing to take in on each. */
function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { act, look } = useForm(), [step, setStep] = useState(1); useScreen(`${NAME}: delete account, step ${step} of 3`);
  const back = () => (step === 1 ? onBack() : setStep(step - 1)), stop = <Button testID="leave-stop" kind="quiet" label="Stop, keep my account" onPress={onBack} />;
  return <Page key={step} back={step === 1 ? 'Your data' : 'Back'} onBack={back} right={<Txt as="small" tone={look.soft}>{`Step ${step} of 3`}</Txt>} foot={step === 3 ? stop : <><Button testID="leave-next" label={step === 1 ? 'Next: what goes and stays' : 'Next: confirm'} onPress={() => setStep(step + 1)} />{stop}</>}>
    <View style={{ gap: 18 }}>
      {step === 1 ? <><Txt as="title">A copy, if you want one</Txt><Txt>Afterwards there is nothing left to copy. You can also go on without it.</Txt><CopyMaker quiet /><PlaceMark group="photos" /><Txt as="small" tone={look.soft}>Photos are part of the copy because it is made on this phone.</Txt></> : null}
      {step === 2 ? <><Txt as="title">What goes, what stays</Txt><Bullets lines={LEAVE.goes} icon="trash-2" /><Txt as="head">Stays</Txt><Stays short /><Txt as="head">Your membership</Txt><Membership /></> : null}
      {step === 3 ? <><Txt as="title">Confirm it’s you</Txt><Confirm method="google" lead={<Txt as="strong">{LEAVE.final}</Txt>} onDone={() => { act({ do: 'delete' }); onGone(); }} /></> : null}
    </View></Page>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body, stage } = useStage(), { look } = useForm(); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 18, paddingTop: 20 }}><Txt as="small" tone={look.soft}>{['Started just now', 'Still going', 'Finished'][stage]}</Txt><Txt as="title">{title}</Txt><Txt>{body}</Txt><ProgressLines /><Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
