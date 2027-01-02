// Settings: every choice is a round mark or a word, and one line of a real workout at the top follows along.
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { about, ASKS } from '../../whole/areas/account/Permissions';
import { healthLines, picks, sayPlus, useAccount, type Answer, type Ask } from '../../whole/areas/account/facts';
import { shows, textName } from '../../whole/areas/account/Settings';
import { keepOf } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { lastTime, nameOf, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Part as Shown, Prefs, SetGoal } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, palettes, size, space, useLook, type PaletteId, type TextSize } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useState } from 'react';
import { useGlance, useOpen } from './glance';
import { Aside, Main, Next, Numbered, OnOff, Opens, PhoneAsks, Points, Title } from './more';
import { Band, Big, Flat, Link, Log, Num, Part, Sets, Steady, Words } from './parts';
import { sizes } from './tokens';

const texts: readonly TextSize[] = ['standard', 'medium', 'large', 'largest'];
const colors: readonly { id: PaletteId; label: string }[] = [{ id: 'day', label: 'Soft' }, { id: 'clear', label: 'High contrast' }, { id: 'evening', label: 'Evening' }];
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
/** When the reminders come, in a few words. */
export const sayReminders = (k: { workout: boolean; workoutAt: number; snack: boolean; snackAt: number }) => [k.workout ? `Workout days at ${sayClock(k.workoutAt)}` : '', k.snack ? `a few minutes at ${sayClock(k.snackAt)}` : ''].filter(Boolean).join(', ').replace(/^a/, 'A') || 'Off until you turn one on';

export function Settings() {
  const { s, set, change, startFirst } = useForm(), open = useOpen(), styles = useStyles(), { prefs, profile } = s, [account] = useAccount(), pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } })), flip = (part: Shown) => pref({ hide: shows(prefs, part) ? [...prefs.hide, part] : prefs.hide.filter((x) => x !== part) });
  const fresh = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && !prefs.hide.length && profile.units === 'lb', some = (['group', 'short-session', 'body-week'] as const).some((x) => !shows(prefs, x));
  return <Flat testID="settings"><Main gap="wide"><Title>Settings</Title>
    <Part title="Text size"><View accessibilityRole="radiogroup" accessibilityLabel="Text size" style={styles.marks}>{texts.map((id) => { const on = prefs.text === id; return <Tap key={id} role="radio" chosen={on} testID={`text-${id}`} label={`${textName(id)} text`} onPress={() => { if (!on) change(`Text is now ${textName(id).toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text: id } })); }} style={styles.choice}>
      <View style={[styles.round, on && styles.roundOn]}><Big aria-hidden cap={1} as={{ fontSize: sizes.letters[id], lineHeight: sizes.letters[id] * 1.2 }} tone={on ? 'onAction' : 'ink'}>Aa</Big></View><Steady to={1.15}><Txt role={on ? 'bodyStrong' : 'meta'} style={styles.center}>{textName(id)}</Txt></Steady></Tap>; })}</View></Part>
    <Part title="Colors"><View accessibilityRole="radiogroup" accessibilityLabel="Colors" style={styles.marks}>{colors.map((x) => { const on = prefs.palette === x.id, p = palettes[x.id]; return <Tap key={x.id} role="radio" chosen={on} testID={`palette-${x.id}`} label={x.label} onPress={() => { if (!on) change(`Colors are now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, palette: x.id } })); }} style={styles.choice}>
      <View style={[styles.round, { backgroundColor: p.stage }, on && styles.ring]}><View style={[sizes.swatchInk, { backgroundColor: p.ink }]} /><View style={[sizes.swatchSoft, { backgroundColor: p.soft }]} /><View style={[sizes.swatchDot, { backgroundColor: p.action }]} /></View><Steady to={1.15}><Txt role={on ? 'bodyStrong' : 'meta'} style={styles.center}>{x.label}</Txt></Steady></Tap>; })}</View>
      <OnOff testID="calm" title="Less motion" sub="People hold still and pages fade" on={prefs.calm} onChange={(calm) => pref({ calm })} /></Part>
    <Part title="In a workout"><Sample />
      <View style={styles.line}><Txt role="bodyStrong" style={styles.grow}>Weights in</Txt><Words label="Weights in" testID="units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} /></View>
      <View style={styles.line}><Txt role="bodyStrong" style={styles.grow}>Rest between sets</Txt><View style={styles.num}><Num testID="rest" label="rest between sets" value={clock(prefs.rest)} unit="min" onStep={(by) => pref({ rest: Math.max(30, Math.min(180, prefs.rest + by * 15)) })} /></View></View>
      <OnOff testID="show-set-by-set" title="Last time beside the cues" sub="Every set you did, with its date" on={shows(prefs, 'set-by-set')} onChange={() => flip('set-by-set')} /><OnOff testID="spoken" title="Say cues out loud" sub="Only after you start a workout" on={prefs.spoken} onChange={(spoken) => pref({ spoken })} /></Part>
  </Main><Band><View><Opens testID="settings-today" big title="What shows on Today" sub={some ? 'Some parts are off' : 'Everything is on'} onPress={() => open('today-parts')} /><Opens testID="settings-reminders" big title="Reminders" sub={sayReminders(keepOf(s))} onPress={() => open('reminders')} /><Opens testID="settings-permissions" big title="Permissions" sub="Camera, microphone, health" onPress={() => open('permissions')} /><Opens testID="settings-membership" big title="Membership" sub={sayPlus(account.plus)} onPress={() => open('membership')} /></View>
    <View><Link testID="settings-first" label="Answer the first questions again" onPress={startFirst} />{fresh ? null : <Link testID="settings-reset" label="Put settings back to how they started" onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } }))} />}</View></Band></Flat>;
}
/** One movement as it looks in a workout with these choices. */
function Sample() {
  const { s } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), { prefs } = s, planned = todays(s)?.moves.find((m) => m.sets[0].load && picks(s, [m.id], 1).length), id = planned?.id ?? picks(s, ['goblet-squat', 'supported-row', 'bicep-curl'], 1)[0] ?? 'bicep-curl', sets: readonly SetGoal[] = planned?.sets ?? [{ reps: 10, load: 15 }, { reps: 10, load: 15 }], last = lastTime(s, id);
  return <View testID="sample" style={styles.sample}>{roomy ? null : <Pic id={id} box={narrow ? sizes.pic : sizes.miniShort} plain />}<View style={[styles.grow, styles.list]}><Txt role="bodyStrong">{nameOf(id)}</Txt><Sets id={id} sets={sets} kinds={(i) => (i ? 'plan' : 'done')} box="small" /><Txt role="meta" tone="soft" digits>{`Then rest ${clock(prefs.rest)}`}</Txt>{prefs.spoken ? <View style={styles.said}><Icon name="volume-2" tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>{movementById[id]?.cues[0]}</Txt></View> : null}{last && shows(prefs, 'set-by-set') ? <Log last id={id} date={last.date} sets={last.sets} /> : null}</View></View>;
}

