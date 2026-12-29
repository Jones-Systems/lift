// The pieces the ten layouts share: words, buttons, people, notes with Undo, the tab bar and the privacy sheet.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import figureHeader from '../../../../assets/figure/figure.json';
import { Icon } from '../../../variants/a/art';
import type { IconName } from '../../../variants/a/assets/generatedicons';
import { SimulatedChrome } from '../../../variants/a/frame';
import { Txt as PlainTxt, type TxtProps } from '../../../variants/a/primitives';
import { easeOut, t, TextScaleOverride, useInputType, useTextScale } from '../../../variants/a/theme';
import { AUDIENCE, firstLetter, GROUP, PEOPLE, REASONS, type Audience, type PersonId } from './data';
import { Body, type BodyProps } from './figure/Body';
import { useApi, type SheetName } from './state';
import { c, ms, st, z } from './tokens';

export { Icon };
const g = t.space;
export const useRoomy = () => useTextScale().fontScale > 1.35;
/** Text that follows the reader's size, held back only where it sits inside a shape of its own. */
export function Txt({ maxFontSizeMultiplier: most, ...props }: TxtProps) {
  const { fontScale } = useTextScale();
  return typeof most === 'number' && fontScale > most ? <TextScaleOverride fontScale={most}><PlainTxt {...props} /></TextScaleOverride> : <PlainTxt {...props} maxFontSizeMultiplier={most ?? undefined} />;
}
/** Someone's own words, a step larger than reading text at every text size. */
export function Lead({ children }: { children: string }) {
  const { fontScale } = useTextScale(), size = z.lead * Math.min(fontScale, z.leadMost); return <Txt role="body" style={{ fontSize: size, lineHeight: size * z.leadLine }}>{children}</Txt>;
}
/** With large text the whole layout scrolls as one, so nothing is squeezed out. */
export function Flow({ children }: { children: ReactNode }) {
  return useRoomy() ? <ScrollView style={st.fill} contentContainerStyle={st.g12} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={st.fill}>{children}</View>;
}
export const useShort = () => useApi().height < z.short;

/** Fades and rises once into place. With reduced motion it only fades. */
export function Enter({ children, style, from = 'below' }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: 'below' | 'right' | 'left' }) {
  const { calm } = useApi(), v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(1, { duration: calm ? ms.quick : ms.move, easing: easeOut }); }, [calm, v]);
  const moving = useAnimatedStyle(() => { const off = calm ? 0 : (1 - v.value) * g.s24; return { opacity: v.value, transform: from === 'below' ? [{ translateY: off }] : [{ translateX: from === 'right' ? off : -off }] }; });
  return <Reanimated.View style={[style, moving]}>{children}</Reanimated.View>;
}

type BtnProps = { label: string; onPress: () => void; testID?: string; kind?: 'main' | 'quiet' | 'white'; icon?: IconName; style?: StyleProp<ViewStyle>; disabled?: boolean };
export function Btn({ label, onPress, testID, kind = 'main', icon, style, disabled }: BtnProps) {
  const main = kind === 'main';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.btn, main ? s.btnMain : kind === 'white' ? s.btnWhite : s.btnQuiet, pressed && st.pressed, disabled && st.faded, style]}>
      {icon ? <Icon name={icon} size={z.icon} color={main ? c.white : c.ink} /> : null}
      <Txt role="button" style={[st.shrink, st.center, main && st.white]}>{label}</Txt>
    </Pressable>
  );
}
export function Link({ label, onPress, testID, icon, style }: { label: string; onPress: () => void; testID?: string; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.link, pressed && st.pressed, style]}>
      <Txt role="bodyStrong" style={[st.green, st.shrink]}>{label}</Txt>{icon ? <Icon name={icon} size={z.iconSmall} color={c.green} /> : null}
    </Pressable>
  );
}
export function Round({ icon, label, onPress, testID, tone = c.mist, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; tone?: string; disabled?: boolean }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.round, { backgroundColor: tone }, pressed && st.pressed, disabled && st.faded]}><Icon name={icon} size={z.icon} color={c.ink} /></Pressable>;
}
export function Chip({ label, on, onPress, testID, tone = c.mist, role = 'radio' }: { label: string; on?: boolean; onPress: () => void; testID?: string; tone?: string; role?: 'radio' | 'checkbox' | 'button' }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityState={role === 'button' ? undefined : { checked: !!on }} onPress={onPress} style={({ pressed }) => [s.chip, { backgroundColor: on ? c.green : tone }, pressed && st.pressed]}>
      <Txt role="bodyStrong" style={[st.shrink, on && st.white]}>{label}</Txt>
    </Pressable>
  );
}
/** A person as their initial. The app shows no faces for real people. */
export function Mark({ who, size = z.mark, tone = c.deep }: { who: PersonId | 'you'; size?: number; tone?: string }) {
  const you = who === 'you';
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[st.middle, { width: size, height: size, borderRadius: size, backgroundColor: you ? c.green : tone }]}><Txt role="bodyStrong" maxFontSizeMultiplier={1} style={you ? st.white : null}>{you ? 'You' : firstLetter(who)}</Txt></View>;
}

