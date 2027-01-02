// Settings. Every choice shows what it does right away: the page itself changes, and a small piece of a workout follows along.
import { useRef } from 'react';
import { View, type ScrollView } from 'react-native';
import { movementById } from '../../../movements/data/movements';
import { nameOf, sayAmount, sayLoad, saySet, todays } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Part, Prefs, SetGoal } from '../../core/types';
import { Arrive, Button, Icon, Page, Row, Rows, Section, Segments, Slide, Stack, Tap, Toggle, Txt, type IconName } from '../../kit';
import { makeStyles, palettes, size, space, useLook, type PaletteId, type TextSize } from '../../look';
import { Pic } from '../../person';
import { picks } from './facts';
import { useSpot } from '../../place';
import { Calm } from './parts';
import { sizes } from './tokens';

const texts: { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'medium', label: 'Large' }, { id: 'large', label: 'Larger' }, { id: 'largest', label: 'Largest' }];
/** The size in a word, for other pages. */
export const textName = (id: TextSize) => texts.find((x) => x.id === id)!.label;
const colors: { id: PaletteId; label: string; sub: string }[] = [{ id: 'day', label: 'Soft', sub: 'Easy on the eyes' }, { id: 'clear', label: 'High contrast', sub: 'Darker words' }, { id: 'evening', label: 'Soft evening', sub: 'Warm and low' }];
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const sayRest = (sec: number) => (sec < 60 ? `${sec} seconds` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : `${sec / 60} ${sec === 60 ? 'minute' : 'minutes'}`);
export const shows = (prefs: Pick<Prefs, 'hide'>, part: Part) => !prefs.hide.includes(part);