/* ---------------- what shows on Today ---------------- */

const parts: readonly { id: Shown; title: string; sub: string }[] = [{ id: 'group', title: 'Your group', sub: 'Who has started, and a tap to cheer' }, { id: 'short-session', title: 'A short session', sub: 'A few minutes, any time' }, { id: 'body-week', title: 'Your week by body part', sub: 'What you worked, and what is left' }];
export function TodayParts() {
  const { s, set, home } = useForm(), { floor } = useGlance(), on = parts.filter((x) => shows(s.prefs, x.id)), flip = (part: Shown) => set((f) => ({ ...f, prefs: { ...f.prefs, hide: shows(f.prefs, part) ? [...f.prefs.hide, part] : f.prefs.hide.filter((x) => x !== part) } }));
  return <Flat testID="today-parts" floor={floor} foot={<Next testID="see-today" label="See Today" onPress={() => home('today')} />}><Main gap="wide"><Title sub="Your workout, every set and Start always show. Turn the rest on or off.">What shows on Today</Title>
    <View>{parts.map((x) => <OnOff key={x.id} testID={`show-${x.id}`} title={x.title} sub={x.sub} on={shows(s.prefs, x.id)} onChange={() => flip(x.id)} />)}</View>
    <Txt testID="mini" accessibilityLiveRegion="polite" tone="soft">{on.length ? `Below the workout: ${on.map((x) => x.title.toLowerCase()).join(', ')}.` : 'Below the workout: nothing. Today is only the workout.'}</Txt></Main></Flat>;
}

/* ---------------- what the phone lets Form use ---------------- */