/** What just changed, with Undo beside it. It shows only at the place that changed. */
export function Said({ at, tone = c.mist, style }: { at: string; tone?: string; style?: StyleProp<ViewStyle> }) {
  const { note, undo } = useApi(); if (note?.at !== at) return null;
  return (
    <Enter key={note.text} style={style}><View accessibilityLiveRegion="polite" testID="lc3-said" style={[s.said, { backgroundColor: tone }]}>
      <Txt role="body" style={[st.fill, s.saidText]}>{note.text}</Txt><Link label="Undo" onPress={undo} testID="lc3-undo" style={s.undo} />
    </View></Enter>
  );
}

/** A couple of ready lines and a box for your own words. */
export function Write({ lines, placeholder, send, onSend, tone = c.mist, field = c.white, onCancel }: { lines: readonly string[]; placeholder: string; send: string; onSend: (text: string) => void; tone?: string; field?: string; onCancel?: () => void }) {
  const [text, setText] = useState(''), type = useInputType('body');
  return (
    <View style={st.g12}>
      <View style={st.g8}>{lines.map((line, i) => <Pressable key={line} testID={`lc3-line-${i}`} accessibilityRole="radio" accessibilityState={{ checked: text === line }} onPress={() => setText(line)} style={({ pressed }) => [s.line, { backgroundColor: text === line ? c.deep : tone }, pressed && st.pressed]}><Txt role="body">{line}</Txt></Pressable>)}</View>
      <TextInput testID="lc3-box" accessibilityLabel={placeholder} value={text} onChangeText={setText} placeholder={placeholder} placeholderTextColor={c.soft} multiline {...type.scaling} style={[type.style, s.field, { backgroundColor: field }]} />
      <View style={st.row}>
        {onCancel ? <Btn kind={tone === c.paper ? 'white' : 'quiet'} label="Back" onPress={onCancel} testID="lc3-back" /> : null}
        <Btn label={send} disabled={!text.trim()} onPress={() => onSend(text.trim())} testID="lc3-send" style={st.fill} />
      </View>
    </View>
  );
}

/** The 3D person, with one button to play or hold the movement. It holds still until asked when motion is reduced. */
export function Mover({ children, style, button = true, ...body }: Omit<BodyProps, 'playing' | 'calm'> & { children?: ReactNode; style?: StyleProp<ViewStyle>; button?: boolean }) {
  const { calm } = useApi(), [playing, setPlaying] = useState(!calm);
  return (
    <View style={[s.clip, style]}>
      <Body {...body} bottom={(body.bottom ?? 0) + g.s16} playing={playing} calm={calm} />
      <View pointerEvents="box-none" style={st.cover}>{children}</View>
      {button ? <Pressable testID="lc3-play" accessibilityRole="button" accessibilityLabel={playing ? 'Hold the movement still' : 'Play the movement'} onPress={() => setPlaying(!playing)} style={({ pressed }) => [s.play, { bottom: (body.bottom ?? 0) + g.s12 }, pressed && st.pressed]}><Svg width={z.iconSmall} height={z.iconSmall} viewBox="0 0 18 18"><Path fill={c.ink} d={playing ? 'M4 3h3.500v12H4zM10.500 3H14v12h-3.500z' : 'M5 2.500 15 9 5 15.500z'} /></Svg></Pressable> : null}
    </View>
  );
}

