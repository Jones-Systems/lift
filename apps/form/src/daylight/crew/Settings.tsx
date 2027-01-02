// Settings. A small piece of a workout stays at the top and follows every choice, so what a switch does is seen and not explained.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { nameOf, sayAmount, sayLoad, saySet, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Part as Shown, Prefs, SetGoal } from '../../whole/core/types';
import { about, ASKS } from '../../whole/areas/account/Permissions';
import { healthLines, picks, useAccount, type Answer, type Ask } from '../../whole/areas/account/facts';
import { PhoneAsks } from '../../whole/areas/account/parts';
import { Arrive, Button, Icon, Txt } from '../../whole/kit';
import { makeStyles, palettes, size, space, useLook, type PaletteId, type TextSize } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Face, Still } from './Faces';
import { Lane } from './Lane';
import { Below, Link, Links, Paper, Part, Switch, Words } from './parts';
import { useCrew } from './people';
import { Mark, Marks, Points, Ruler, Steps, Stops, Top } from './pieces';
import { box, face, letters, round } from './tokens';

const sizesOf: { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'medium', label: 'Large' }, { id: 'large', label: 'Larger' }, { id: 'largest', label: 'Largest' }];
const colors: { id: PaletteId; label: string; sub: string }[] = [{ id: 'day', label: 'Soft', sub: 'Easy on the eyes' }, { id: 'clear', label: 'High contrast', sub: 'Darker words' }, { id: 'evening', label: 'Soft evening', sub: 'Warm and low' }];
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const readRest = (words: string) => { const [a, b] = words.split(':'), n = b === undefined ? Number(a.replace(/[^\d.]/g, '')) * (/min/.test(a) ? 60 : 1) : Number(a) * 60 + Number(b); return Number.isFinite(n) && n >= 15 && n <= 300 ? Math.round(n / 5) * 5 : null; };

