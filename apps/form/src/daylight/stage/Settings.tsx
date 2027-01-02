// Settings. The stage is the preview: the person, the words on it and the colors follow every choice the moment it is made.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { picks } from '../../whole/areas/account/facts';
import { shows, textName } from '../../whole/areas/account/Settings';
import { nameOf, sayLoad, saySet, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Part as Shown, Prefs, SetGoal } from '../../whole/core/types';
import { Button, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, palettes, size, space, useLook, type PaletteId, type TextSize } from '../../whole/look';
import { Doors, Flip } from './bits';
import { Board, Part } from './Board';
import { Words } from './parts';
import type { Scene } from './scene';
import { sizes } from './tokens';

const texts: readonly TextSize[] = ['standard', 'medium', 'large', 'largest'];
const colors: readonly { id: PaletteId; label: string }[] = [{ id: 'day', label: 'Soft' }, { id: 'clear', label: 'High contrast' }, { id: 'evening', label: 'Evening' }];
const sayRest = (sec: number) => (sec < 60 ? `${sec} seconds` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : `${sec / 60} ${sec === 60 ? 'minute' : 'minutes'}`), clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
type About = 'read' | 'workout';
export function Settings({ p }: { p: Params }) {
  const { s, set, change, go, startFirst } = useForm(), { prefs, profile } = s, styles = useStyles(), { roomy } = useLook(), [about, setAbout] = useState<About>(p.about === 'workout' ? 'workout' : 'read'), [rest, setRest] = useState(false), pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } })), flip = (part: Shown) => pref({ hide: shows(prefs, part) ? [...prefs.hide, part] : prefs.hide.filter((x) => x !== part) });
  const planned = todays(s)?.moves.find((m) => m.sets[0].load && picks(s, [m.id], 1).length), id = planned?.id ?? picks(s, ['goblet-squat', 'supported-row', 'bicep-curl'], 1)[0] ?? 'bicep-curl', now: SetGoal = planned?.sets[0] ?? { reps: 10, load: 15 }, cue = movementById[id]?.cues[0] ?? '';
  const fresh = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && !prefs.hide.length && profile.units === 'lb';
  const scene: Scene = about === 'read' ? { id, title: nameOf(id), line: prefs.calm ? 'Holds still' : saySet(now, id, profile.units), pose: prefs.calm ? 'settles' : 'plays' } : rest ? { id, number: true, title: clock(prefs.rest), line: 'of rest after each set', pose: 'settles' } : { id, number: true, title: sayLoad(now, id, profile.units), line: prefs.spoken ? `Said out loud: ${cue}` : shows(prefs, 'cue-corner') ? cue : nameOf(id) };
  return <Board testID="settings" start="half" title="Settings" scene={scene} under={<View style={styles.pad}><Words<About> label="What to change" testID="about" options={[{ id: 'read', label: 'Reading' }, { id: 'workout', label: 'In a workout' }]} value={about} onChange={setAbout} /></View>}>
    {about === 'read' ? <>
      <Letters />
      <Part title="Colors"><View accessibilityRole="radiogroup" accessibilityLabel="Colors" style={[styles.letters, roomy && styles.pile]}>{colors.map((x) => { const on = prefs.palette === x.id; return <Tap key={x.id} role="radio" testID={`palette-${x.id}`} chosen={on} label={`${x.label} colors`} onPress={() => { if (!on) change(`Colors are now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, palette: x.id } })); }} style={[styles.letter, roomy && styles.across]}><Swatch id={x.id} on={on} /><Txt role={roomy ? 'bodyStrong' : 'meta'} tone={on ? 'ink' : 'soft'}>{x.label}</Txt></Tap>; })}</View></Part>
      <Flip testID="calm" title="Less motion" sub="People hold still and screens fade" on={prefs.calm} onChange={(calm) => pref({ calm })} />
    </> : <>
      <Part title="Weights in"><Words label="Weights in" testID="units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => { setRest(false); set((f) => ({ ...f, profile: { ...f.profile, units } })); }} /></Part>
      <Part title={`Rest, ${sayRest(prefs.rest)}`} testID="rest-value"><Slide testID="rest" label="Rest between sets" value={prefs.rest} min={30} max={180} step={15} say={sayRest} onChange={(x) => { setRest(true); pref({ rest: x }); }} /></Part>
      <View><Flip testID="spoken" title="Say cues out loud" sub="Only after you start a workout" on={prefs.spoken} onChange={(spoken) => { setRest(false); pref({ spoken }); }} /><Flip testID="show-cue-corner" title="Show a cue beside the person" on={shows(prefs, 'cue-corner')} onChange={() => { setRest(false); flip('cue-corner'); }} /><Flip testID="show-set-by-set" title="Show last time’s sets" sub="With the date, above the weight you pick" on={shows(prefs, 'set-by-set')} onChange={() => flip('set-by-set')} /></View>
    </>}
    <Doors list={[{ id: 'settings-today', title: 'What shows on Now', sub: (['group', 'short-session', 'body-week'] as const).some((x) => !shows(prefs, x)) ? 'Some parts are off' : 'Everything is on', onPress: () => go('today-parts') }, { id: 'settings-reminders', title: 'Reminders', sub: 'Pick the time, or none', onPress: () => go('reminders') }, { id: 'settings-permissions', title: 'Permissions', sub: 'Camera, microphone, health', onPress: () => go('permissions') }, { id: 'settings-first', title: 'The first questions', sub: 'Answer them again', onPress: startFirst }]} />
    <Button kind="quiet" small testID="settings-reset" label="Put it all back" spoken="Put settings back to how they started" disabled={fresh} onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } }))} />
  </Board>;
}
/** Four sizes of the same two letters. The whole app follows at once. */
export function Letters({ label = 'Text size' }: { label?: string }) {
  const { s, change } = useForm(), styles = useStyles(), { roomy } = useLook(), now = s.prefs.text;
  return <Part title={label}><View accessibilityRole="radiogroup" accessibilityLabel="Text size" style={styles.letters}>{texts.map((x) => <Tap key={x} role="radio" testID={`text-${x}`} chosen={now === x} label={`${textName(x)} text`} onPress={() => { if (x !== now) change(`Text is now ${textName(x).toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text: x } })); }} style={styles.letter}><Txt aria-hidden allowFontScaling={false} tone={now === x ? 'action' : 'ink'} style={sizes.letters[x]}>Aa</Txt><View style={[styles.mark, now === x && styles.markOn]} />{roomy ? null : <Txt role="meta" tone={now === x ? 'ink' : 'soft'}>{textName(x)}</Txt>}</Tap>)}</View></Part>;
}
/** The ground, the words and the button of those colors. */
function Swatch({ id, on }: { id: PaletteId; on: boolean }) { const p = palettes[id], styles = useStyles(), { c } = useLook(); return <View aria-hidden style={[styles.swatch, { backgroundColor: p.stage, borderColor: on ? c.action : p.stage }]}><View style={[styles.dot, { backgroundColor: p.action }]} /><View style={[styles.dot, { backgroundColor: p.ink }]} /></View>; }

