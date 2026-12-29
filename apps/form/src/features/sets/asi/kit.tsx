// The parts the ten takes share: lettering, buttons, a field, a code, the ways in, and the page they sit on. Each take
// arranges its own screens; only these pieces, the sample data and the rules in model.ts are common.
import { useFonts } from 'expo-font';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SimulatedChrome } from '../../../variants/a/frame';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { size, system, type Kind, type Look } from './look';
import { check, CHECKED, codeOf, grouped, many, PHONE, PHONE_WORKOUTS, send, WAY_NAME, type Checked, type Sent, type Way } from './model';

const NATIVE = Platform.OS !== 'web';
export const useAsiFonts = () => useFonts({ AsiNewsreader400: require('./fonts/Newsreader400.ttf'), AsiNewsreader500: require('./fonts/Newsreader500.ttf') })[0];

/* ---------------- what every part can ask ---------------- */

type Stage = { look: Look; /** Reduce Motion: nothing moves by itself. */ calm: boolean; top: number; bottom: number; /** Tells the page around this one that the screen changed. */ say: () => void };
const StageContext = createContext<Stage | null>(null);
export const StageProvider = StageContext.Provider;
export function useStage(): Stage { const stage = useContext(StageContext); if (!stage) throw new Error('Outside a take'); return stage; }
export const useLook = () => useStage().look;
/** False once text is large enough that things beside each other need to go under each other. */
export const useRoomy = () => useTextScale().fontScale < 1.4;

/** Where someone is in a take, and the way back. */
export function useSteps<S extends string>(first: S) {
  const { say } = useStage(), [trail, setTrail] = useState<readonly S[]>([first]), at = trail[trail.length - 1];
  useEffect(() => { say(); }, [at, say]);
  const go = useCallback((next: S) => setTrail((was) => (was[was.length - 1] === next ? was : [...was, next])), []);
  const back = useCallback(() => setTrail((was) => (was.length > 1 ? was.slice(0, -1) : was)), []);
  /** Goes on without leaving the last screen to come back to. */
  const swap = useCallback((next: S) => setTrail([next]), []);
  return { at, go, back, swap, canGoBack: trail.length > 1 };
}

/* ---------------- lettering ---------------- */

export function T({ kind = 'body', color, center, style, children, ...rest }: TextProps & { kind?: Kind; color?: string; center?: boolean; children: ReactNode }) {
  const look = useLook(), { fontScale } = useTextScale(), { cap, ...base } = look.type[kind], k = Math.min(fontScale, cap);
  const heading = kind === 'hero' || kind === 'title';
  return (
    <Text allowFontScaling={false} {...(heading ? { accessibilityRole: 'header' as const } : {})} {...rest}
      style={[base as TextStyle, { color: color ?? look.ink, fontSize: base.fontSize * k, lineHeight: base.lineHeight * k }, center && s.center, style]}>{children}</Text>
  );
}

/* ---------------- tapping ---------------- */

