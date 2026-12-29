// The pieces the ten versions are built from. They keep the app's own controls (a button that sinks, round steppers, soft
// pills) and add one rule of this feature: a round mark is always a person, a square mark is always the app, and words say so.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { StatusGlyph } from '../../../variants/a/art';
import { useTextScale } from '../../../variants/a/theme';
import type { ScreenId } from '../../../types';
import { CHECKS, SHARES, trainerOf, type Api, type Share, type Trainer } from './data';
import { useSkin } from './skin';
import { black, px, scrimColor, sp, type Role } from './tokens';

/* ---------------- the phone ---------------- */

export type Phone = { width: number; height: number; tall: boolean; calm: boolean; /** Called on every screen change. */ moved: (screen: string) => void };
export const PhoneContext = createContext<Phone>({ width: px.phoneWide, height: px.phoneHigh, tall: true, calm: true, moved: () => undefined });
export const usePhone = () => useContext(PhoneContext);
/** Large text: things side by side go under each other. */
export const useRoomy = () => useTextScale().fontScale > px.roomy;
/** How high a stage may be: a share of the phone, less when the words are large. */
export function useStage(share: number): number {
  const { height } = usePhone(), roomy = useRoomy();
  return Math.round(Math.max(px.stageLeast, height * (roomy ? Math.min(share, px.stageRoomy) : share)));
}

/** Which screen shows, with a way back. `start` comes from the address. */
export function useNav<S extends string>(first: S, all: readonly S[], start?: string) {
  const { moved } = usePhone(), opening = all.includes(start as S) ? start as S : first;
  const [trail, setTrail] = useState<readonly S[]>([opening]), at = trail[trail.length - 1];
  useEffect(() => { moved(at); }, [at, moved]);
  const go = useCallback((to: S) => setTrail((now) => (now[now.length - 1] === to ? now : [...now, to])), []);
  const back = useCallback(() => setTrail((now) => (now.length > 1 ? now.slice(0, -1) : now)), []);
  /** Starts the way back afresh, for a finished step nobody should return into. */
  const land = useCallback((to: S) => setTrail([to]), []);
  return { at, go, back: trail.length > 1 ? back : undefined, land };
}

/* ---------------- text and layout ---------------- */

type Tone = 'ink' | 'soft' | 'go' | 'on';
const DISPLAY: readonly Role[] = ['huge', 'title', 'number'];
export function T({ k = 'body', c = 'ink', children, style, center, lines, head, testID, live }: { k?: Role; c?: Tone; children: ReactNode; style?: StyleProp<TextStyle>; center?: boolean; lines?: number; head?: boolean; testID?: string; live?: boolean }) {
  const skin = useSkin(), { fontScale } = useTextScale(), [size, line] = skin.type[k], most = DISPLAY.includes(k) ? px.roomy : k === 'tab' ? px.tabText : k === 'tag' ? px.big : fontScale, by = Math.min(fontScale, most);
  const family = DISPLAY.includes(k) || (skin.id === 'refined' && (k === 'head' || k === 'lead')) ? skin.display : k === 'head' ? skin.bold : k === 'strong' || k === 'tag' || k === 'tab' ? skin.semi : skin.text;
  return (
    <Text testID={testID} allowFontScaling={false} numberOfLines={lines} accessibilityRole={head ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontFamily: family, fontSize: size * by, lineHeight: line * by, color: c === 'ink' ? skin.ink : c === 'soft' ? skin.soft : c === 'go' ? skin.go : skin.onGo }, center && s.textCenter, style]}>{children}</Text>
  );
}
type Box = { g?: number; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string };
export const V = ({ g = 0, children, style, testID }: Box) => <View testID={testID} style={[{ gap: sp(g) }, style]}>{children}</View>;
export const H = ({ g = 2, children, style, wrap, between, top, testID }: Box & { wrap?: boolean; between?: boolean; top?: boolean }) =>
  <View testID={testID} style={[s.row, { gap: sp(g) }, wrap && s.wrap, between && s.between, top && s.alignTop, style]}>{children}</View>;