const parts: readonly { id: Shown; title: string; sub: string }[] = [{ id: 'group', title: 'Your group', sub: 'Who has started, and a tap to cheer' }, { id: 'short-session', title: 'A short session', sub: 'A few minutes, any time' }, { id: 'body-week', title: 'Your week by body part', sub: 'What you worked, and what is left' }];
export function TodayParts(_: { p: Params }) {
  const { s, set, go } = useForm(), { prefs } = s, w = todays(s), id = w?.moves[0]?.id ?? picks(s, ['goblet-squat', 'sit-to-stand'], 1)[0] ?? 'calf-raise', on = parts.filter((x) => shows(prefs, x.id));
  return <Board testID="today-parts" start="half" title="What shows on Now" line="Your workout, the week and Start always show." scene={{ id, title: w?.name ?? 'Your next workout', line: on.length ? `With ${on.map((x) => x.title.toLowerCase()).join(', ')}` : 'And nothing else' }} foot={<Button kind="quiet" testID="see-now" label="See it" onPress={() => go('today')} />}>
    <View>{parts.map((x) => <Flip key={x.id} testID={`show-${x.id}`} title={x.title} sub={x.sub} on={shows(prefs, x.id)} onChange={() => set((f) => ({ ...f, prefs: { ...f.prefs, hide: shows(f.prefs, x.id) ? [...f.prefs.hide, x.id] : f.prefs.hide.filter((y) => y !== x.id) } }))} />)}</View></Board>;
}
const useStyles = makeStyles(({ c }) => ({
  pad: { marginHorizontal: size.gutter }, letters: { flexDirection: 'row' }, letter: { flex: 1, alignItems: 'center', gap: space.s4, minHeight: size.target }, pile: { flexDirection: 'column', gap: space.s8 }, across: { flexDirection: 'row', gap: space.s16, alignSelf: 'stretch' }, mark: { ...sizes.mark }, markOn: { backgroundColor: c.action },
  swatch: { ...sizes.swatch, ...sizes.swatchOn, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, dot: { ...sizes.swatchDot },
}));