/** Sideways pages that also answer to buttons. */
export function Pages({ count, at, onAt, width, children, testID }: { count: number; at: number; onAt: (i: number) => void; width: number; children: (i: number) => ReactNode; testID?: string }) {
  const ref = useRef<ScrollView | null>(null), { calm } = useApi(), shown = useRef(at);
  useEffect(() => { if (shown.current !== at) { shown.current = at; ref.current?.scrollTo({ x: at * width, animated: !calm }); } }, [at, width, calm]);
  return (
    <ScrollView ref={ref} testID={testID} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={48} contentOffset={{ x: at * width, y: 0 }} style={st.fill}
      onScroll={(e) => { const x = e.nativeEvent.contentOffset.x / width, i = Math.round(x); if (Math.abs(x - i) < 0.06 && i !== shown.current && i >= 0 && i < count) { shown.current = i; onAt(i); } }}>
      {Array.from({ length: count }, (_, i) => <View key={i} style={{ width }}>{children(i)}</View>)}
    </ScrollView>
  );
}

/* ---------------- the app round each layout ---------------- */

const TABS: readonly { label: string; icon: IconName }[] = [{ label: 'Today', icon: 'house' }, { label: 'Plan', icon: 'calendar-days' }, { label: 'Community', icon: 'circle-check' }, { label: 'Coach', icon: 'message-circle' }, { label: 'Progress', icon: 'chart-no-axes-combined' }];
const PEOPLE_ICON = 'M8.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20v-1.500a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5V20M16 4.300a3.500 3.500 0 0 1 0 6.400M18 13.800a5 5 0 0 1 3.500 4.700V20';
export function Tabs({ tone = c.paper }: { tone?: string }) {
  const { bottom } = useApi(), [asked, setAsked] = useState<string | null>(null);
  return (
    <View style={{ backgroundColor: tone }}>
      {asked ? <View accessibilityLiveRegion="polite" style={[st.gutter, st.pt8]}><Txt role="body" style={[st.soft, st.center]}>{`${asked} isn’t part of this preview.`}</Txt></View> : null}
      <View accessibilityRole="tablist" style={[s.tabs, { paddingBottom: bottom }]}>
        {TABS.map((tab) => { const on = tab.label === 'Community'; return (
          <Pressable key={tab.label} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label} onPress={() => setAsked(on ? null : tab.label)} style={({ pressed }) => [s.tab, pressed && st.pressed]}>
            <View style={[s.tabMark, on && s.tabOn]}>{on ? <Svg width={z.icon} height={z.icon} viewBox="0 0 24 24"><Path d={PEOPLE_ICON} fill="none" stroke={c.ink} strokeWidth={2} strokeLinecap="round" /></Svg> : <Icon name={tab.icon} size={z.icon} color={c.soft} />}</View>
            <Txt role="tab" style={on ? null : st.soft}>{tab.label}</Txt>
          </Pressable>
        ); })}
      </View>
    </View>
  );
}
export function PrivacyButton({ tone = c.mist }: { tone?: string }) { const { open } = useApi(); return <Chip role="button" label="Privacy" tone={tone} onPress={() => open('safety')} testID="lc3-privacy" />; }

export function Screen({ children, tone = c.paper, tabs = true, tabTone, footTone }: { children: ReactNode; tone?: string; tabs?: boolean; tabTone?: string; footTone?: string }) {
  const { top, bottom, sheet, height } = useApi();
  return (
    <View style={[st.fill, s.clip, { backgroundColor: tone }]}>
      <View style={[st.fill, { paddingTop: top }]}>{children}</View>
      {tabs ? <Tabs tone={tabTone ?? tone} /> : <View style={{ height: bottom, backgroundColor: footTone }} />}
      {sheet ? <Sheet name={sheet} /> : null}
      {height >= z.short ? <SimulatedChrome /> : null}
    </View>
  );
}

