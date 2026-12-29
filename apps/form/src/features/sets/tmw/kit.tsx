// The few pieces all ten versions are built from: text, a box, buttons, the tab bar and the plan with its Undo. What a
// version looks and works like is decided in its own file.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../variants/a/art';
import type { IconName } from '../../../variants/a/assets/generatedicons';
import { TABS } from '../../../variants/a/frame';
import { useTextScale } from '../../../variants/a/theme';
import type { ScreenId } from '../../../types';
import { clear, css, LOOKS, S, TYPE, type Ink, type Look, type Role } from './tokens';
import { apply, ahead, cap, clashText, count, dateText, dayName, hear, lastDay, leftOutText, minutes, missed, onDay, onDayWord, setLine, strengthOn, THIS_WEEK, title, TODAY, when, isStrength, type Change, type Clash, type Heard, type Item, type Plan } from './week';

export type Frame = { look: Look; calm: boolean; size: { width: number; height: number }; top: number; bottom: number; small: boolean };
export const FrameContext = createContext<Frame>({ look: LOOKS.standard, calm: false, size: { width: S.maxWidth, height: S.tall }, top: S.top, bottom: S.bottom, small: false });
export const useFrame = () => useContext(FrameContext);
export const useLook = () => useContext(FrameContext).look;
export const useBig = () => useTextScale().fontScale > S.big;
/** How much a column of short words has to widen for larger text. */
export const useGrow = () => Math.min(useTextScale().fontScale, TYPE.strong.cap);

/* ---------------- text and boxes ---------------- */

type TProps = Omit<TextProps, 'role'> & { r?: Role; c?: Ink; center?: boolean; strike?: boolean; flex?: boolean; style?: StyleProp<TextStyle> };
export function T({ r = 'body', c = 'ink', center, strike, flex, style, children, ...rest }: TProps) {
  const look = useLook(), { fontScale } = useTextScale(), { style: type, cap: most, display } = TYPE[r], grow = Math.min(fontScale, most) * (display ? look.titleScale : 1);
  return <Text allowFontScaling={false} {...(r === 'title' ? { accessibilityRole: 'header' as const } : null)} {...rest} style={[type, display && { fontFamily: look.title, letterSpacing: look.titleTrack }, { color: look[c], fontSize: type.fontSize * grow, lineHeight: type.lineHeight * grow }, center && { textAlign: 'center' }, strike && { textDecorationLine: 'line-through' }, flex && { flex: 1 }, style]}>{children}</Text>;
}

type Space = { p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; m?: number; mx?: number; my?: number; mt?: number; mb?: number; gap?: number; row?: boolean; wrap?: boolean; mid?: boolean; end?: boolean; spread?: boolean; middle?: boolean; f?: number; bg?: string; rad?: number; w?: number | `${number}%`; h?: number | `${number}%`; minH?: number; minW?: number; line?: string; clip?: boolean; self?: 'center' | 'flex-start' | 'flex-end' | 'stretch' };
function sx(b: Space): ViewStyle {
  return {
    padding: b.p, paddingHorizontal: b.px, paddingVertical: b.py, paddingTop: b.pt, paddingBottom: b.pb, paddingLeft: b.pl, paddingRight: b.pr, margin: b.m, marginHorizontal: b.mx, marginVertical: b.my, marginTop: b.mt, marginBottom: b.mb, gap: b.gap,
    flexDirection: b.row ? 'row' : undefined, flexWrap: b.wrap ? 'wrap' : undefined, alignItems: b.mid ? 'center' : b.end ? 'flex-end' : undefined, justifyContent: b.spread ? 'space-between' : b.middle ? 'center' : undefined, flex: b.f, backgroundColor: b.bg, borderRadius: b.rad,
    width: b.w, height: b.h, minHeight: b.minH, minWidth: b.minW, borderColor: b.line, borderWidth: b.line ? S.hair : undefined, overflow: b.clip ? 'hidden' : undefined, alignSelf: b.self,
  };
}
const tidy = (style: ViewStyle): ViewStyle => Object.fromEntries(Object.entries(style).filter(([, v]) => v !== undefined));
export function Box({ children, style, testID, label, live, onWidth, ...b }: Space & { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; label?: string; live?: boolean; onWidth?: (width: number) => void }) {
  return <View testID={testID} onLayout={onWidth ? (e) => onWidth(e.nativeEvent.layout.width) : undefined} accessible={label ? true : undefined} accessibilityLabel={label} accessibilityLiveRegion={live ? 'polite' : undefined} style={[tidy(sx(b)), style]}>{children}</View>;
}
export function Tap({ children, style, testID, label, hint, onPress, on, open, off, role = 'button', ...b }: Space & { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; label?: string; hint?: string; onPress: () => void; on?: boolean; open?: boolean; off?: boolean; role?: 'button' | 'radio' | 'tab' | 'checkbox' }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={off} accessibilityState={{ disabled: !!off, ...(open === undefined ? null : { expanded: open }), ...(on === undefined ? null : role === 'tab' ? { selected: on } : role === 'button' ? { selected: on } : { checked: on }) }} onPress={onPress}
      style={({ pressed }) => [{ minHeight: S.target, minWidth: S.target }, tidy(sx(b)), style, pressed && { opacity: S.pressed }]}>{children}</Pressable>
  );
}
export const Ico = ({ name, c = 'ink', size = S.icon }: { name: IconName; c?: Ink; size?: number }) => { const look = useLook(); return <Icon name={name} size={size} color={look[c]} />; };