export function Settings() {
  const { s, set, change, go, startFirst } = useForm(), { prefs, profile } = s, { kept, keep } = useCrew(), pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } })), off = (x: Shown) => prefs.hide.includes(x), flip = (x: Shown) => pref({ hide: off(x) ? prefs.hide.filter((y) => y !== x) : [...prefs.hide, x] });
  const same = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && !prefs.hide.length && profile.units === 'lb' && !kept.calmly;
  return <Paper testID="settings" back under={<>
    <Part title="Reading"><Stops label="Text size" testID="text" options={sizesOf} value={prefs.text} onChange={(text) => (text === prefs.text ? undefined : change(`Text is now ${sizesOf.find((x) => x.id === text)!.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text } })))} />
      <Marks label="Colors">{colors.map((x) => <Mark key={x.id} role="radio" testID={`palette-${x.id}`} title={x.label} now={x.sub} inner={<Swatch id={x.id} />} chosen={prefs.palette === x.id} onPress={() => (x.id === prefs.palette ? undefined : change(`Colors are now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, palette: x.id } })))} />)}</Marks>
      <Switch testID="calm" title="Less motion" sub="People hold still and pages fade" on={prefs.calm} onChange={(calm) => pref({ calm })} /></Part>
    <Part title="On Today"><View><Switch testID="show-group" title="Your group" sub="Below your own workout" on={!off('group')} onChange={() => flip('group')} /><Switch testID="show-short-session" title="A short session" sub="One line at the bottom" on={!off('short-session')} onChange={() => flip('short-session')} /></View></Part>
    <Links><Link icon="bell" testID="to-reminders" label="Reminders" onPress={() => go('reminders')} /><Link icon="lock" testID="settings-permissions" label="What your phone lets Form use" onPress={() => go('permissions')} /><Link icon="list-checks" testID="first-again" label="Answer the first questions again" onPress={startFirst} />
      {same ? null : <Link icon="rotate-ccw" testID="settings-reset" label="Put settings back to how they started" onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] }, areas: { ...f.areas, crew: { ...f.areas.crew, calmly: false } } }))} />}</Links></>}>
    <Top title="Settings" /><Sample />
    <Part title="Weights in"><Words label="Weights in" testID="units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} /></Part>
    <Part title="Rest between sets"><Ruler testID="rest" label="Rest between sets" value={clock(prefs.rest)} unit="min" mode="text" downOff={prefs.rest <= 15} upOff={prefs.rest >= 300} onStep={(by) => set((f) => ({ ...f, prefs: { ...f.prefs, rest: Math.min(300, Math.max(15, f.prefs.rest + by * 15)) } }))} onType={(w) => { const rest = readRest(w); if (rest) pref({ rest }); return !!rest; }} /></Part>
    <View><Switch testID="spoken" title="Say cues out loud" sub="Only after you start a workout" on={prefs.spoken} onChange={(spoken) => pref({ spoken })} /><Switch testID="show-set-by-set" title="Show last time's sets" sub="Beside the ones you log today" on={!off('set-by-set')} onChange={() => flip('set-by-set')} /><Switch testID="calmly" title="Fold the numbers away" sub="Only the movement, its cues and Log stay out" on={!!kept.calmly} onChange={(calmly) => keep({ calmly })} /></View>
  </Paper>;
}
/** A page in those colors, with words and a button on it. */
function Swatch({ id }: { id: PaletteId }) {
  const p = palettes[id], styles = useStyles();
  return <View aria-hidden style={[styles.swatch, { backgroundColor: p.stage }]}><Still><Txt style={{ ...letters, color: p.ink }}>Aa</Txt></Still><View style={[styles.pill, { backgroundColor: p.action }]} /></View>;
}
/** What a workout looks like with these choices. */
function Sample() {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), { kept } = useCrew(), { prefs, profile: { units } } = s, planned = todays(s)?.moves.find((m) => m.sets[0].load && picks(s, [m.id], 1).length), id = planned?.id ?? picks(s, ['goblet-squat', 'supported-row', 'bicep-curl'], 1)[0] ?? 'bicep-curl', now: SetGoal = planned?.sets[0] ?? { reps: 10, load: 15 }, cue = movementById[id]?.cues[0] ?? '';
  return <View testID="sample" accessible accessibilityLabel={`What a workout looks like. ${nameOf(id)}, ${saySet(now, id, units)}, then ${clock(prefs.rest)} of rest`} style={styles.sample}>
    <Lane mine groups={[3, 3, 2]} done={1} rider={<Face me of={face.lane} />} label="One set done" />
    <View style={styles.row}>{roomy ? null : <Pic id={id} box={box.now} plain playing={!prefs.calm} />}<View style={styles.grow}><Txt role="sectionTitle">{nameOf(id)}</Txt><View style={styles.cue}>{prefs.spoken ? <Icon name="volume-2" tone="action" box={size.iconSmall} /> : null}<Txt style={styles.grow}>{cue}</Txt></View></View></View>
    {prefs.hide.includes('set-by-set') ? null : <Arrive fast><Txt role="meta" tone="soft">{`Last time: ${saySet(now, id, units)}`}</Txt></Arrive>}
    {kept.calmly ? <Txt role="bodyStrong" digits>{saySet(now, id, units)}</Txt> : <View style={[styles.numbers, roomy && styles.tall]}>{[sayAmount(now), sayLoad(now, id, units), `${clock(prefs.rest)} rest`].map((x, i) => <View key={i} style={roomy ? undefined : styles.grow}><Txt role="value" digits testID={i === 1 ? 'sample-load' : undefined}>{x.split(' ')[0]}</Txt><Txt role="caption" tone="soft">{x.split(' ').slice(1).join(' ')}</Txt></View>)}</View>}
  </View>;
}
export function TodayParts() {
  const { s, set } = useForm(), flip = (x: Shown) => set((f) => ({ ...f, prefs: { ...f.prefs, hide: f.prefs.hide.includes(x) ? f.prefs.hide.filter((y) => y !== x) : [...f.prefs.hide, x] } }));
  return <Below testID="today-parts"><Txt tone="soft">Your own workout always shows.</Txt><View><Switch testID="show-group" title="Your group" sub="Below your own workout" on={!s.prefs.hide.includes('group')} onChange={() => flip('group')} /><Switch testID="show-short-session" title="A short session" sub="One line at the bottom" on={!s.prefs.hide.includes('short-session')} onChange={() => flip('short-session')} /></View></Below>;
}
export function Permissions() {
  const { s, go } = useForm(), [{ asks }] = useAccount(), told = healthLines(s).length;
  return <Paper testID="permissions" back><Top title="What your phone lets Form use" sub="Form works without any of these, and asks only when one would help." />
    <Marks label="Permissions">{ASKS.map((x) => <Mark key={x} wide testID={`permission-${x}`} icon={about[x].icon} tone={asks[x] === 'on' ? 'leaf' : 'sand'} title={about[x].name} now={asks[x] === 'unasked' ? 'Not asked yet' : x === 'health' ? 'Asked' : asks[x] === 'on' ? 'On' : 'Off'} onPress={() => go(`ask-${x}`)} />)}</Marks>
    <Links><Link icon="heart" testID="health-answers" label={told ? `See your ${told === 1 ? 'health answer' : `${told} health answers`}` : 'No health answers kept'} onPress={() => go('your-data', { pick: 'health' })} /></Links></Paper>;
}
/** The reason first, then the phone's own question, then a good way on whatever the answer. */
export const askFor = (what: Ask) => function AskFor({ p }: { p: Params }) {
  const form = useForm(), { back } = form, [{ asks }, keep] = useAccount(), x = about[what], [step, setStep] = useState<'why' | 'phone' | 'settings'>('why'), now = asks[what], health = what === 'health', name = health ? 'Apple Health' : what === 'alerts' ? 'notifications' : `the ${x.name.toLowerCase()}`;
  const put = (a: Answer, words?: string) => keep({ asks: { ...asks, [what]: a } }, words), done = () => { back(); put('on', x.on); }, without = () => { back(); x.open(form, p); }, plain = (t: string) => t.replace(/’/g, "'");
  if (step !== 'why') return <Below testID={`ask-${what}`}><Txt>{plain(x.why)}</Txt><PhoneAsks who={health ? 'Apple Health' : 'Your phone'} asks={step === 'settings' ? `Form, ${x.name}` : x.asks} yes={step === 'settings' ? 'Turn on' : x.yes} no={step === 'settings' ? 'Leave off' : x.no} onYes={done} onNo={() => { if (health) done(); else { put('off'); setStep('why'); } }} /></Below>;
  if (now === 'on') return <Below testID={`ask-${what}`} footer={<Button label="Done" testID="ask-done" onPress={back} />}><Txt role="bodyStrong">{plain(x.on)}</Txt>{health ? <><Txt tone="soft">Nothing there? You can share more on your phone.</Txt><Steps list={['Open the Health app', 'Tap your picture, then Apps, then Form', 'Turn on what you want to share']} /></> : <Points list={x.facts.map(plain)} />}<Links><Link testID="ask-stop" label={`Stop using ${name}`} onPress={() => { back(); put('off', `Form no longer uses ${name}.`); }} /></Links></Below>;
  if (now === 'off') return <Below testID={`ask-${what}`} footer={<Button testID="ask-without" label={plain(x.go)} onPress={without} />}><View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{health ? "Form isn't reading Apple Health" : "That's fine. It stays off"}</Txt><Txt>{plain(x.without)}</Txt></View>{health ? null : <Part title="To turn it on later"><Steps list={["Open your phone's settings", 'Tap Apps, then Form', `Turn on ${x.name}`]} /></Part>}<Links><Link testID="ask-settings" label={health ? 'Use Apple Health again' : 'Turn it on now'} onPress={() => setStep(health ? 'phone' : 'settings')} /></Links></Below>;
  return <Below testID={`ask-${what}`} footer={<Button testID="ask-go" label="Continue" onPress={() => setStep('phone')} />}><Txt>{plain(x.why)}</Txt><Points list={x.facts.map(plain)} /><Txt tone="soft">Your phone asks next, and you can say no.</Txt><Links><Link testID="ask-without" label={plain(x.go)} onPress={without} /></Links></Below>;
};
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, sample: { backgroundColor: c.stage, borderRadius: round.card, padding: space.s16, gap: space.s8 }, cue: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, numbers: { flexDirection: 'row', gap: space.s12 }, tall: { flexDirection: 'column' },
  swatch: { width: face.mark, height: face.mark, alignItems: 'center', justifyContent: 'center', gap: space.s4 }, pill: { width: space.s24, height: space.s8, borderRadius: space.s4 },
}));