/** Form can't tell whether Apple Health was shared, so it never says it was turned off. */
const say = (what: Ask, a: Answer) => (a === 'unasked' ? 'Not asked yet' : what === 'health' ? 'Asked' : a === 'on' ? 'On' : 'Off');
export function Permissions() {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), [{ asks }] = useAccount(), told = healthLines(s).length;
  return <Flat testID="permissions"><Main><Title sub="Form works without any of these. It asks for each one only when it would help.">Permissions</Title>
    <View>{ASKS.map((x) => <Opens key={x} testID={`permission-${x}`} big title={about[x].name} sub={`${say(x, asks[x])}. ${about[x].when}`} left={<View style={[styles.mark, asks[x] === 'on' && styles.roundOn]}><Icon name={about[x].icon} tone={asks[x] === 'on' ? 'onAction' : 'action'} /></View>} onPress={() => open(`ask-${x}`)} />)}</View></Main>
    <Band><View><Opens testID="health-answers" big title="Health answers" sub={told ? `${told} kept. What is hard or sore, used to pick movements that suit you` : 'Nothing is marked as hard or sore'} onPress={() => open('your-data', { pick: 'health' })} /></View><Aside tone="plain" icon="lock">You can change any of these later here, or in your phone’s own settings. Your phone has the last word.</Aside></Band></Flat>;
}
const later = ['Open the Health app on your phone', 'Tap your picture, then Apps, then Form', 'Turn on what you want to share'];
/** The reason first, then the phone's question, then a way on, whatever the answer. */
export const askPage = (what: Ask) => function AskPage({ p }: { p: Params }) {
  const form = useForm(), { back } = form, { floor } = useGlance(), styles = useStyles(), [{ asks }, keep] = useAccount(), x = about[what], [step, setStep] = useState<'why' | 'phone' | 'settings'>('why'), now = asks[what], it = what === 'health' ? 'Apple Health' : what === 'alerts' ? 'notifications' : `the ${x.name.toLowerCase()}`;
  const done = () => { back(); keep({ asks: { ...asks, [what]: 'on' } }, x.on); }, no = () => { if (what === 'health') done(); else { keep({ asks: { ...asks, [what]: 'off' } }); setStep('why'); } }, without = () => { back(); x.open(form, p); }, page = `ask-${what}`, settings = step === 'settings';
  const title = { camera: 'Use the camera?', mic: 'Use the microphone?', health: 'Read Apple Health?', alerts: 'Send you reminders?' }[what];
  if (step !== 'why') return <Flat testID={page}><Main gap="wide"><Title sub={x.why}>{title}</Title><PhoneAsks who={what === 'health' ? 'Apple Health' : 'Your phone'} asks={settings ? `Form, ${x.name}` : x.asks} yes={settings ? 'Turn on' : x.yes} no={settings ? 'Leave off' : x.no} onYes={done} onNo={no} /></Main></Flat>;
  if (now === 'on') return <Flat testID={page} floor={floor} foot={<Next testID="ask-done" label="Done" onPress={back} />}><Main gap="wide"><Title sub={x.on}>{x.name}</Title>{what === 'health' ? <Part title="Nothing there?"><Txt>You can share more in the Health app, or type numbers in.</Txt><Numbered calm of={later} /></Part> : <Points of={x.facts} />}<Link testID="ask-stop" label={`Stop using ${it}`} onPress={() => { back(); keep({ asks: { ...asks, [what]: 'off' } }, `Form no longer uses ${it}.`); }} /></Main></Flat>;
  if (now === 'off') return <Flat testID={page} floor={floor} foot={<Next testID="ask-without" label={x.go} onPress={without} />}><Main gap="wide"><Title sub={x.without}>{what === 'health' ? 'Form isn’t reading Apple Health' : 'That’s fine. It stays off'}</Title>{what === 'health' ? null : <Part title="To turn it on later"><Numbered calm of={['Open your phone’s settings', 'Tap Apps, then Form', `Turn on ${x.name}`]} /></Part>}<Button kind="quiet" small testID="ask-settings" label={what === 'health' ? 'Use Apple Health again' : 'Open phone settings'} style={styles.left} onPress={() => setStep(what === 'health' ? 'phone' : 'settings')} /></Main></Flat>;
  return <Flat testID={page} floor={floor} foot={<Next testID="ask-go" label="Continue" onPress={() => setStep('phone')} />}><Main gap="wide"><Title sub={x.why}>{title}</Title><Points of={x.facts} /><Link testID="ask-without" label={`${x.go} instead`} onPress={without} /><Txt tone="soft">Your phone asks next. You can say no and keep using Form.</Txt></Main></Flat>;
};
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, list: { gap: space.s8 }, left: { alignSelf: 'flex-start' }, center: { textAlign: 'center' as const }, marks: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s16 }, choice: { width: roomy || narrow ? '50%' : '25%', alignItems: 'center', gap: space.s4 },
  round: { ...sizes.swatch, alignItems: 'center', justifyContent: 'center', gap: space.s4, backgroundColor: c.quietDown }, roundOn: { backgroundColor: c.action }, ring: { ...sizes.ring, borderColor: c.action }, mark: { ...sizes.heart, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quietDown, flexShrink: 0 },
  line: { flexDirection: roomy || narrow ? 'column' : 'row', alignItems: roomy || narrow ? 'stretch' : 'center', gap: roomy || narrow ? space.s4 : space.s12 }, num: roomy || narrow ? {} : sizes.pace, sample: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start', paddingBottom: space.s8 }, said: { flexDirection: 'row', gap: space.s8, alignItems: 'center' },
}));