/* ---------------- buttons ---------------- */

export function Btn({ label, onPress, tone = 'main', testID, icon, off, f, small }: { label: string; onPress: () => void; tone?: 'main' | 'quiet' | 'paper'; testID?: string; icon?: IconName; off?: boolean; f?: number; small?: boolean }) {
  const look = useLook(), ink: Ink = tone === 'main' ? 'onAccent' : 'ink';
  return (
    <Tap testID={testID} onPress={onPress} off={off} label={label} row mid middle gap={8} f={f} px={f ? 10 : 18} py={8} minH={small ? S.target : S.button} rad={look.control} bg={tone === 'main' ? look.accent : tone === 'quiet' ? look.mist : look.panel} style={off ? { opacity: S.pressed } : null}>
      {icon ? <Ico name={icon} c={ink} /> : null}<T r="strong" c={ink} center style={{ flexShrink: 1 }}>{label}</T>
    </Tap>
  );
}
export function Words({ label, onPress, testID, icon, c = 'accent', self = 'flex-start', open }: { label: string; onPress: () => void; testID?: string; icon?: IconName; c?: Ink; self?: Space['self']; open?: boolean }) {
  return <Tap testID={testID} onPress={onPress} label={label} open={open} row mid gap={6} pr={8} self={self}>{icon ? <Ico name={icon} c={c} /> : null}<T r="strong" c={c}>{label}</T></Tap>;
}
export function Pick({ label, on, onPress, testID, role = 'radio', f, note }: { label: string; on: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox' | 'button'; f?: number; note?: string }) {
  const look = useLook();
  return <Tap testID={testID} role={role} on={on} onPress={onPress} label={note ? `${label}, ${note}` : label} px={f ? 6 : 14} py={6} f={f} mid middle rad={look.control} bg={on ? look.ink : look.mist}><T r="smallStrong" c={on ? 'onAccent' : 'ink'} center>{label}</T>{note ? <T r="mark" c={on ? 'onAccent' : 'soft'} center>{note}</T> : null}</Tap>;
}
/** Choices in one line that slides sideways, out to both edges of the screen. */
export function Strip({ children, testID }: { children: ReactNode; testID?: string }) {
  const look = useLook();
  return <Box testID={testID} mx={-look.gutter}><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[css.side, { paddingHorizontal: look.gutter }]}>{children}</ScrollView></Box>;
}
/** Once, or every week from now on. */
export function Often({ every, onChange, once = 'Just this week', always = 'Every week', bg }: { every: boolean; onChange: (every: boolean) => void; once?: string; always?: string; bg?: string }) {
  const look = useLook();
  return (
    <Box row rad={look.control} bg={bg ?? look.mist} p={4}>
      {[false, true].map((v) => <Tap key={String(v)} testID={v ? 'every' : 'once'} role="radio" on={every === v} label={v ? always : once} onPress={() => onChange(v)} f={1} mid middle px={8} py={4} rad={look.control - 4} bg={every === v ? look.panel : clear}><T r="smallStrong" c={every === v ? 'ink' : 'soft'} center>{v ? always : once}</T></Tap>)}
    </Box>
  );
}