export function Tap({ label, onPress, style, children, testID, role = 'button', on, disabled, hint }: {
  label: string; onPress: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string; role?: 'button' | 'checkbox' | 'radio' | 'switch' | 'link'; on?: boolean; disabled?: boolean; hint?: string;
}) {
  const state = role === 'checkbox' || role === 'radio' || role === 'switch' ? { checked: !!on, disabled: !!disabled } : { disabled: !!disabled };
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.tap, style, pressed && s.pressed]}>{children}</Pressable>
  );
}
/** Two things beside each other, or one above the other once text is large. */
export function Pair({ children }: { children: ReactNode }) { return <View style={useRoomy() ? s.pair : s.pairTall}>{children}</View>; }
type ButtonLook = 'solid' | 'soft' | 'outline' | 'raise' | 'warn';
export function Btn({ label, onPress, as = 'solid', icon, grow, disabled, testID, style }: { label: string; onPress: () => void; as?: ButtonLook; icon?: IconName; grow?: boolean; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), roomy = useRoomy();
  const fill: Record<ButtonLook, ViewStyle> = {
    // Standard buttons keep the lip they have in the app today.
    solid: { backgroundColor: look.act, ...(look.actLip === look.act ? null : { borderBottomWidth: 4, borderBottomColor: look.actLip }) },
    soft: { backgroundColor: look.mist }, outline: { borderWidth: 1.5, borderColor: look.mistDeep }, raise: { backgroundColor: look.raise }, warn: { backgroundColor: look.warn },
  };
  const color = disabled ? look.soft : as === 'solid' ? look.onAct : as === 'warn' ? look.raise : look.ink;
  return (
    <Tap label={label} onPress={onPress} disabled={disabled} testID={testID} style={[s.button, { borderRadius: look.buttonRound }, fill[as], disabled && { backgroundColor: look.mist, borderBottomColor: look.mist }, grow && roomy && s.grow, style]}>
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <T kind="button" color={color} center style={s.shrink}>{label}</T>
    </Tap>
  );
}
/** Words that can be tapped. */
export function Link({ label, onPress, color, testID, center, icon, style }: { label: string; onPress: () => void; color?: string; testID?: string; center?: boolean; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const look = useLook(), shown = color ?? look.act;
  return (
    <Tap label={label} onPress={onPress} testID={testID} style={[s.link, center && s.linkCenter, style]}>
      {icon ? <Icon name={icon} size={20} color={shown} /> : null}
      <T kind="strong" color={shown} center={center} style={s.shrink}>{label}</T>
    </Tap>
  );
}
export function Tick({ on, color, back, round = true }: { on: boolean; color?: string; back?: string; round?: boolean }) {
  const look = useLook();
  return <View style={[s.tick, { borderRadius: round ? 13 : 8, borderColor: on ? back ?? look.act : look.soft, backgroundColor: on ? back ?? look.act : 'transparent' }]}>{on ? <Icon name="check" size={16} color={color ?? look.onAct} /> : null}</View>;
}
export function Switch({ label, on, onChange, testID }: { label: string; on: boolean; onChange: (on: boolean) => void; testID?: string }) {
  const look = useLook(), { calm } = useStage(), at = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { if (calm) { at.setValue(on ? 1 : 0); return undefined; } const run = Animated.timing(at, { toValue: on ? 1 : 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }); run.start(); return () => run.stop(); }, [at, calm, on]);
  return (
    <Tap label={label} role="switch" on={on} testID={testID} onPress={() => onChange(!on)} style={s.switchTap}>
      <View style={[s.track, { backgroundColor: on ? look.act : look.mistDeep }]}>
        <Animated.View style={[s.knob, { backgroundColor: look.raise, transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
      </View>
    </Tap>
  );
}

/* ---------------- movement that explains a change ---------------- */

/** New words settle in where they belong, once. */
export function Rise({ children, style, from = 8, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; delay?: number }) {
  const { calm } = useStage(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, duration: 260, delay, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }); run.start(); return () => run.stop(); }, [at, calm, delay]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

/* ---------------- the page ---------------- */

export function Page({ children, foot, color, top, testID, center, tabs }: { children: ReactNode; /** Stays at the bottom. */ foot?: ReactNode; color?: string; /** Stays at the top. */ top?: ReactNode; testID?: string; center?: boolean; tabs?: ReactNode }) {
  const { look, top: inset, bottom } = useStage(), back = color ?? look.paper;
  return (
    <View testID={testID} style={[s.fill, { backgroundColor: back, paddingTop: inset }]}>
      {top ? <View style={s.topRow}>{top}</View> : null}
      <ScrollView style={s.fill} contentContainerStyle={[s.content, { gap: look.gap }, center && s.middle, !foot && !tabs && { paddingBottom: bottom + 24 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
      {foot ? <View style={[s.foot, { paddingBottom: tabs ? 12 : Math.max(16, bottom), backgroundColor: back }]}>{foot}</View> : null}
      {tabs}
      <SimulatedChrome />
    </View>
  );
}
export function Top({ back, onBack, right, color }: { back?: string; onBack?: () => void; right?: ReactNode; color?: string }) {
  const look = useLook(), roomy = useRoomy(), ink = color ?? look.ink;
  return (
    <>
      {onBack ? <Tap label={back ? `Back to ${back}` : 'Back'} onPress={onBack} testID="asi-back" style={s.back}><Icon name="chevron-left" size={24} color={ink} />{back ? <T kind="strong" color={ink}>{back}</T> : null}</Tap>
        : roomy || !right ? <T kind="strong" color={ink} style={s.word}>Form</T> : null}
      <View style={s.fill} />
      {right}
    </>
  );
}
export function You({ onPress, color, label = 'You and settings' }: { onPress: () => void; color?: string; label?: string }) {
  const look = useLook();
  return <Tap label={label} onPress={onPress} testID="asi-you" style={[s.you, { backgroundColor: color ?? look.mist }]}><Icon name="user-round" size={22} color={look.ink} /></Tap>;
}
/** One quiet line about what just happened, with the way back beside it. */
export function Slip({ text, onUndo, undo = 'Undo', tone = 'calm', testID, icon }: { text: string; onUndo?: () => void; undo?: string; tone?: 'calm' | 'warn'; testID?: string; icon?: IconName }) {
  const look = useLook(), warn = tone === 'warn';
  return (
    <Rise style={[s.slip, { backgroundColor: warn ? look.warnMist : look.mist, borderRadius: look.round * 0.7 }]}>
      <View style={s.slipIcon}><Icon name={icon ?? (warn ? 'circle-alert' : 'check')} size={20} color={warn ? look.warn : look.act} /></View>
      <T kind="small" accessibilityLiveRegion="polite" testID={testID} color={warn ? look.warn : look.ink} style={s.slipText}>{text}</T>
      {onUndo ? <Link label={undo} onPress={onUndo} testID={testID ? `${testID}-undo` : 'asi-undo'} color={warn ? look.warn : look.act} /> : null}
    </Rise>
  );
}

/* ---------------- typing ---------------- */

export function Field({ label, value, onChange, big, hideLabel, testID, onSubmit, error, style, ...rest }: Omit<TextInputProps, 'onChange' | 'value' | 'style'> & {
  label: string; value: string; onChange: (text: string) => void; big?: boolean; hideLabel?: boolean; onSubmit?: () => void; error?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const look = useLook(), { fontScale } = useTextScale(), kind = big ? look.type.name : look.type.body, k = Math.min(fontScale, 1.5);
  return (
    <View style={[s.field, style]}>
      {hideLabel ? null : <T kind="small" color={look.soft}>{label}</T>}
      <TextInput {...rest} testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} onSubmitEditing={onSubmit} placeholderTextColor={look.soft} allowFontScaling={false}
        style={[s.input, { fontFamily: kind.fontFamily, fontSize: (big ? 21 : 18) * k, color: look.ink, backgroundColor: look.raise, borderColor: error ? look.warn : look.mistDeep, outlineColor: error ? look.warn : look.act, borderRadius: look.round * 0.7 }, big && s.inputBig]} />
    </View>
  );
}

/** One code on its way: what was sent, what was typed, and what came of it. */
export function useCode(to: string, start?: Partial<Sent>, onOk?: () => void, /** Opens with this already typed. */ given = '') {
  const [sent, setSent] = useState<Sent>(() => ({ ...send(to), ...start })), [typed, setTyped] = useState(given), [result, setResult] = useState<Checked | null>(() => (given ? check({ ...send(to), ...start }, given) : null));
  const enter = (raw: string) => {
    let code = raw.replace(/\D/g, '');
    // Typing over a code that was turned down starts a fresh one.
    if (result && result !== 'ok') code = code.length > 6 ? code.slice(6) : code.length === 6 && code !== typed ? code : '';
    code = code.slice(0, 6); setTyped(code);
    if (code.length < 6) { setResult(null); return; }
    const next = result === 'stop' ? 'stop' : check(sent, code); setResult(next);
    if (next === 'ok') onOk?.(); else setSent({ ...sent, tries: sent.tries + 1 });
  };
  /** The first code to somewhere. `again` is for another one, which leaves an earlier one behind. */
  const begin = (other = sent.to) => { setSent(send(other)); setTyped(''); setResult(null); };
  const again = (other = sent.to) => { setSent(send(other, sent)); setTyped(''); setResult(null); };
  return { sent, typed, result, enter, begin, again, problem: result && result !== 'ok' ? CHECKED[result] : null };
}
export type CodeState = ReturnType<typeof useCode>;
/** The code, and above the keyboard what the phone offers from the message that just came. */
export function Code({ code, from, shape = 'cells' }: { code: CodeState; from: 'Messages' | 'Mail'; shape?: 'cells' | 'line' | 'pair' }) {
  const look = useLook(), { fontScale } = useTextScale(), k = Math.min(fontScale, 1.3), bad = !!code.problem, digits = Array.from({ length: 6 }, (_, i) => code.typed[i] ?? '');
  const cell = (d: string, i: number) => (
    <View key={i} style={[s.cell, shape === 'line' && s.cellLine, { minHeight: 58 * k, borderRadius: shape === 'line' ? 0 : look.round * 0.6, backgroundColor: shape === 'line' ? 'transparent' : look.raise, borderColor: bad ? look.warn : i === code.typed.length ? look.act : look.mistDeep }]}>
      <T kind="name" color={bad ? look.warn : look.ink} style={{ fontSize: 26 * k, lineHeight: 32 * k, fontVariant: ['tabular-nums'] }}>{d || ' '}</T>
    </View>
  );
  const offer = (value: string, old?: boolean) => (
    <Tap key={value} label={`Use code ${grouped(value)} from ${from}${old ? ', the earlier one' : ''}`} onPress={() => code.enter(value)} testID={old ? 'asi-code-old' : 'asi-code-offer'} style={[s.offer, { backgroundColor: look.mist }]}>
      <T kind="small" color={look.soft}>{old ? 'Earlier' : `From ${from}`}</T><T kind="strong">{grouped(value)}</T>
    </Tap>
  );
  return (
    <View style={s.codeBox}>
      <View>
        <View style={s.cells} importantForAccessibility="no-hide-descendants" aria-hidden>{shape === 'pair' ? <>{digits.slice(0, 3).map(cell)}<View style={s.cellGap} />{digits.slice(3).map((d, i) => cell(d, i + 3))}</> : digits.map(cell)}</View>
        <TextInput testID="asi-code" accessibilityLabel="Six-digit code" value={code.typed} onChangeText={code.enter} keyboardType="number-pad" inputMode="numeric" autoComplete="one-time-code" textContentType="oneTimeCode" caretHidden
          style={[StyleSheet.absoluteFill, s.ghost]} />
      </View>
      {code.problem ? <T kind="small" color={look.warn} accessibilityLiveRegion="assertive" testID="asi-code-problem">{code.problem}</T> : null}
      {code.result === 'ok' ? null : (
        <View style={s.offers}>
          {code.result === 'stop' || (code.result === 'old' && code.sent.stale) ? null : offer(codeOf(code.sent))}
          {code.sent.round > 0 ? offer(codeOf(code.sent, 1), true) : null}
          <Link label="Send a new one" testID="asi-code-again" onPress={() => code.again()} />
        </View>
      )}
    </View>
  );
}

/* ---------------- the ways in ---------------- */

export function Mark({ way, box = 20, color }: { way: Way; box?: number; color: string }) {
  if (way === 'email') return <Icon name="mail" size={box} color={color} />;
  if (way === 'text') return <Icon name="message-square" size={box} color={color} />;
  if (way === 'apple') return <Svg width={box} height={box} viewBox="0 0 24 24"><Path fill={color} d={APPLE} /></Svg>;
  return <Svg width={box} height={box} viewBox="0 0 18 18">{GOOGLE.map(([fill, d]) => <Path key={fill} fill={fill} d={d} />)}</Svg>;
}
/** One way in. Apple and Google are always the same size and weight as each other. */
export function WayBtn({ way, onPress, label, shape = 'wide', last, testID }: { way: Way; onPress: () => void; label?: string; shape?: 'wide' | 'half' | 'plain'; /** This phone remembers it. */ last?: boolean; testID?: string }) {
  const look = useLook(), roomy = useRoomy(), brand = way === 'apple' || way === 'google', text = label ?? (shape === 'half' ? WAY_NAME[way] : way === 'text' ? 'Text me a code' : way === 'email' ? 'Use my email' : `Continue with ${WAY_NAME[way]}`);
  return (
    <Tap label={last ? `${text}, used last time` : text} onPress={onPress} testID={testID ?? `asi-way-${way}`}
      style={[s.way, { borderRadius: look.buttonRound }, brand ? { backgroundColor: look.raise, borderWidth: 1.5, borderColor: look.ink } : { backgroundColor: look.mist }, shape === 'half' && roomy && s.grow, shape === 'plain' && s.wayPlain]}>
      <Mark way={way} color={look.ink} /><T kind="button" style={s.shrink}>{text}</T>
      {last ? <T kind="small" color={look.soft}>Last time</T> : null}
    </Tap>
  );
}
/** Stands in for the sheet Apple or Google draws over the app. Turning it down changes nothing. */
export function SystemSheet({ way, onDone, onCancel, note }: { way: 'apple' | 'google'; onDone: () => void; onCancel: () => void; note?: string }) {
  const { bottom } = useStage(), name = WAY_NAME[way];
  return (
    <View style={[StyleSheet.absoluteFill, s.sheetBack]} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onCancel} style={[StyleSheet.absoluteFill, { backgroundColor: system.shade }]} />
      <Rise from={40} style={[s.sheet, { paddingBottom: Math.max(20, bottom) }]}>
        <Mark way={way} box={34} color={system.ink} />
        <T kind="name" center color={system.ink}>Use your {name} account with Form?</T>
        <T kind="small" center color={system.soft}>{note ?? (way === 'apple' ? 'Apple’s own sheet opens here. You can hide your email on it.' : 'Google’s own page opens here.')}</T>
        <Tap label="Continue" testID="asi-system-ok" onPress={onDone} style={[s.sheetButton, { backgroundColor: system.act }]}><T kind="button" color={system.card}>Continue</T></Tap>
        <Tap label="Cancel" testID="asi-system-cancel" onPress={onCancel} style={s.sheetButton}><T kind="button" color={system.act}>Cancel</T></Tap>
      </Rise>
    </View>
  );
}
/** Remembers which provider's sheet is open. */
export function useSystem(onDone: (way: 'apple' | 'google') => void, onCancel?: (way: 'apple' | 'google') => void) {
  const [open, setOpen] = useState<'apple' | 'google' | null>(null);
  const sheet = open ? <SystemSheet way={open} onDone={() => { const way = open; setOpen(null); onDone(way); }} onCancel={() => { const way = open; setOpen(null); onCancel?.(way); }} /> : null;
  return { ask: setOpen, sheet };
}

/* ---------------- a guest's own way out ---------------- */

/** Takes away everything Form keeps on this phone, after saying what that is. For a moment it can be brought back. */
export function Erase({ gone, onGone, onBack, what = `${many(PHONE.workouts, 'workout')}, your plan and your weights` }: { gone: boolean; onGone: () => void; onBack: () => void; /** What would go, in words. */ what?: string }) {
  const look = useLook(), [asking, setAsking] = useState(false);
  if (gone) return <Slip text="Removed from this phone." onUndo={() => { setAsking(false); onBack(); }} testID="asi-erased" />;
  if (!asking) return <Link label="Remove everything on this phone" onPress={() => setAsking(true)} color={look.warn} testID="asi-erase" />;
  return (
    <Rise style={[s.erase, { backgroundColor: look.warnMist, borderRadius: look.round }]}>
      <T>{what} would go for good. Nobody else has a copy.</T>
      <Pair><Btn grow as="warn" label="Remove it" testID="asi-erase-yes" onPress={onGone} /><Btn grow as="outline" label="Keep it" onPress={() => setAsking(false)} /></Pair>
    </Rise>
  );
}

/* ---------------- a little real training ---------------- */

const NEXT = PHONE_WORKOUTS[1];
/** The next workout, one set at a time. It never starts by itself. */
export function useSession(start = 0) {
  const [done, setDone] = useState(start), plan = NEXT.moves.flatMap((m) => Array.from({ length: m.sets }, (_, i) => ({ ...m, set: i + 1 })));
  return { name: NEXT.name, minutes: NEXT.minutes, done, total: plan.length, now: plan[done] ?? null, moves: NEXT.moves, log: () => setDone((n) => Math.min(plan.length, n + 1)), undo: () => setDone((n) => Math.max(0, n - 1)), set: setDone };
}
export type Session = ReturnType<typeof useSession>;
/** The set in hand. The numbers and the button keep their places, with room for Undo already there; the sets go sideways. */
export function SetNow({ session }: { session: Session }) {
  const look = useLook(), { now, done, total } = session;
  return (
    <View style={s.set}>
      <View style={s.setTop}>
        <View style={s.fill}>
          <T kind="name">{now ? now.name : `${session.name}, done`}</T>
          <T kind="body" color={look.soft}>{now ? `Set ${now.set} of ${now.sets} · ${now.reps} reps${now.weight ? ` · ${now.weight}` : ''}` : `${many(total, 'set')} logged`}</T>
        </View>
        <View style={s.setUndo}>{done ? <Link label="Undo" onPress={session.undo} testID="asi-log-undo" /> : null}</View>
      </View>
      <View style={s.pips} importantForAccessibility="no-hide-descendants" aria-hidden>{Array.from({ length: total }, (_, i) => <View key={i} style={[s.pip, { backgroundColor: i < done ? look.act : look.mistDeep }]} />)}</View>
      <Btn label={now ? 'Log this set' : 'All logged'} disabled={!now} onPress={session.log} testID="asi-log" />
    </View>
  );
}

const APPLE = 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';
const GOOGLE = [
  ['#4285F4', 'M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z'],
  ['#34A853', 'M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z'],
  ['#FBBC05', 'M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z'],
  ['#EA4335', 'M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z'],
] as const;

const s = StyleSheet.create({
  fill: { flex: 1 }, center: { textAlign: 'center' }, shrink: { flexShrink: 1 }, grow: { flex: 1 }, pressed: { opacity: 0.7 }, tap: { minHeight: size.target, minWidth: size.target, justifyContent: 'center' },
  button: { minHeight: size.button, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8, paddingVertical: 8 }, linkCenter: { alignSelf: 'center', justifyContent: 'center' },
  tick: { width: 26, height: 26, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  switchTap: { alignItems: 'flex-end' }, track: { width: 52, height: 32, borderRadius: 16, padding: 3 }, knob: { width: 26, height: 26, borderRadius: 13 },
  topRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: size.gutter }, back: { flexDirection: 'row', alignItems: 'center', marginLeft: -8, paddingRight: 12, gap: 2 }, word: { letterSpacing: 0.2 },
  you: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center' },
  content: { paddingHorizontal: size.gutter, paddingTop: 12, paddingBottom: 20, flexGrow: 1 }, middle: { justifyContent: 'center' },
  foot: { paddingHorizontal: size.gutter, paddingTop: 10, gap: 6 },
  slip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 14, minHeight: 52 }, slipIcon: { width: 20 }, slipText: { flex: 1, paddingVertical: 12 },
  field: { gap: 6 }, input: { minHeight: 54, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 12 }, inputBig: { minHeight: 68, paddingHorizontal: 20 },
  codeBox: { gap: 14 }, cells: { flexDirection: 'row', gap: 8 }, cell: { flex: 1, minWidth: 0, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' }, cellLine: { borderWidth: 0, borderBottomWidth: 2, borderRadius: 0 }, cellGap: { width: 6 },
  ghost: { opacity: 0.02 }, offers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }, offer: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  way: { minHeight: size.button, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, wayPlain: { justifyContent: 'flex-start' },
  sheetBack: { justifyContent: 'flex-end' }, sheet: { backgroundColor: system.sheet, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 28, paddingHorizontal: 24, gap: 14, alignItems: 'center' },
  sheetButton: { alignSelf: 'stretch', borderRadius: 14, minHeight: 52, alignItems: 'center' },
  erase: { padding: 18, gap: 14 }, pair: { flexDirection: 'row', gap: 10 }, pairTall: { gap: 10 },
  set: { gap: 8 }, setTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 }, setUndo: { minWidth: 52, alignItems: 'flex-end' }, pips: { flexDirection: 'row', gap: 5, marginVertical: 6 }, pip: { flex: 1, height: 8, borderRadius: 4 },
});
