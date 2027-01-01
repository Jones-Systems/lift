// More, membership, settings, permissions, help, and when things go wrong.
import { useForm } from '../../core/store';
import type { Screens } from '../../core/screen';
import type { PaletteId, TextSize } from '../../look';
import { bodyCredit, figureCredit } from '../../person';
import { Button, Note, Page, Row, Rows, Section, Segments, Slide, Stack, Toggle, Txt } from '../../kit';

function More() {
  const { go } = useForm();
  return <Page testID="more" title="More">
    <Rows><Row icon="dumbbell" testID="more-library" title="Movements" sub="Find one, learn it, add it to today" onPress={() => go('library')} /><Row icon="book-open" testID="more-learn" title="Learn" sub="Short reads and practice" onPress={() => go('learn')} /></Rows>
    <Rows><Row icon="message-circle" testID="more-about" title="About you" sub="What you've told Coach" onPress={() => go('about-you')} /><Row icon="heart" testID="more-body" title="Body and health" sub="Sore, unwell, health numbers" onPress={() => go('body')} /><Row icon="zap" testID="more-snacks" title="Short sessions" sub="Three to five minutes" onPress={() => go('snacks')} /><Row icon="bell" title="Reminders" onPress={() => go('reminders')} /></Rows>
    <Rows><Row icon="star" title="Membership" onPress={() => go('membership')} /><Row icon="settings" testID="more-settings" title="Settings" onPress={() => go('settings')} /><Row icon="circle-question-mark" title="Help" onPress={() => go('help')} /></Rows>
  </Page>;
}
const palettes: { id: PaletteId; label: string }[] = [{ id: 'day', label: 'Soft' }, { id: 'clear', label: 'High contrast' }];
const texts: { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'large', label: 'Large' }, { id: 'largest', label: 'Largest' }];
function Settings() {
  const { s, set, go, startFirst } = useForm(), { prefs, profile } = s, pref = (patch: Partial<typeof prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } }));
  return <Page testID="settings" title="Settings">
    <Section title="Reading"><Stack gap="s16"><Segments label="Text size" testID="text" options={texts} value={prefs.text} onChange={(text) => pref({ text })} /><Segments label="Colors" testID="palette" options={palettes} value={prefs.palette} onChange={(palette) => pref({ palette })} /></Stack></Section>
    <Section title="Workouts"><Rows><Toggle title="Less motion" sub="People hold still and screens fade" on={prefs.calm} onChange={(calm) => pref({ calm })} testID="calm" /><Toggle title="Speak cues" sub="Only after you start a workout" on={prefs.spoken} onChange={(spoken) => pref({ spoken })} /></Rows>
      <Txt role="bodyStrong">{`Rest between sets: ${prefs.rest} seconds`}</Txt><Slide label="Rest between sets" value={prefs.rest} min={30} max={180} step={15} say={(v) => `${v} seconds`} onChange={(rest) => pref({ rest })} />
      <Segments label="Weights in" testID="units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} /></Section>
    <Rows><Row icon="lock" title="Permissions" sub="Camera, microphone, health" onPress={() => go('permissions')} /><Row icon="rotate-ccw" title="Set up again" sub="Answer the first questions once more" onPress={startFirst} /></Rows>
  </Page>;
}
function Membership() {
  const { go } = useForm();
  return <Page testID="membership" title="Membership"><Note icon="check" title="Form Plus">Sample membership. Renews Feb 1. Cancel any time in your phone's settings.</Note><Section title="Yours without paying"><Txt>Your plan, logging, every past workout, and every safety screen stay free.</Txt></Section><Rows><Row icon="circle-question-mark" title="Billing help" onPress={() => go('help')} /></Rows></Page>;
}
function Permissions() {
  const { mine } = useForm(), [p, keep] = mine('account', { camera: false, mic: false, health: false });
  return <Page testID="permissions" title="Permissions"><Txt tone="soft">Form works without any of these. Turn on only what you want.</Txt><Rows><Toggle title="Camera" sub="Checks your alignment. Video stays on your phone." on={p.camera} onChange={(camera) => keep({ camera })} /><Toggle title="Microphone" sub="Lets you talk to Coach" on={p.mic} onChange={(mic) => keep({ mic })} /><Toggle title="Apple Health" sub="Reads sleep and heart rate" on={p.health} onChange={(health) => keep({ health })} /></Rows></Page>;
}
function Help() {
  const { go, coach } = useForm();
  return <Page testID="help" title="Help"><Rows><Row icon="message-circle" title="Ask Coach" sub="About your plan or a movement" onPress={() => coach(true)} /><Row icon="wifi-off" title="Something isn't working" onPress={() => go('trouble')} /><Row icon="shield-check" tone="stop" title="When to get medical help" onPress={() => go('get-help')} /></Rows><Section title="About"><Txt role="meta" tone="soft">{bodyCredit}</Txt><Txt role="meta" tone="soft">{figureCredit}</Txt></Section></Page>;
}
function Trouble() {
  const { say } = useForm();
  return <Page testID="trouble" title="Something isn't working"><Note icon="wifi-off" title="You're offline (sample)">Your workout still works. Sets are kept on this phone and sent when you're back online.</Note><Button kind="quiet" icon="rotate-cw" label="Try again" onPress={() => say('Still offline. Nothing is lost.')} /></Page>;
}
export const screens: Screens = {
  more: { title: 'More', Component: More, place: 'tab' }, settings: { title: 'Settings', Component: Settings, place: 'page', tab: 'more' }, membership: { title: 'Membership', Component: Membership, place: 'page', tab: 'more' },
  permissions: { title: 'Permissions', Component: Permissions, place: 'page', tab: 'more' }, help: { title: 'Help', Component: Help, place: 'page', tab: 'more' }, trouble: { title: 'Trouble', Component: Trouble, place: 'page', tab: 'more' },
};