export function Settings() {
  const { s, set, change, go, startFirst } = useForm(), { prefs, profile } = s, styles = useStyles(), { roomy, narrow } = useLook(), tight = roomy && narrow, pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } }));
  const flip = (part: Part) => pref({ hide: shows(prefs, part) ? [...prefs.hide, part] : prefs.hide.filter((x) => x !== part) });
  const fresh = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && !prefs.hide.length && profile.units === 'lb';
  // Bigger words push the page down, so bring the size buttons back to the top, where the change was made.
  const page = useRef<ScrollView>(null), sizesAt = useRef<View>(null), resized = useRef(false), { top } = useSpot();
  const choose = (x: (typeof texts)[number]) => { if (x.id === prefs.text) return; resized.current = true; change(`Text is now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text: x.id } })); };
  const settle = () => { const inner = (page.current as unknown as { getInnerViewRef?: () => unknown } | null)?.getInnerViewRef?.(); if (!resized.current || !inner) return; resized.current = false; sizesAt.current?.measureLayout?.(inner as never, (_x, y) => page.current?.scrollTo({ y: Math.max(0, y - top - space.s16), animated: false })); };
  return <Page testID="settings" title="Settings" scroller={page}>
    <Section title="During a workout">
      <Sample />
      <Segments label="Weights in" testID="units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} />
      <View style={styles.rest}><View style={styles.pair}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>Rest between sets</Txt><Txt role="bodyStrong" tone="action" digits testID="rest-value">{sayRest(prefs.rest)}</Txt></View>
        <Slide testID="rest" label="Rest between sets" value={prefs.rest} min={30} max={180} step={15} say={sayRest} onChange={(rest) => pref({ rest })} /></View>
      <Rows>
        <Toggle testID="spoken" title="Talk me through new movements" sub="By itself, before the first set" on={prefs.spoken} onChange={(spoken) => pref({ spoken })} />
        <Toggle testID="show-set-by-set" title="Show last time’s sets" sub="Above the weight you pick" on={shows(prefs, 'set-by-set')} onChange={() => flip('set-by-set')} />
        <Toggle testID="show-cue-corner" title="Show a cue beside the person" on={shows(prefs, 'cue-corner')} onChange={() => flip('cue-corner')} />
      </Rows>
    </Section>
    <Section title="Reading and motion">
      <View ref={sizesAt} onLayout={settle} accessibilityRole="radiogroup" accessibilityLabel="Text size" style={[styles.choices, styles.pairs]}>{texts.map((x) => <Choice key={x.id} half testID={`text-${x.id}`} label={`${x.label} text`} on={prefs.text === x.id} onPress={() => choose(x)}>
        <Txt aria-hidden allowFontScaling={false} style={[styles.letters, sizes.letters[x.id]]}>Aa</Txt><Txt role="meta" style={styles.center}>{x.label}</Txt></Choice>)}</View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Colors" style={styles.choices}>{colors.map((x) => <Choice key={x.id} testID={`palette-${x.id}`} label={`${x.label}. ${x.sub}`} on={prefs.palette === x.id} onPress={() => change(`Colors are now ${x.label.toLowerCase()}.`, (f) => (f.prefs.palette === x.id ? f : { ...f, prefs: { ...f.prefs, palette: x.id } }))}>
        <Swatch id={x.id} /><Txt role="bodyStrong" style={styles.center}>{x.label}</Txt><Txt role="caption" tone="soft" style={styles.center}>{x.sub}</Txt></Choice>)}</View>
      <Rows><Toggle testID="calm" title="Less motion" sub="People hold still and screens fade" on={prefs.calm} onChange={(calm) => pref({ calm })} /></Rows>
    </Section>
    {/* On the smallest phones the largest words need the room the pictures take. */}
    <Rows>
      <Row icon={tight ? undefined : 'house'} testID="settings-today" title="What shows on Today" sub={(['group', 'short-session', 'body-week'] as const).some((x) => !shows(prefs, x)) ? 'Some parts are off' : 'Everything is on'} onPress={() => go('today-parts')} />
      <Row icon={tight ? undefined : 'bell'} title="Reminders" sub="Pick the time, or none" onPress={() => go('reminders')} />
      <Row icon={tight ? undefined : 'lock'} testID="settings-permissions" title="Permissions" sub="Camera, microphone, health" onPress={() => go('permissions')} />
    </Rows>
    <Stack gap="s4">
      <Button kind="plain" small testID="settings-reset" label="Put settings back to how they started" disabled={fresh} onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } }))} />
      <Button kind="plain" small label="Answer the first questions again" onPress={startFirst} />
    </Stack>
  </Page>;
}
/** One choice that shows itself. */
function Choice({ on, label, onPress, children, testID, half }: { on: boolean; /** Two to a row when four don't fit. */ half?: boolean; label: string; onPress: () => void; children: React.ReactNode; testID: string }) {
  const styles = useStyles();
  return <Tap role="radio" testID={testID} label={label} chosen={on} onPress={onPress} style={[styles.choice, half && styles.half, on && styles.choiceOn]}>{children}</Tap>;
}
/** Words on a page in those colors. */
function Swatch({ id }: { id: PaletteId }) {
  const p = palettes[id], styles = useStyles();
  return <View aria-hidden style={[styles.swatch, { backgroundColor: p.stage }]}><View style={[styles.bar, { backgroundColor: p.ink }]} /><View style={[styles.barShort, { backgroundColor: p.soft }]} /><View style={[styles.pill, { backgroundColor: p.action }]} /></View>;
}

/** A small piece of a workout that follows every choice on this page. */
function Sample() {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), { prefs, profile: { units } } = s;
  const planned = todays(s)?.moves.find((m) => m.sets[0].load && picks(s, [m.id], 1).length), id = planned?.id ?? picks(s, ['goblet-squat', 'supported-row', 'bicep-curl'], 1)[0] ?? 'bicep-curl', now: SetGoal = planned?.sets[0] ?? { reps: 10, load: 15 }, cue = movementById[id]?.cues[0] ?? '', load = sayLoad(now, id, units);
  return <Calm testID="sample"><View accessible accessibilityLabel={`What a workout looks like. ${nameOf(id)}, ${saySet(now, id, units)}, then ${sayRest(prefs.rest)} of rest`} style={styles.sample}>
    <View style={styles.pair}><View style={styles.grow}><Txt role="caption" tone="soft">What a workout looks like</Txt><Txt role="sectionTitle">{nameOf(id)}</Txt></View>{roomy ? null : <Pic id={id} box={84} plain />}</View>
    {shows(prefs, 'cue-corner') ? <Arrive fast style={styles.cue}><Icon name={prefs.spoken ? 'volume-2' : 'message-square-text'} tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>{prefs.spoken ? `Coach talks you through it. ${cue}` : cue}</Txt></Arrive> : prefs.spoken ? <Arrive fast style={styles.cue}><Icon name="volume-2" tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>Coach talks you through it</Txt></Arrive> : null}
    {shows(prefs, 'set-by-set') ? <Arrive fast><Txt role="meta" tone="soft">{`Last time: ${saySet(now, id, units)}`}</Txt></Arrive> : null}
    <View style={styles.numbers}><View style={styles.number}><Txt role="value" digits>{sayAmount(now).split(' ')[0]}</Txt><Txt role="caption" tone="soft">{sayAmount(now).split(' ').slice(1).join(' ')}</Txt></View><View style={styles.number}><Txt role="value" digits testID="sample-load">{load.split(' ')[0]}</Txt><Txt role="caption" tone="soft">{load.split(' ').slice(1).join(' ')}</Txt></View><View style={styles.number}><Txt role="value" digits>{clock(prefs.rest)}</Txt><Txt role="caption" tone="soft">rest after</Txt></View></View>
    <View aria-hidden style={styles.restTrack}><View style={[styles.restFill, { width: `${(prefs.rest / 180) * 100}%` }]} /></View>
  </View></Calm>;
}

/* ---------------- what shows on Today ---------------- */

const parts: { id: Part; title: string; sub: string; icon: IconName }[] = [
  { id: 'group', title: 'Your group', sub: 'Who has started, and a tap to cheer', icon: 'users-round' }, { id: 'short-session', title: 'A short session', sub: 'A few minutes, any time', icon: 'zap' }, { id: 'body-week', title: 'Your week by body part', sub: 'What you worked, and what is left', icon: 'person-standing' },
];
export function TodayParts() {
  const { s, set, go } = useForm(), { prefs } = s, styles = useStyles(), w = todays(s);
  const flip = (part: Part) => set((f) => ({ ...f, prefs: { ...f.prefs, hide: shows(f.prefs, part) ? [...f.prefs.hide, part] : f.prefs.hide.filter((x) => x !== part) } }));
  return <Page testID="today-parts" title="What shows on Today">
    <Txt tone="soft">Your workout, the week and Start always show. Turn the rest on or off.</Txt>
    <View testID="mini" accessible accessibilityLabel={`Today would show your workout${parts.filter((x) => shows(prefs, x.id)).map((x) => `, ${x.title.toLowerCase()}`).join('')}`} style={styles.mini}>
      <View style={styles.miniTop}><Txt role="bodyStrong" numberOfLines={1}>{w?.name ?? 'Your next workout'}</Txt><View style={styles.miniStart}><Txt role="caption" tone="onAction">Start</Txt></View></View>
      <View style={styles.miniBody}><View style={styles.miniRow}><Icon name="dumbbell" tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>What you’ll do</Txt></View>
        {parts.filter((x) => shows(prefs, x.id)).map((x) => <Arrive key={x.id} rise={-8} style={styles.miniRow}><Icon name={x.icon} tone="action" box={size.iconSmall} /><Txt role="meta" style={styles.grow}>{x.title}</Txt></Arrive>)}</View>
    </View>
    <Rows>{parts.map((x) => <Toggle key={x.id} testID={`show-${x.id}`} title={x.title} sub={x.sub} on={shows(prefs, x.id)} onChange={() => flip(x.id)} />)}</Rows>
    <Button kind="quiet" label="See Today" onPress={() => go('today')} />
  </Page>;
}
const useStyles = makeStyles(({ c, roomy, narrow, scale }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' }, pair: { flexDirection: 'row', alignItems: 'center', gap: space.s12, flexWrap: roomy ? 'wrap' : 'nowrap' }, rest: { gap: space.s4 },
  choices: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, pairs: !roomy && (narrow || scale > 1) ? { flexWrap: 'wrap' } : {}, half: !roomy && (narrow || scale > 1) ? { flex: undefined, flexGrow: 1, ...sizes.half } : {},
  choice: { flex: roomy ? undefined : 1, alignItems: 'center', gap: space.s4, padding: space.s12, borderRadius: size.card, backgroundColor: c.panel, ...sizes.choice, borderColor: c.line }, choiceOn: { borderColor: c.action, backgroundColor: c.chosen }, letters: { textAlign: 'center' },
  swatch: { alignSelf: 'stretch', ...sizes.swatch, paddingHorizontal: space.s12, justifyContent: 'center', gap: space.s4, marginBottom: space.s4 }, bar: { ...sizes.restBar, ...sizes.words }, barShort: { ...sizes.restBar, ...sizes.fewer }, pill: { position: 'absolute', right: space.s12, ...sizes.dot },
  sample: { gap: space.s12 }, cue: { flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.panel, borderRadius: size.small, padding: space.s12 }, numbers: { flexDirection: roomy ? 'column' : 'row', gap: space.s8 }, number: roomy ? { flexDirection: 'row', alignItems: 'baseline', gap: space.s8 } : scale > 1 ? { flexGrow: 1 } : { flex: 1, minWidth: 0 },
  restTrack: { ...sizes.restBar, backgroundColor: c.stageDeep, overflow: 'hidden' }, restFill: { height: '100%', backgroundColor: c.action },
  mini: { ...sizes.mini, borderWidth: size.line, borderColor: c.line, backgroundColor: c.page, overflow: 'hidden', alignSelf: 'center', width: roomy ? '100%' : '72%' }, miniTop: { backgroundColor: c.stage, padding: space.s16, gap: space.s8 }, miniStart: { ...sizes.miniStart, alignSelf: 'flex-start', paddingHorizontal: space.s12, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, miniBody: { padding: space.s12, gap: space.s8 }, miniRow: { ...sizes.miniRow, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s12, paddingVertical: space.s8, backgroundColor: c.panel, borderWidth: size.line, borderColor: c.line },
}));
