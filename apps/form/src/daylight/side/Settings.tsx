// Settings. What can be changed is listed down one side, and the choices for it stand on the other, each one showing itself at once.
import { useState } from 'react';
import { View } from 'react-native';
import { shows } from '../../whole/areas/account/Settings';
import { useForm } from '../../whole/core/store';
import type { Part as TodayPart, Prefs } from '../../whole/core/types';
import { Slide, Tap, Toggle, Txt } from '../../whole/kit';
import { makeStyles, palettes, size, space, useLook, type PaletteId, type TextSize } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useWindowDimensions } from 'react-native';
import { Choices, Index, Says } from './Facing';
import { Flow, Line, Top, Word } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

type Page = 'rest' | 'weights' | 'text' | 'colors' | 'motion' | 'today' | 'phone';
const pages: readonly { id: Page; label: string }[] = [{ id: 'rest', label: 'Rest' }, { id: 'weights', label: 'Weights' }, { id: 'text', label: 'Text size' }, { id: 'colors', label: 'Colors' }, { id: 'motion', label: 'Voice and motion' }, { id: 'today', label: 'Today' }, { id: 'phone', label: 'Your phone' }];
const texts: readonly { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'medium', label: 'Large' }, { id: 'large', label: 'Larger' }, { id: 'largest', label: 'Largest' }], colors: readonly { id: PaletteId; label: string; sub: string }[] = [{ id: 'day', label: 'Soft', sub: 'Easy on the eyes' }, { id: 'clear', label: 'High contrast', sub: 'Darker words' }, { id: 'evening', label: 'Evening', sub: 'Warm and low' }];
const onToday: readonly { id: TodayPart; title: string }[] = [{ id: 'group', title: 'Your group' }, { id: 'short-session', title: 'A few minutes' }, { id: 'body-week', title: 'Your week by body part' }], minutes = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function Settings() {
  const { s, set, change, go, startFirst, mine } = useForm(), styles = useStyles(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), { edge } = useSeam(), { roomy } = useLook(), { prefs, profile } = s, [kept, keep] = mine<{ at: Page }>('sideSettings', { at: 'rest' }), [head, setHead] = useState(60), pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } })), flip = (part: TodayPart) => pref({ hide: shows(prefs, part) ? [...prefs.hide, part] : prefs.hide.filter((x) => x !== part) }), at = kept.at;
  const fresh = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && !prefs.hide.length && profile.units === 'lb';
  const body = at === 'rest' ? <><Says testID="rest-value" big={minutes(prefs.rest)} words="between sets" /><View style={styles.slide}><Slide testID="rest" label="Rest between sets" value={prefs.rest} min={30} max={180} step={15} say={(n) => `${minutes(n)} minutes`} onChange={(rest) => pref({ rest })} /></View></>
    : at === 'weights' ? <><Says testID="units-value" big={profile.units === 'lb' ? '25 lb' : '11 kg'} words="on each dumbbell" /><View style={styles.slide}><Choices testID="units" label="Weights in" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={[profile.units]} onPick={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} /></View></>
    : at === 'text' ? <View accessibilityRole="radiogroup" accessibilityLabel="Text size">{texts.map((x) => <Tap key={x.id} role="radio" chosen={prefs.text === x.id} testID={`text-${x.id}`} label={`${x.label} text`} onPress={() => { if (x.id !== prefs.text) change(`Text is now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text: x.id } })); }} style={[styles.sample, prefs.text === x.id && styles.on]}><Txt allowFontScaling={false} role="bodyStrong" style={roomy ? undefined : sizes.textSample[x.id]}>{x.label}</Txt></Tap>)}</View>
    : at === 'colors' ? <View accessibilityRole="radiogroup" accessibilityLabel="Colors" style={styles.gap}>{colors.map((x) => { const p = palettes[x.id], on = prefs.palette === x.id; return <Tap key={x.id} role="radio" chosen={on} testID={`palette-${x.id}`} label={`${x.label}. ${x.sub}`} onPress={() => { if (!on) change(`Colors are now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, palette: x.id } })); }} style={[styles.swatch, { backgroundColor: p.stage, borderColor: on ? p.ink : p.stage }]}><Txt role="sectionTitle" style={{ color: p.ink }}>{x.label}</Txt><Txt role="meta" style={{ color: p.ink }}>{x.sub}</Txt></Tap>; })}</View>
    : at === 'motion' ? <><Toggle testID="spoken" title="Talk me through new movements" on={prefs.spoken} onChange={(spoken) => pref({ spoken })} /><Toggle testID="calm" title="Less motion" sub="People hold still" on={prefs.calm} onChange={(calm) => pref({ calm })} /></>
    : at === 'today' ? <>{onToday.map((x) => <Toggle key={x.id} testID={`show-${x.id}`} title={x.title} on={shows(prefs, x.id)} onChange={() => flip(x.id)} />)}</>
    : <><Line first testID="to-reminders" title="Reminders" onPress={() => go('reminders')} /><Line testID="settings-permissions" title="Permissions" sub="Camera, microphone, health" onPress={() => go('permissions')} /><Line testID="ask-again" title="First questions" sub="Answer them again" onPress={startFirst} /></>;
  return <View testID="settings" style={styles.page}><Top /><Flow testID="settings-scroll"><View onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={[styles.head, { paddingHorizontal: edge }]}><Txt role="display" accessibilityRole="header">Settings</Txt></View>
    <Index parts={pages} at={at} onPick={(id) => keep({ at: id })} h={height - top - k.row - bottom - head}><View style={styles.body}>{body}</View>{fresh ? null : <Word testID="settings-reset" icon="rotate-ccw" label="Put everything back" onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } }))} />}</Index></Flow></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, head: { paddingBottom: space.s16 }, body: { paddingTop: space.s8, paddingBottom: space.s16 }, slide: { paddingTop: space.s20 }, gap: { gap: space.s8 }, sample: { minHeight: size.button, justifyContent: 'center', paddingHorizontal: space.s8, marginHorizontal: -space.s8, marginBottom: space.s2, ...sizes.setRow }, on: { backgroundColor: tone.today }, swatch: { padding: space.s12, ...sizes.choice, ...sizes.ring },
}));