/* ---------------- privacy, reporting and leaving ---------------- */

function Sheet({ name }: { name: Exclude<SheetName, null> }) {
  const { open, bottom } = useApi();
  return (
    <View style={[st.cover, s.over]} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => open(null)} style={[st.cover, s.veil]} />
      <Enter style={s.sheet}>
        <ScrollView contentContainerStyle={[s.sheetIn, { paddingBottom: bottom + g.s16 }]}>
          <View style={st.between}><Txt role="sectionTitle" accessibilityRole="header" style={st.shrink}>{name === 'safety' ? 'Privacy and people' : name === 'report' ? 'Hide or report' : `Leave ${GROUP.name}`}</Txt><Round icon="x" label="Close" onPress={() => open(null)} testID="lc3-close" /></View>
          {name === 'safety' ? <Safety /> : name === 'report' ? <Report /> : <Leave />}
        </ScrollView>
      </Enter>
    </View>
  );
}
function Safety() {
  const { d, change, open } = useApi();
  return (
    <View style={st.g16}>
      <View style={st.g8}>
        <Txt role="bodyStrong">Who can see that you trained</Txt>
        <AudiencePick value={d.showTraining} onPick={(a) => change('seen', `${AUDIENCE[a].name} can see it now.`, { showTraining: a })} />
        <Txt role="body" style={st.soft}>{d.showTraining === 'me' ? 'Nobody else sees anything about your training.' : 'They see that you trained. Never your weights, measurements or photos.'}</Txt>
        <Said at="seen" />
      </View>
      {d.hidden.length ? <View style={st.g8}><Txt role="bodyStrong">Hidden from you</Txt>{d.hidden.map((id) => <View key={id} style={st.between}><Txt role="body">{PEOPLE[id].name}</Txt><Link label="Show again" onPress={() => change('seen', `${PEOPLE[id].name} is back.`, { hidden: d.hidden.filter((x) => x !== id) })} testID={`lc3-unhide-${id}`} /></View>)}</View> : null}
      <View><Link label="Hide or report someone" icon="chevron-right" onPress={() => open('report')} testID="lc3-report" />
        {d.inGroup ? <Link label={`Leave ${GROUP.name}`} icon="chevron-right" onPress={() => open('leave')} testID="lc3-leave" /> : <Link label={`Come back to ${GROUP.name}`} onPress={() => change('seen', `You’re back in ${GROUP.name}.`, { inGroup: true })} testID="lc3-rejoin" />}</View>
      <Txt role="caption" style={st.soft}>{`3D body: ${figureHeader.body}.`}</Txt>
    </View>
  );
}
export function AudiencePick({ value, onPick, tone }: { value: Audience; onPick: (a: Audience) => void; tone?: string }) {
  return <View style={st.wrap} accessibilityRole="radiogroup" accessibilityLabel="Who can see it">{(['me', 'crew', 'all'] as const).map((a) => <Chip key={a} label={AUDIENCE[a].name} on={value === a} onPress={() => onPick(a)} testID={`lc3-see-${a}`} tone={tone} />)}</View>;
}
function Report() {
  const { d, change } = useApi(), [who, setWho] = useState<PersonId | null>(null), [why, setWhy] = useState<string | null>(null);
  const people = (Object.keys(PEOPLE) as PersonId[]).filter((id) => !d.hidden.includes(id));
  return (
    <View style={st.g16}>
      <Said at="report" />
      <View style={st.g8}><Txt role="bodyStrong">Who is it about?</Txt><View style={st.wrap}>{people.map((id) => <Chip key={id} label={PEOPLE[id].name} on={who === id} onPress={() => setWho(id)} testID={`lc3-who-${id}`} />)}</View></View>
      <View style={st.g8}><Txt role="bodyStrong">What happened? You can skip this.</Txt><View style={st.wrap}>{REASONS.map((r, i) => <Chip key={r} label={r} on={why === r} onPress={() => setWhy(why === r ? null : r)} testID={`lc3-why-${i}`} />)}</View></View>
      <Txt role="body" style={st.soft}>They aren’t told. You stop seeing each other right away. A person at Form reads every report.</Txt>
      <View style={st.wrap}>
        <Btn label={why ? 'Hide and report' : 'Hide'} disabled={!who} testID="lc3-hide" onPress={() => { if (!who) return; change('report', why ? `${PEOPLE[who].name} is hidden and the report is in.` : `${PEOPLE[who].name} is hidden.`, { hidden: [...d.hidden, who] }); setWho(null); setWhy(null); }} />
      </View>
    </View>
  );
}
function Leave() {
  const { d, change, open } = useApi();
  if (!d.inGroup) return <View style={st.g16}><Said at="leave" /><Txt role="body">Your workouts and private notes stay with you.</Txt><Btn label="Done" onPress={() => open(null)} testID="lc3-left" /></View>;
  return (
    <View style={st.g16}>
      <Txt role="body">Joan, Tom, Devi and Ray will see that you left, without a reason. What you shared with them goes with you. Your workouts stay.</Txt>
      <View style={st.wrap}><Btn kind="quiet" label="Stay" onPress={() => open('safety')} testID="lc3-stay" /><Btn label="Leave the group" onPress={() => change('leave', 'You’ve left Morning Crew.', { inGroup: false, joined: false, cheer: {} })} testID="lc3-leave-now" /></View>
    </View>
  );
}
/** What a group layout shows once you have left: the way back, and the other way in. */
export function NoGroup({ tone }: { tone?: string }) {
  const { change } = useApi();
  return <Enter style={[st.g16, st.gutter, st.pt24]}><Txt role="pageTitle" accessibilityRole="header">You’re on your own for now</Txt><Txt role="body">That’s a fine way to train. {GROUP.name} keeps your place until Sunday.</Txt><Btn kind={tone ? 'white' : 'quiet'} label={`Come back to ${GROUP.name}`} onPress={() => change('leave', 'You’re back.', { inGroup: true })} testID="lc3-return" /></Enter>;
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  btn: { minHeight: z.big, borderRadius: z.pill, paddingHorizontal: g.s24, paddingVertical: g.s12, flexDirection: 'row', gap: g.s8, alignItems: 'center', justifyContent: 'center' },
  btnMain: { backgroundColor: c.green, borderBottomWidth: z.lip, borderBottomColor: c.lip }, btnQuiet: { backgroundColor: c.mist }, btnWhite: { backgroundColor: c.white },
  link: { minHeight: z.target, flexDirection: 'row', alignItems: 'center', gap: g.s8, justifyContent: 'space-between' }, round: { width: z.target, height: z.target, borderRadius: z.target, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: z.target, borderRadius: z.pill, paddingHorizontal: g.s16, paddingVertical: g.s8, justifyContent: 'center' },
  said: { flexDirection: 'row', alignItems: 'center', gap: g.s12, borderRadius: z.card, paddingLeft: g.s16, paddingRight: g.s8 }, saidText: { paddingVertical: g.s8 }, undo: { paddingHorizontal: g.s8, minWidth: z.target },
  line: { minHeight: z.target, borderRadius: z.card, paddingHorizontal: g.s16, paddingVertical: g.s12, alignSelf: 'flex-start' },
  field: { minHeight: z.field, borderRadius: z.card, borderWidth: z.hair, borderColor: c.line, paddingHorizontal: g.s16, paddingTop: g.s12, paddingBottom: g.s12, color: c.ink },
  play: { position: 'absolute', right: g.s16, width: z.target, height: z.target, borderRadius: z.target, backgroundColor: c.glass, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', paddingTop: g.s4 }, tab: { flex: 1, minHeight: z.tab, alignItems: 'center', gap: g.s2 }, tabMark: { width: z.tabWide, height: z.tabMark, borderRadius: z.tabMark, alignItems: 'center', justifyContent: 'center' }, tabOn: { backgroundColor: c.deep },
  over: { justifyContent: 'flex-end' }, veil: { backgroundColor: c.veil }, sheet: { maxHeight: z.sheetTall, backgroundColor: c.paper, borderTopLeftRadius: z.sheet, borderTopRightRadius: z.sheet, overflow: 'hidden' }, sheetIn: { padding: g.s24, gap: g.s16 },
});