/** Side by side, or one under the other when the words are large. */
export function Pair({ g = 3, children, style }: Box) { const roomy = useRoomy(); return <View style={[roomy ? null : s.row, { gap: sp(g) }, style]}>{children}</View>; }
export const Grow = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.grow, style]}>{children}</View>;
export function Hair() { const skin = useSkin(); return <View style={{ height: px.hair, backgroundColor: skin.line }} />; }

/** Comes in with a short rise, then rests. With Reduce Motion it only fades. */
export function Enter({ children, style, by = px.enterBy }: { children: ReactNode; style?: StyleProp<ViewStyle>; by?: number }) {
  const { calm } = usePhone(), p = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(p, { toValue: 1, duration: calm ? px.fadeMs : px.enterMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [p, calm]);
  return <Animated.View style={[style, { opacity: p, transform: calm ? [] : [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [by, 0] }) }] }]}>{children}</Animated.View>;
}

/* ---------------- a screen ---------------- */

/** One screen: a fixed top, a part that scrolls, a fixed foot, and the app's tabs where someone would see them. */
export function Screen({ name, top, foot, tabs, onTab, room, crown, pad = true, children, still, end }: { /** Opens at the newest line, as a conversation does. */ end?: boolean; /** The colour behind the status bar, when a stage reaches up into it. */ crown?: string; name: string; top?: ReactNode; foot?: ReactNode; tabs?: ScreenId; onTab?: (id: ScreenId) => void; /** One calm colour behind everything, for a single moment. */ room?: string; pad?: boolean; children?: ReactNode; /** Does not scroll. */ still?: boolean }) {
  const skin = useSkin(), { tall } = usePhone(), roll = useRef<ScrollView | null>(null), back = room ?? skin.paper, inside = pad ? { paddingHorizontal: skin.gutter } : null;
  return (
    <View testID={`screen-${name}`} style={[s.fill, { backgroundColor: back }]}>
      <StatusRow fill={crown} />
      {top}
      {still ? <Enter key={name} style={[s.grow, inside]}>{children}</Enter>
        : <ScrollView key={name} ref={roll} onContentSizeChange={() => { if (end) roll.current?.scrollToEnd({ animated: false }); }} style={s.grow} contentContainerStyle={[inside, s.scroll]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"><Enter>{children}</Enter></ScrollView>}
      {foot ? <View style={[s.foot, { paddingHorizontal: skin.gutter, backgroundColor: back }]}>{foot}</View> : null}
      {tabs ? <Tabs at={tabs} onTab={onTab} /> : null}
      <View style={{ height: tall ? px.homeHigh : px.homeLow, backgroundColor: tabs ? skin.paper : back }}>{tall ? <View style={[s.homeBar, { backgroundColor: skin.ink }]} /> : null}</View>
    </View>
  );
}
function StatusRow({ fill }: { fill?: string }) {
  const skin = useSkin(), { tall } = usePhone();
  if (!tall) return <View style={{ height: px.statusLow, backgroundColor: fill }} />;
  return (
    <View style={[s.status, { backgroundColor: fill }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text allowFontScaling={false} style={{ fontFamily: skin.semi, fontSize: skin.type.small[0], color: skin.ink }}>9:41</Text>
      <View style={s.island} />
      <H g={1.5}><StatusGlyph name="signal" color={skin.ink} /><StatusGlyph name="wifi" color={skin.ink} /><StatusGlyph name="battery" color={skin.ink} /></H>
    </View>
  );
}
/** The way back and, when it helps, where you are. */
export function Top({ onBack, title, right, close }: { onBack?: () => void; title?: string; right?: ReactNode; close?: boolean }) {
  const skin = useSkin();
  return (
    <View style={[s.top, { paddingHorizontal: skin.gutter - sp(2) }]}>
      {onBack ? <IconBtn icon={close ? 'x' : 'chevron-left'} label={close ? 'Close' : 'Back'} onPress={onBack} id="back" /> : <View style={s.topGap} />}
      <View style={s.grow}>{title ? <T k="strong" center lines={1}>{title}</T> : null}</View>
      {right ?? <View style={s.topGap} />}
    </View>
  );
}
const TABS: readonly { id: ScreenId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
/** The app's tab bar. A tab that is not part of this preview says so instead of doing nothing. */
function Tabs({ at, onTab }: { at: ScreenId; onTab?: (id: ScreenId) => void }) {
  const skin = useSkin(), [note, setNote] = useState(false);
  useEffect(() => { if (!note) return undefined; const id = setTimeout(() => setNote(false), 2600); return () => clearTimeout(id); }, [note]);
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: skin.paper }]}>
      {note ? <View style={[s.tabNote, { backgroundColor: skin.ink }]}><T k="tag" c="on">Not part of this preview</T></View> : null}
      {TABS.map((tab) => {
        const on = tab.id === at;
        return (
          <Pressable key={tab.id} testID={`tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: on }} onPress={() => { if (onTab) onTab(tab.id); else if (!on) setNote(true); }} style={s.tab}>
            <View style={[s.tabPill, on && { backgroundColor: skin.quiet }]}><Icon name={tab.icon} size={px.icon} color={on ? skin.ink : skin.soft} /></View>
            <T k="tab" c={on ? 'ink' : 'soft'} lines={1}>{tab.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- controls ---------------- */

export const slug = (words: string) => words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** The app's main button: its face sinks while your finger is down. */
export function Btn({ label, onPress, kind = 'go', icon, small, disabled, id, style }: { label: string; onPress?: () => void; kind?: 'go' | 'quiet' | 'plain'; icon?: IconName; small?: boolean; disabled?: boolean; id?: string; style?: StyleProp<ViewStyle> }) {
  const skin = useSkin(), go = kind === 'go', lip = go ? skin.lipHigh : 0, face = go ? skin.go : kind === 'quiet' ? skin.quiet : 'transparent';
  return (
    <Pressable testID={id ?? slug(label)} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[disabled && s.faded, small && s.hug, style]}>
      {({ pressed }) => (
        <View style={{ borderRadius: skin.radius, backgroundColor: go ? skin.lip : face, paddingBottom: lip }}>
          <View style={[s.btn, { minHeight: small ? px.small : px.button, borderRadius: skin.radius, backgroundColor: face, paddingHorizontal: sp(small ? 4 : 5) }, pressed && (lip ? { transform: [{ translateY: lip }] } : s.pressed)]}>
            {icon ? <Icon name={icon} size={px.iconSmall} color={go ? skin.onGo : skin.ink} /> : null}
            <T k="strong" c={go ? 'on' : kind === 'plain' ? 'go' : 'ink'} center style={s.shrink}>{label}</T>
          </View>
        </View>
      )}
    </Pressable>
  );
}
/** A quiet text button. */
export function Lnk({ label, onPress, icon, center, id }: { label: string; onPress: () => void; icon?: IconName; center?: boolean; id?: string }) {
  const skin = useSkin();
  return (
    <Pressable testID={id ?? slug(label)} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.link, center && s.selfCenter, pressed && s.pressed]}>
      {icon ? <Icon name={icon} size={px.iconSmall} color={skin.go} /> : null}<T k="strong" c="go" style={s.shrink}>{label}</T>
    </Pressable>
  );
}
export function IconBtn({ icon, label, onPress, id, quiet }: { icon: IconName; label: string; onPress: () => void; id?: string; quiet?: boolean }) {
  const skin = useSkin();
  return <Pressable testID={id ?? slug(label)} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.iconBtn, quiet && { backgroundColor: skin.quiet }, pressed && s.pressed]}><Icon name={icon} size={px.icon} color={skin.ink} /></Pressable>;
}
/** One of a few answers. */
export function Chip({ label, on, onPress, id, icon, role = 'radio', fill }: { label: string; on?: boolean; onPress: () => void; id?: string; icon?: IconName; role?: 'radio' | 'button'; /** The colour when it sits on a tone of its own. */ fill?: string }) {
  const skin = useSkin();
  return (
    <Pressable testID={id ?? slug(label)} accessibilityRole={role} accessibilityState={role === 'radio' ? { checked: !!on } : undefined} onPress={onPress} style={({ pressed }) => [s.chip, { backgroundColor: on ? skin.ink : fill ?? skin.quiet }, pressed && s.pressed]}>
      {icon ? <Icon name={icon} size={px.iconSmall} color={on ? skin.onGo : skin.ink} /> : null}<T k="strong" c={on ? 'on' : 'ink'} style={s.shrink}>{label}</T>
    </Pressable>
  );
}
/** A line you can tap: words on the left, anything on the right. No box. */
export function Line({ title, detail, right, left, onPress, on, id, chevron = true }: { title: string; detail?: string; right?: ReactNode; left?: ReactNode; onPress?: () => void; on?: boolean; id?: string; chevron?: boolean }) {
  const skin = useSkin(), roomy = useRoomy(), inside = (
    <>
      {left}
      <View style={s.grow}><T k="strong">{title}</T>{detail ? <T k="small" c="soft">{detail}</T> : null}{roomy && right ? <View style={s.under}>{right}</View> : null}</View>
      {roomy ? null : right}
      {onPress && chevron ? <Icon name={on ? 'check' : 'chevron-right'} size={px.iconSmall} color={on ? skin.go : skin.soft} /> : null}
    </>
  );
  if (!onPress) return <View style={s.line}>{inside}</View>;
  return <Pressable testID={id ?? slug(title)} accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={({ pressed }) => [s.line, pressed && s.pressed]}>{inside}</Pressable>;
}
export function Switch({ label, detail, on, onPress, id, locked }: { label: string; detail?: string; on: boolean; onPress: () => void; id?: string; /** Needed for this kind of help, so it cannot be turned off here. */ locked?: string }) {
  const skin = useSkin();
  return (
    <Pressable testID={id ?? `switch-${slug(label)}`} accessibilityRole="switch" accessibilityState={{ checked: on, disabled: !!locked }} disabled={!!locked} onPress={onPress} style={({ pressed }) => [s.line, pressed && s.pressed]}>
      <View style={s.grow}><T k="strong" c={on ? 'ink' : 'soft'}>{label}</T>{locked ?? detail ? <T k="small" c="soft">{locked ?? detail}</T> : null}</View>
      <View style={[s.switch, { backgroundColor: on ? skin.go : skin.deep }, locked ? s.faded : null]}><View style={[s.knob, { backgroundColor: skin.raised, transform: [{ translateX: on ? px.switchWide - px.knob - px.knobPad * 2 : 0 }] }]} /></View>
    </Pressable>
  );
}
/** What the trainer may see, chosen by the person. */
export function Shares({ api: [a, act], ids }: { api: Api; ids: readonly Share[] }) {
  return <View>{ids.map((id) => <Switch key={id} id={`share-${id}`} label={SHARES[id].label} detail={SHARES[id].detail} on={a.shares.includes(id)} onPress={() => act({ type: 'share', id })} />)}</View>;
}
export function Stepper({ value, unit, onStep, id }: { value: number; unit: string; onStep: (by: -1 | 1) => void; id: string }) {
  const skin = useSkin(), button = (icon: 'minus' | 'plus', by: -1 | 1) => (
    <Pressable testID={`${id}-${icon}`} accessibilityRole="button" accessibilityLabel={`${by < 0 ? 'Fewer' : 'More'} ${unit}`} onPress={() => onStep(by)} style={({ pressed }) => [s.step, { backgroundColor: skin.quiet }, pressed && s.pressed]}><Icon name={icon} size={px.icon} color={skin.ink} /></Pressable>
  );
  return <View style={s.stepper}>{button('minus', -1)}<View style={s.stepValue} accessible accessibilityLabel={`${value} ${unit}`}><T k="number" style={s.tabular}>{String(value)}</T><T k="tag" c="soft">{unit}</T></View>{button('plus', 1)}</View>;
}
/** A place to write, with Send beside it. Tappable answers always stand near it. */
export function Field({ placeholder, onSend, id = 'field', start = '' }: { placeholder: string; onSend: (words: string) => void; id?: string; start?: string }) {
  const skin = useSkin(), roomy = useRoomy(), { fontScale } = useTextScale(), by = Math.min(fontScale, px.big), [words, setWords] = useState(start), send = () => { if (words.trim()) { onSend(words.trim()); setWords(''); } };
  return (
    <View style={[s.field, { backgroundColor: skin.raised, borderColor: skin.line, borderRadius: skin.radius }]}>
      <TextInput testID={id} accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={skin.soft} value={words} onChangeText={setWords} onSubmitEditing={send} maxLength={400} multiline numberOfLines={roomy && placeholder.length > px.hintLine ? 2 : 1} allowFontScaling={false}
        style={[s.input, { fontFamily: skin.text, fontSize: skin.type.body[0] * by, lineHeight: skin.type.body[1] * by, color: skin.ink }]} />
      <Pressable testID={`${id}-send`} accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !words.trim() }} onPress={send} style={({ pressed }) => [s.send, { backgroundColor: words.trim() ? skin.go : skin.quiet }, pressed && s.pressed]}><Icon name="send" size={px.iconSmall} color={words.trim() ? skin.onGo : skin.soft} /></Pressable>
    </View>
  );
}

/* ---------------- who is speaking ---------------- */

/** A round mark with a letter: always a person. */
export function Disc({ who, size = px.disc }: { who: Trainer; size?: number }) {
  const skin = useSkin(), letter = size * 0.44;
  return <View style={[s.mark, { width: size, height: size, borderRadius: size, backgroundColor: skin.deep }]}><Text allowFontScaling={false} style={{ fontFamily: skin.bold, fontSize: letter, color: skin.ink }}>{trainerOf(who).letter}</Text></View>;
}
/** A square mark with an F: always the app. */
export function AppMark({ size = px.disc }: { size?: number }) {
  const skin = useSkin(), letter = size * 0.44;
  return <View style={[s.mark, { width: size, height: size, borderRadius: size * px.appRadius, borderWidth: px.ring, borderColor: skin.ink }]}><Text allowFontScaling={false} style={{ fontFamily: skin.bold, fontSize: letter, color: skin.ink }}>F</Text></View>;
}
/** Says who is answering, in words as well as by shape. */
export function By({ who, note, size, right }: { who: Trainer | 'app'; note?: string; size?: number; right?: ReactNode }) {
  const app = who === 'app', roomy = useRoomy();
  return (
    <H g={3} style={s.by}>
      {app ? <AppMark size={size} /> : <Disc who={who} size={size} />}
      <View style={s.grow}><T k="strong">{app ? 'Form’s coach' : trainerOf(who).name}</T><T k="small" c="soft">{note ?? (app ? 'The app, not a person' : 'A person, not the app')}</T>{roomy && right ? <View style={s.under}>{right}</View> : null}</View>
      {roomy ? null : right}
    </H>
  );
}
/** A small label: Sample, Example, New. */
export function Tag({ children, fill }: { children: string; fill?: string }) { const skin = useSkin(); return <View style={[s.tag, { backgroundColor: fill ?? skin.quiet }]}><T k="tag" c="soft">{children}</T></View>; }

/* ---------------- things every version has ---------------- */

/** What just changed, with Undo beside it. It stands where the change happened. */
export function Undo({ api: [a, act], onUndo }: { api: Api; onUndo?: () => void }) {
  const skin = useSkin(); if (!a.undo) return null;
  return (
    <Enter key={a.undo.text} style={[s.undo, { backgroundColor: skin.tint, borderRadius: skin.radius }]}>
      <Icon name="circle-check" size={px.icon} color={skin.go} /><T k="strong" live style={s.grow}>{a.undo.text}</T><Lnk label="Undo" onPress={() => { act({ type: 'undo' }); onUndo?.(); }} />
    </Enter>
  );
}
/** Opens in place, so nobody loses where they were. */
export function Fold({ label, children, id, start = false }: { label: string; children: ReactNode; id?: string; start?: boolean }) {
  const skin = useSkin(), [open, setOpen] = useState(start);
  return (
    <View>
      <Pressable testID={id ?? slug(label)} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={({ pressed }) => [s.link, pressed && s.pressed]}>
        <T k="strong" c="go" style={s.shrink}>{label}</T><Icon name={open ? 'chevron-up' : 'chevron-down'} size={px.iconSmall} color={skin.go} />
      </Pressable>
      {open ? <Enter style={s.foldIn}>{children}</Enter> : null}
    </View>
  );
}
/** Why someone can be trusted, as this version assumes it. */
export function Checks({ version }: { version: number }) {
  const skin = useSkin();
  return <V g={2}>{CHECKS[version].map((x) => <H key={x} g={2.5} top><View style={s.checkIcon}><Icon name="check" size={px.iconSmall} color={skin.go} /></View><T k="small" style={s.grow}>{x}</T></H>)}<T k="tag" c="soft">Sample checks. How trainers are checked is not decided yet.</T></V>;
}
/** Pain is never a question for a trainer. What is urgent comes first, and there is always a way on. */
export function Hurts({ onBack, back = 'It doesn’t hurt, I’m only unsure' }: { onBack: () => void; back?: string }) {
  const skin = useSkin(), [out, setOut] = useState(false);
  return (
    <V g={3} style={[s.hurts, { backgroundColor: skin.warn, borderRadius: skin.radius }]} testID="hurts">
      <T k="head" head live>{out ? 'Left out for today' : 'Stop this movement for today'}</T>
      <T>Get help right away for chest pain, trouble breathing, fainting, or sudden weakness or numbness.</T>
      {out ? <Lnk label="Undo" onPress={() => setOut(false)} id="undo-out" /> : <Btn small kind="go" label="Leave it out today" onPress={() => setOut(true)} id="leave-out" />}
      <T>{out ? 'The rest of your workout stays. If it hurts again, see a doctor or physiotherapist before you try this one.' : 'A trainer teaches movement and can’t tell you why something hurts. A doctor or physiotherapist can.'}</T>
      {out ? null : <Lnk label={back} onPress={onBack} id="not-hurt" />}
    </V>
  );
}
/** In this preview time does not pass by itself; this jumps to when something has arrived. */
export function Later({ label, onPress, id = 'later' }: { label: string; onPress: () => void; id?: string }) {
  const skin = useSkin();
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={`Preview: ${label}`} onPress={onPress} style={({ pressed }) => [s.later, { borderColor: skin.soft, borderRadius: skin.radius, backgroundColor: skin.paper }, pressed && s.pressed]}>
      <Icon name="clock-3" size={px.iconSmall} color={skin.soft} /><T k="small" c="soft" style={s.shrink}>{`Preview: ${label}`}</T>
    </Pressable>
  );
}
/** A panel from the foot of the screen, for a choice that belongs to what is behind it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const skin = useSkin(), { calm, tall } = usePhone(), p = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (open) { p.setValue(0); Animated.timing(p, { toValue: 1, duration: calm ? px.fadeMs : px.sheetMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); } }, [open, p, calm]);
  if (!open) return null;
  return (
    <View style={s.over} accessibilityViewIsModal testID={`sheet-${slug(title)}`}>
      <Animated.View style={[s.fillAbs, { backgroundColor: scrimColor, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0, px.scrim] }) }]}><Pressable style={s.fill} onPress={onClose} accessibilityLabel="Close" /></Animated.View>
      <Animated.View style={[s.sheet, { backgroundColor: skin.paper, borderTopLeftRadius: skin.radius, borderTopRightRadius: skin.radius, paddingBottom: tall ? px.homeHigh : px.homeLow, opacity: calm ? p : 1, transform: calm ? [] : [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [px.sheetFrom, 0] }) }] }]}>
        <H between style={{ paddingHorizontal: skin.gutter, paddingTop: sp(3) }}><T k="head" head style={s.grow}>{title}</T><IconBtn icon="x" label="Close" onPress={onClose} id="sheet-close" /></H>
        <ScrollView style={s.shrink} contentContainerStyle={{ paddingHorizontal: skin.gutter, paddingBottom: sp(4) }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </Animated.View>
    </View>
  );
}
export function Credit() { return <T k="tab" c="soft" style={s.credit}>3D body: Blender Studio Human Base Meshes, CC0</T>; }
export { Icon };
export type { IconName };
/** Keeps a value for the length of one visit, for things that must not start again on a redraw. */
export const useOnce = <X,>(make: () => X): X => useMemo(make, []); // eslint-disable-line react-hooks/exhaustive-deps

/** The browser's own ring would double the field's border; the field itself shows where you are. */
const NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;
const s = StyleSheet.create({
  under: { flexDirection: 'row', paddingTop: sp(1) },
  fill: { flex: 1 }, fillAbs: StyleSheet.absoluteFill, grow: { flex: 1 }, shrink: { flexShrink: 1 }, row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, between: { justifyContent: 'space-between' }, alignTop: { alignItems: 'flex-start' },
  textCenter: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] }, faded: { opacity: px.faded }, pressed: { opacity: px.pressed }, hug: { alignSelf: 'flex-start' }, selfCenter: { alignSelf: 'center' },
  scroll: { paddingBottom: sp(6) }, foot: { paddingTop: sp(2), paddingBottom: sp(2), gap: sp(2) },
  status: { height: px.statusHigh, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: px.statusPad, paddingTop: px.statusTop },
  island: { position: 'absolute', top: px.islandTop, left: px.half, marginLeft: -px.island / 2, width: px.island, height: px.islandHigh, borderRadius: px.islandHigh, backgroundColor: black },
  homeBar: { position: 'absolute', bottom: sp(2), alignSelf: 'center', width: px.homeBar, height: px.homeBarHigh, borderRadius: px.homeBarHigh },
  top: { minHeight: px.target, flexDirection: 'row', alignItems: 'center' }, topGap: { width: px.target },
  tabs: { flexDirection: 'row', height: px.tabs, paddingTop: sp(1) }, tab: { flex: 1, alignItems: 'center' }, tabPill: { width: px.tabPill, height: px.tabPillHigh, borderRadius: px.round, alignItems: 'center', justifyContent: 'center' },
  tabNote: { position: 'absolute', top: -sp(10), alignSelf: 'center', left: px.fifth, right: px.fifth, alignItems: 'center', borderRadius: px.round, paddingVertical: sp(1.5) },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(2), paddingVertical: sp(2) }, link: { minHeight: px.target, flexDirection: 'row', alignItems: 'center', gap: sp(1.5), alignSelf: 'flex-start' },
  iconBtn: { width: px.target, height: px.target, borderRadius: px.round, alignItems: 'center', justifyContent: 'center' }, chip: { minHeight: px.target, paddingHorizontal: sp(4), paddingVertical: sp(2), borderRadius: px.round, flexDirection: 'row', alignItems: 'center', gap: sp(2), maxWidth: '100%' },
  line: { minHeight: px.target, paddingVertical: sp(2.5), flexDirection: 'row', alignItems: 'center', gap: sp(3) }, switch: { width: px.switchWide, height: px.switchHigh, borderRadius: px.round, padding: px.knobPad }, knob: { width: px.knob, height: px.knob, borderRadius: px.round },
  step: { width: px.step, height: px.step, borderRadius: px.round, alignItems: 'center', justifyContent: 'center' }, stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepValue: { alignItems: 'center', minWidth: px.step },
  field: { flexDirection: 'row', alignItems: 'flex-end', borderWidth: px.hair, padding: sp(1), paddingLeft: sp(4) }, input: { flex: 1, minHeight: px.target, maxHeight: px.fieldMost, paddingVertical: sp(2.5), ...NO_OUTLINE }, send: { width: px.target, height: px.target, borderRadius: px.round, alignItems: 'center', justifyContent: 'center' },
  mark: { alignItems: 'center', justifyContent: 'center' }, by: { flexShrink: 1 }, tag: { borderRadius: px.round, paddingHorizontal: sp(2.5), paddingVertical: sp(0.5), alignSelf: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: sp(2), paddingHorizontal: sp(4) }, foldIn: { paddingBottom: sp(2) }, checkIcon: { paddingTop: sp(0.5) }, hurts: { padding: sp(5) },
  later: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(2), minHeight: px.small, borderWidth: px.hair, borderStyle: 'dashed', paddingHorizontal: sp(4), alignSelf: 'center' },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', zIndex: px.layerSheet }, sheet: { maxHeight: px.sheetMost }, credit: { paddingTop: sp(6) },
});