/* ---------------- motion ---------------- */

const ease = Easing.bezier(0.22, 1, 0.36, 1);
/** Something that opens in place. */
export function Reveal({ children, style, id }: { children: ReactNode; style?: StyleProp<ViewStyle>; id?: string }) {
  const { calm } = useFrame(), at = useSharedValue(0);
  useEffect(() => { at.value = 0; at.value = withTiming(1, { duration: calm ? 1 : S.inMs, easing: ease }); }, [at, calm, id]);
  const moved = useAnimatedStyle(() => ({ opacity: at.value, transform: [{ translateY: calm ? 0 : (1 - at.value) * S.rise }] }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}
/** Glides to its new place when the list around it changes. */
export function Glide({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useFrame();
  return <Reanimated.View layout={calm ? undefined : LinearTransition.duration(S.moveMs).easing(ease)} style={style}>{children}</Reanimated.View>;
}
/** A bar whose length follows a number. */
export function Bar({ share, color, h = S.track, style }: { share: number; color: string; h?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useFrame(), at = useSharedValue(share);
  useEffect(() => { at.value = withTiming(share, { duration: calm ? 1 : S.moveMs, easing: ease }); }, [at, share, calm]);
  const wide = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, at.value)) * 100}%` as `${number}%` }));
  return <Reanimated.View style={[{ height: h, borderRadius: h / 2, backgroundColor: color }, wide, style]} />;
}

/* ---------------- the plan, with Undo ---------------- */

export type Note = { text: string; /** Where it shows: the workouts that changed. */ ids: readonly string[]; day?: number };
type Saved = { plan: Plan; note: Note | null };
export type Week = { plan: Plan; note: Note | null; steps: number; make: (changes: readonly Change[], note: Note, every?: boolean) => void; put: (plan: Plan, note: Note) => void; undo: () => void; clearNote: () => void };
export function useWeek(start: Plan, note: Note | null = null, before?: Plan): Week {
  const [s, set] = useState<Saved & { past: readonly Saved[] }>({ plan: start, note, past: before ? [{ plan: before, note: null }] : [] });
  const put = useCallback((plan: Plan, next: Note) => set((was) => ({ plan, note: next, past: [...was.past, { plan: was.plan, note: was.note }] })), []);
  return {
    plan: s.plan, note: s.note, steps: s.past.length, put,
    make: useCallback((changes, next, every) => set((was) => ({ plan: apply(was.plan, changes, every), note: next, past: [...was.past, { plan: was.plan, note: was.note }] })), []),
    undo: useCallback(() => set((was) => { const last = was.past[was.past.length - 1]; return last ? { ...last, note: null, past: was.past.slice(0, -1) } : was; }), []),
    clearNote: useCallback(() => set((was) => ({ ...was, note: null })), []),
  };
}
/** What just changed, with Undo beside it. It sits where the change is, never at the edge of the screen. */
export function Undo({ week, bg, plain }: { week: Week; bg?: string; plain?: boolean }) {
  const look = useLook(), big = useBig(); if (!week.note) return null;
  return (
    <Reveal id={week.note.text}>
      <Box testID="note" live row={!big} mid={!big} gap={8} px={plain ? 0 : 14} py={plain ? 0 : 6} rad={look.small} bg={plain ? undefined : bg ?? look.pale}>
        <T r="small" style={{ flexShrink: 1, flexGrow: 1 }}>{week.note.text}</T>
        <Tap testID="undo" onPress={week.undo} label="Undo" row mid middle gap={5} px={10} rad={look.control} bg={plain ? look.pale : look.panel} self={big ? 'flex-start' : undefined}><Ico name="undo-2" size={17} /><T r="smallStrong">Undo</T></Tap>
      </Box>
    </Reveal>
  );
}
/** Said plainly, in the same voice as everything else. It never stops anyone. */
export function Plainly({ text, testID = 'clash', bg }: { text: string; testID?: string; bg?: string }) {
  const look = useLook();
  return <Box testID={testID} row gap={10} px={14} py={10} rad={look.small} bg={bg ?? look.sand}><Box pt={1}><Ico name="info" c="soft" /></Box><T r="small" flex>{text}</T></Box>;
}
export const ClashNotes = ({ clashes, most = 1 }: { clashes: readonly Clash[]; most?: number }) => <>{clashes.slice(0, most).map((c) => <Plainly key={`${c.a.id}${c.b.id}`} text={clashText(c)} />)}</>;
/** Every movement of a workout, with what is left out crossed through and named. */
export function PartList({ item }: { item: Item }) {
  const big = useBig();
  return (
    <Box gap={big ? S.listGap : 2}>
      {item.parts.map((p) => (
        <Box key={p.key} row={!big} spread={!big} gap={big ? undefined : S.listGap} minH={32} mid={!big}>
          <T r="small" flex={!big} c={p.sets ? 'ink' : 'gone'} strike={!p.sets}>{p.name}</T>
          <T r="small" c={p.sets ? 'soft' : 'gone'}>{p.sets === 0 ? 'left out' : p.sets < p.planned ? `${p.sets} of ${p.planned} sets` : setLine(p)}</T>
        </Box>
      ))}
    </Box>
  );
}
export const shorterText = (item: Item) => (leftOutText(item.parts) ? `About ${minutes(item)} minutes. Left out: ${leftOutText(item.parts)}.` : `About ${minutes(item)} minutes. Nothing is left out.`);

/* ---------------- the app round a version ---------------- */

/** A page: what scrolls, and the buttons that stay at its foot. */
export function Page({ children, foot, bg, head, testID }: { children: ReactNode; foot?: ReactNode; bg?: string; head?: ReactNode; testID?: string }) {
  const { look, top, bottom } = useFrame(), covered = useContext(InTabs);
  return (
    <Box f={1} bg={bg ?? look.paper} pt={top} testID={testID}>
      {head}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={tidy(sx({ px: look.gutter, pb: 18 }))} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {foot ? <Box px={look.gutter} pt={10} pb={covered ? 10 : bottom} gap={10} bg={bg ?? look.paper}>{foot}</Box> : null}
    </Box>
  );
}
const InTabs = createContext(false);
/** The bar at the top of something opened over the app. */
export function TopBar({ label, onBack, right }: { label?: string; onBack: () => void; right?: ReactNode }) {
  const look = useLook();
  return <Box row mid spread px={look.gutter - 10} minH={48}><Tap testID="back" label="Back" onPress={onBack} mid middle><Ico name="chevron-left" size={24} /></Tap>{label ? <T r="smallStrong" c="soft">{label}</T> : null}<Box minW={44} mid>{right}</Box></Box>;
}

export type Go = { tab: ScreenId; setTab: (tab: ScreenId) => void };
export const useTabs = (start: ScreenId): Go => { const [tab, setTab] = useState<ScreenId>(start); return { tab, setTab }; };
/** The app's own five tabs. A version owns the tabs it changes; the others read the same plan, so a change shows there too. */
export function Shell({ go, week, pages, cover, onAsk }: { go: Go; week: Week; pages: Partial<Record<ScreenId, ReactNode>>; /** A full screen over the tabs. */ cover?: ReactNode; /** Where the coach sends someone who wants to change the week. */ onAsk: (heard: Heard) => void }) {
  const { look, bottom, calm } = useFrame(), { tab, setTab } = go;
  if (cover) return <Reveal style={{ flex: 1 }}>{cover}</Reveal>;
  const page = pages[tab] ?? { today: <TodayPage week={week} onAsk={onAsk} />, plan: <PlanPage week={week} onAsk={onAsk} />, workout: <WorkoutPage week={week} />, coach: <CoachPage week={week} onAsk={onAsk} />, progress: <ProgressPage week={week} /> }[tab];
  return (
    <InTabs.Provider value>
      <Box f={1}>
        <Box f={1} key={calm ? tab : tab}>{page}</Box>
        <Box row bg={look.panel} pt={6} pb={bottom} px={6} style={{ borderTopWidth: S.hair, borderTopColor: look.line }}>
          {TABS.map((x) => <Tap key={x.id} testID={`tab-${x.id}`} role="tab" on={x.id === tab} label={x.label} onPress={() => setTab(x.id)} f={1} mid gap={2} minH={S.tab}><Box px={16} py={3} rad={16} bg={x.id === tab ? look.pale : clear}><Ico name={x.icon} size={S.iconTab} c={x.id === tab ? 'ink' : 'soft'} /></Box><T r="tab" c={x.id === tab ? 'ink' : 'soft'} numberOfLines={1}>{x.label}</T></Tap>)}
        </Box>
      </Box>
    </InTabs.Provider>
  );
}

export const TodayParts = ({ plan }: { plan: Plan }) => { const today = strengthOn(plan, TODAY); return today ? <PartList item={today} /> : null; };
export const todayLine = (plan: Plan) => { const it = strengthOn(plan, TODAY); return it ? `${cap(when(TODAY))}, about ${minutes(it)} minutes` : plan.backOn !== null ? `Paused. Back ${onDayWord(plan.backOn)}` : `${cap(when(TODAY))}, nothing planned`; };
function TodayPage({ week, onAsk }: { week: Week; onAsk: (heard: Heard) => void }) {
  const it = strengthOn(week.plan, TODAY), next = ahead(week.plan)[0];
  return <Page><T r="small" c="soft">{todayLine(week.plan)}</T><T r="title">{it ? title(it) : 'A free day'}</T><Box mt={14}>{it ? <PartList item={it} /> : next ? <T c="soft">{`Next is ${title(next)}, ${onDayWord(next.day!)}.`}</T> : null}</Box><Box mt={14} gap={8}>{it ? <Words testID="today-change" label="Can’t do this today" onPress={() => onAsk('late')} /> : null}<Undo week={week} /></Box></Page>;
}
function PlanPage({ week, onAsk }: { week: Week; onAsk: (heard: Heard) => void }) {
  const { plan } = week, late = missed(plan), big = useBig();
  return (
    <Page><T r="title">Your plan</T><T c="soft">{`${count(ahead(plan).length, 'workout')} to go, the last on ${dateText(lastDay(plan))}.`}</T>
      <Box mt={12}><Undo week={week} /></Box>
      <Box mt={6}>{ahead(plan).slice(0, 7).map((i) => <Box key={i.id} row mid gap={14} minH={50}><Box w={big ? 96 : 112}><T r="strong" c={i.day === TODAY ? 'accent' : 'soft'}>{i.day === TODAY ? 'Today' : `${dayName(i.day!).slice(0, 3)}, ${dateText(i.day!)}`}</T></Box><T r="strong" flex>{title(i)}</T><T r="small" c="soft">{`${minutes(i)} min`}</T></Box>)}</Box>
      <Box row wrap gap={16} mt={8}><Words testID="plan-change" label="Something came up" onPress={() => onAsk('late')} />{late ? <Words testID="plan-monday" c="soft" label="Sort out Monday" onPress={() => onAsk('missed')} /> : null}</Box>
    </Page>
  );
}
function WorkoutPage({ week }: { week: Week }) {
  const next = ahead(week.plan)[0];
  return <Page><T r="small" c="soft">{next ? `${cap(when(next.day!))}, about ${minutes(next)} minutes` : ''}</T><T r="title">{next ? title(next) : 'Nothing planned'}</T><Box mt={14}>{next ? <PartList item={next} /> : null}</Box><Box mt={16}><T r="small" c="soft">This preview is about moving the week, so the workout itself does not start here.</T></Box></Page>;
}
function ProgressPage({ week }: { week: Week }) {
  const look = useLook(), grow = useGrow();
  return (
    <Page><T r="small" c="soft">January 11 to 17</T><T r="title">This week</T>
      <Box mt={12}>{THIS_WEEK.map((d) => { const here = onDay(week.plan, d), gone = missed(week.plan)?.day === d; return <Box key={d} row gap={14} minH={48} mid><Box w={48 * grow}><T r="strong" c={d === TODAY ? 'accent' : 'soft'}>{dayName(d).slice(0, 3)}</T></Box><T flex c={here.length ? 'ink' : 'soft'}>{here.length ? here.map(title).join(', ') : gone ? 'Upper body, not done' : 'Rest'}</T>{here.some((i) => i.status === 'done') ? <Box row mid gap={6}><Ico name="circle-check" c="accent" /><T r="small" c="soft">Done</T></Box> : null}</Box>; })}</Box>
      <Box mt={8} px={14} py={10} rad={look.small} bg={look.faint}><T r="small" c="soft">A day without a workout is just a day. Nothing here counts days in a row.</T></Box>
    </Page>
  );
}
function CoachPage({ week, onAsk }: { week: Week; onAsk: (heard: Heard) => void }) {
  const look = useLook(), [said, setSaid] = useState<string | null>(null), next = ahead(week.plan).slice(0, 3);
  const send = (text: string) => { const heard = hear(text); if (heard && heard !== 'hurt') onAsk(heard); else setSaid(heard === 'hurt' ? HURT : 'I can move, swap, shorten or leave out a workout. Tell me what happened, or pick one of these.'); };
  return (
    <Page foot={<SayBox onSend={send} placeholder="Tell the coach what happened" />}>
      <T r="title">Coach</T>
      <Box mt={14} px={16} py={14} rad={look.radius} bg={look.mist} self="flex-start"><T>{said ?? `Coming up: ${next.map((i) => `${title(i)} ${onDayWord(i.day!)}`).join(', ')}. Does that still suit you?`}</T></Box>
      <Box row wrap gap={8} mt={14}><Pick label="Change today" role="button" on={false} testID="coach-change" onPress={() => onAsk('late')} />{missed(week.plan) ? <Pick label="Sort out Monday" role="button" on={false} testID="coach-monday" onPress={() => onAsk('missed')} /> : null}<Pick label="It suits me" role="button" on={false} onPress={() => setSaid('Good. Nothing changes.')} /></Box>
    </Page>
  );
}
/** Pain never leads to a fix. */
export const HURT = 'If something hurts, leave it out for now and talk to a doctor or physiotherapist, sooner if it is strong, new or getting worse. Moving a workout does not sort out pain.';
export function SayBox({ onSend, placeholder, testID = 'say' }: { onSend: (text: string) => void; placeholder: string; testID?: string }) {
  const look = useLook(), [text, setText] = useState(''), ref = useRef<TextInput | null>(null), body = TYPE.body.style, go = () => { if (text.trim()) { onSend(text.trim()); setText(''); } };
  return (
    <Box row mid gap={6} pl={16} pr={5} rad={look.control} bg={look.panel} line={look.line} minH={S.button}>
      <TextInput ref={ref} testID={testID} value={text} onChangeText={setText} onSubmitEditing={go} placeholder={placeholder} placeholderTextColor={look.soft} accessibilityLabel={placeholder} style={[body, { flex: 1, color: look.ink, minHeight: S.target, minWidth: 0 }, ({ outlineStyle: 'none' }) as object]} />
      <Tap testID={`${testID}-send`} label="Send" onPress={go} mid middle rad={look.control} bg={text.trim() ? look.accent : look.mist}><Ico name="send" c={text.trim() ? 'onAccent' : 'soft'} /></Tap>
    </Box>
  );
}
export { count, dateText, isStrength };
