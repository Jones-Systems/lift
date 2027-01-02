// Settings. The rest between sets stands there in huge numbers and slides; the size of the words shows itself in four letters. Every
// choice changes the app right away.
import { View } from 'react-native';
import { shows } from '../../whole/areas/account/Settings';
import { useForm } from '../../whole/core/store';
import type { Params, Part, Prefs } from '../../whole/core/types';
import { Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook, type TextSize } from '../../whole/look';
import { wash } from '../shared/tokens';
import { Band, Scroll } from './alive';
import { Flip, Lead } from './Lead';
import { Line } from './Lines';
import { big, gutter, sizes } from './tokens';
import { Big, Choose, Head, Pad, Word } from './words';

const TEXTS: readonly { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'medium', label: 'Large' }, { id: 'large', label: 'Larger' }, { id: 'largest', label: 'Largest' }];
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, sayRest = (sec: number) => (sec < 60 ? `${sec} seconds` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : `${sec / 60} ${sec === 60 ? 'minute' : 'minutes'}`);
export function Settings(_: { p: Params }) {
  const { s, set, change, go, startFirst } = useForm(), { prefs, profile } = s, styles = useStyles(), { short } = useLook(), pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } })), flip = (part: Part) => pref({ hide: shows(prefs, part) ? [...prefs.hide, part] : prefs.hide.filter((x) => x !== part) });
  return <Scroll testID="settings"><Lead tone="dawn" title="Settings" />
    <Band id="rest" tone="dawn" first><View style={styles.rest}><Txt role="bodyStrong">Rest between sets</Txt><View testID="rest-value" accessible accessibilityLabel={sayRest(prefs.rest)} style={styles.base}><Big as={short ? big.large : big.hero} cap={1}>{clock(prefs.rest)}</Big><Txt role="sectionTitle">{prefs.rest < 60 ? 'seconds' : 'minutes'}</Txt></View><Slide testID="rest" label="Rest between sets" value={prefs.rest} min={30} max={180} step={15} say={sayRest} onChange={(rest) => pref({ rest })} /></View></Band>
    <Band id="during" first><Pad tight><Head>During a workout</Head><Choose testID="units" label="Weights in" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} /><View><Flip testID="spoken" title="Talk me through new movements" sub="Before the first set" on={prefs.spoken} onChange={(spoken) => pref({ spoken })} /></View></Pad></Band>
    <Band id="reading" tone="leaf"><View style={styles.reading}><View style={styles.inset}><Head>Size of the words</Head></View><View accessibilityRole="radiogroup" accessibilityLabel="Size of the words" style={styles.texts}>{TEXTS.map((x, i) => { const on = prefs.text === x.id; return <Tap key={x.id} role="radio" chosen={on} testID={`text-${x.id}`} label={`${x.label} words`} onPress={() => { if (!on) change(`Words are now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text: x.id } })); }} style={[styles.text, on && styles.textOn]}><View style={styles.letters}><Big as={big.unit + i * space.s8} cap={1} tone={on ? 'onAction' : 'ink'}>Aa</Big></View><Txt role="caption" tone={on ? 'onAction' : 'ink'} maxFontSizeMultiplier={1.1}>{x.label}</Txt></Tap>; })}</View>
      <View style={styles.inset}><Flip testID="calm" title="Less motion" sub="People hold still, and numbers don’t count up" on={prefs.calm} onChange={(calm) => pref({ calm })} /></View></View></Band>
    <Band id="today"><Pad tight><Head>What shows on Today</Head><View><Flip testID="show-body-week" title="Sets this week" on={shows(prefs, 'body-week')} onChange={() => flip('body-week')} /><Flip testID="show-group" title="Your group" on={shows(prefs, 'group')} onChange={() => flip('group')} /><Flip testID="show-short-session" title="A few minutes" on={shows(prefs, 'short-session')} onChange={() => flip('short-session')} /></View></Pad></Band>
    <Band id="more" tone="aqua"><Pad tight><View><Line testID="settings-reminders" icon="bell" title="Reminders" onPress={() => go('reminders')} /><Line testID="settings-permissions" icon="lock" title="Camera, microphone and health" onPress={() => go('permissions')} /></View>
      <View><Word testID="first-again" icon="repeat" label="Answer the first questions again" onPress={startFirst} /><Word testID="settings-reset" icon="undo-2" label="Put these back to how they started" onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } }))} /></View></Pad></Band>
  </Scroll>;
}
const useStyles = makeStyles(({ c }) => ({
  rest: { paddingHorizontal: gutter, paddingBottom: space.s16 }, base: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s12 }, reading: { paddingTop: space.s20, paddingBottom: space.s8, gap: space.s12 }, inset: { paddingHorizontal: gutter },
  texts: { flexDirection: 'row', backgroundColor: wash.leafDeep }, text: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: space.s12 }, textOn: { backgroundColor: c.action }, letters: { height: sizes.letters.height, justifyContent: 'flex-end' },
}));
