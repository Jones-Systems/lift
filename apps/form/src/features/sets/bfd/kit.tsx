// The parts the ten food takes share: Open Mat's text, buttons, tab bar and page, the line that says what changed with
// Undo beside it, and the one page where numbers, your own amount and the whole feature are changed or turned off.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Pressable, ScrollView, Text, TextInput, View, type AccessibilityRole, type ImageSourcePropType, type ImageStyle, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { CARE, begin, cap, grams, mealRange, palms, say, step, TABLE, takeBack, TRAINING, type Base, type History, type Lead, type MealId, type Prefs, type Range, type Said } from './model';
import { box, ms, raised, size, typeOf, type ColorName, type Palette, type Role, type SkinId } from './tokens';

/* ---------------- look ---------------- */

export type Look = Readonly<{ skin: SkinId; c: Palette; scale: number; big: boolean; short: boolean; reduce: boolean; announce: () => void }>;
export const LookContext = createContext<Look | null>(null);
export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error('A food take needs its look.');
  return look;
}

type TProps = TextProps & { r?: Role; c?: ColorName; center?: boolean };
/** Text already at the chosen size, so a device never scales it twice. */
export function T({ r = 'body', c = 'ink', center, style, ...rest }: TProps) {
  const look = useLook(), base = useMemo(() => ({ ...typeOf(look.skin, r, look.scale), color: look.c[c], ...(center ? { textAlign: 'center' as const } : null) }), [look.skin, look.scale, look.c, r, c, center]);
  return <Text allowFontScaling={false} accessibilityRole={r === 'title' ? 'header' : undefined} style={[base, style]} {...rest} />;
}
export function V({ s = '', style, up, children, testID }: { s?: string; style?: StyleProp<ViewStyle>; /** Raised like Open Mat's panels. */ up?: boolean; children?: ReactNode; testID?: string }) {
  const { c } = useLook();
  return <View testID={testID} style={[box(c, s), up && raised, style]}>{children}</View>;
}
/** Anything tappable. Always at least 44 points high and wide. */
export function Tap({ s = '', label, onPress, id, role = 'button', on, up, disabled, children, style }: { s?: string; label: string; onPress: () => void; id: string; role?: AccessibilityRole; on?: boolean; up?: boolean; disabled?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useLook();
  return (
    <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityState={role === 'button' ? { disabled: !!disabled } : { checked: !!on, disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: size.target, minWidth: size.target }, box(c, s), up && raised, pressed && box(c, 'op70'), disabled && box(c, 'op45'), style]}>
      {children}
    </Pressable>
  );
}
/** Grows a little with the text and is never squeezed by it. */
export function Ico({ n, c = 'main', px = size.icon }: { n: IconName; c?: ColorName; px?: number }) {
  const look = useLook(), by = Math.round(px * Math.min(look.scale, 1.3));
  return <View style={[box(look.c, 'still center mid'), { width: by, height: by }]}><Icon name={n} size={by} color={look.c[c]} /></View>;
}

export function Button({ label, onPress, id, tone = 'main', icon, disabled, grow }: { label: string; onPress: () => void; id: string; tone?: 'main' | 'quiet' | 'line'; icon?: IconName; disabled?: boolean; grow?: boolean }) {
  const skin = { main: 'bg:main', quiet: 'bg:tint', line: 'bg:clear bd:edge' }[tone];
  return (
    <Tap id={id} label={label} onPress={onPress} disabled={disabled} s={`row center mid g8 px24 py12 mh54 r28 fit ${skin}${grow ? ' f1' : ''}`}>
      {icon ? <Ico n={icon} c={tone === 'main' ? 'onMain' : 'main'} px={size.iconSmall} /> : null}
      <T r="button" center c={tone === 'main' ? 'onMain' : 'ink'} style={shrink}>{label}</T>
    </Tap>
  );
}
const shrink: TextStyle = { flexShrink: 1 };
/** Left aligned in a column; `mid` sits level with a button beside it. */
export function Link({ label, onPress, id, icon, hint, end, mid }: { label: string; onPress: () => void; id: string; icon?: IconName; hint?: string; end?: boolean; mid?: boolean }) {
  return (
    <Tap id={id} label={hint ?? label} onPress={onPress} s={`row center g6 py8${end ? ' selfend' : mid ? ' selfmid' : ' self'}`}>
      <T r="strong" c="main" style={shrink}>{label}</T>{icon ? <Ico n={icon} px={size.iconSmall} /> : null}
    </Tap>
  );
}
export function Chip({ label, on, onPress, id, role = 'button', hint, icon }: { label: string; on?: boolean; onPress: () => void; id: string; role?: 'button' | 'radio' | 'checkbox'; hint?: string; icon?: IconName }) {
  return (
    <Tap id={id} label={hint ?? label} role={role} on={on} onPress={onPress} s={`row center g6 px16 py9 r22 fit ${on ? 'bg:main bd:main' : 'bg:card bd:edge'}`}>
      {icon ? <Ico n={icon} c={on ? 'onMain' : 'main'} px={size.iconSmall} /> : null}
      <T r="smallStrong" c={on ? 'onMain' : 'ink'} style={shrink}>{label}</T>
    </Tap>
  );
}
export function Round({ icon, label, onPress, id, tone = 'bg:tint', disabled }: { icon: IconName; label: string; onPress: () => void; id: string; tone?: string; disabled?: boolean }) {
  return <Tap id={id} label={label} onPress={onPress} disabled={disabled} s={`w44 h44 r22 center mid still ${tone}`}><Ico n={icon} c={tone === 'bg:main' ? 'onMain' : 'ink'} px={20} /></Tap>;
}
/** Minus, what it is now, plus. */
export function Steps({ value, onLess, onMore, id, what, less = true, more = true, tone }: { value: string; onLess: () => void; onMore: () => void; id: string; what: string; less?: boolean; more?: boolean; tone?: string }) {
  return (
    <V s="row center g8">
      <Round id={`${id}-less`} icon="minus" label={`Less ${what}`} onPress={onLess} disabled={!less} tone={tone} />
      <V s="mw64 center px4 shrink"><T r="strong" center accessibilityLiveRegion="polite">{value}</T></V>
      <Round id={`${id}-more`} icon="plus" label={`More ${what}`} onPress={onMore} disabled={!more} tone={tone} />
    </V>
  );
}
/** Sideways, past the page's own margin. */
export function Side({ children, gap = 'g10', flush, id }: { children: ReactNode; gap?: string; flush?: boolean; id?: string }) {
  const { c } = useLook();
  return <ScrollView testID={id} horizontal showsHorizontalScrollIndicator={false} style={box(c, flush ? '' : 'mx-22')} contentContainerStyle={box(c, `px22 ${gap}`)} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
export function Field({ value, onChange, onSend, label, id, send = 'Send', left }: { value: string; onChange: (text: string) => void; onSend: () => void; label: string; id: string; send?: string; left?: ReactNode }) {
  const { c, skin, scale } = useLook();
  return (
    <V s="row center g8 bg:card bd:edge r28 pl16 pr5 py5">
      {left}
      <TextInput testID={id} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.soft} allowFontScaling={false} value={value} onChangeText={onChange} onSubmitEditing={onSend} returnKeyType="done" maxLength={160}
        style={[typeOf(skin, 'body', scale), box(c, 'f1 mw0 mh44'), { color: c.ink, outlineWidth: 0 }]} />
      {value.trim() ? <Round id={`${id}-send`} icon="arrow-right" label={send} tone="bg:main" onPress={onSend} /> : null}
    </V>
  );
}

/** Arrives once with a short fade and rise, then stays still. With Reduce Motion it is simply there. */
export function Rise({ children, s = '', wait = 0 }: { children: ReactNode; s?: string; wait?: number }) {
  const { reduce, c } = useLook(), at = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) { at.setValue(1); return undefined; }
    const run = Animated.timing(at, { toValue: 1, duration: ms.move, delay: wait, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [at, reduce, wait]);
  return <Animated.View style={[box(c, s), { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number between 0 and 1 that glides to its new value and stops. */
export function useGlide(to: number): Animated.Value {
  const { reduce } = useLook(), at = useRef(new Animated.Value(to)).current;
  useEffect(() => {
    if (reduce) { at.setValue(to); return undefined; }
    const run = Animated.timing(at, { toValue: to, duration: ms.move, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [at, reduce, to]);
  return at;
}

/* ---------------- photos ---------------- */

/** Public domain and CC0 photographs of ordinary plates; sources in photos/SOURCES.md. */
const photos: Record<MealId | 'blurred', ImageSourcePropType> = {
  yogurt: require('./photos/yogurt.jpg'), oats: require('./photos/oats.jpg'), eggs: require('./photos/eggs.jpg'), peanut: require('./photos/peanut.jpg'), lentil: require('./photos/lentil.jpg'), chicken: require('./photos/chicken.jpg'),
  tuna: require('./photos/tuna.jpg'), salmon: require('./photos/salmon.jpg'), pasta: require('./photos/pasta.jpg'), tofu: require('./photos/tofu.jpg'), blurred: require('./photos/blurred.jpg'),
};
export function Photo({ of, s = '', label }: { of: MealId | 'blurred'; s?: string; label?: string }) {
  const { c } = useLook();
  return <View style={[box(c, `hide bg:quiet ${s}`)]} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}><Image source={photos[of]} resizeMode="cover" style={box(c, 'abs whole') as ImageStyle} /></View>;
}

/* ---------------- what a version remembers ---------------- */

export type Kept<S extends Base> = Readonly<{ now: S; said: Said | null; change: (patch: Partial<S>, said?: Said) => void; go: (view: string) => void; undo: () => void }>;
export function useKept<S extends Base>(start: () => S): Kept<S> {
  const [h, set] = useState<History<S>>(() => begin(start()));
  const change = useCallback((patch: Partial<S>, said?: Said) => set((was) => step(was, patch, said)), []);
  const go = useCallback((view: string) => set((was) => step(was, { view, open: null } as unknown as Partial<S>)), []);
  const undo = useCallback(() => set((was) => takeBack(was)), []);
  return { now: h.now, said: h.said, change, go, undo };
}
const SaidContext = createContext<{ said: Said | null; undo: () => void }>({ said: null, undo: () => undefined });
/** What just changed, in the place it changed, with Undo beside it. */
export function Did({ at, s = '' }: { at: string; s?: string }) {
  const { said, undo } = useContext(SaidContext);
  if (said?.at !== at) return null;
  return (
    <Rise key={said.text} s={`row center g8 ${s}`}>
      <View accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}><V s="row center g8"><Ico n="check" px={size.iconSmall} /><T r="smallStrong" style={shrink}>{said.text}</T></V></View>
      <Tap id="bfd-undo" label={`Undo: ${said.text}`} onPress={undo} s="px10 py8 mid"><T r="smallStrong" c="main" style={underline}>Undo</T></Tap>
    </Rise>
  );
}
const underline: TextStyle = { textDecorationLine: 'underline' };

/* ---------------- the page and the app around it ---------------- */

export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly Readonly<{ id: Tab; label: string; icon: IconName }>[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
function Tabs({ on, onTab }: { on: Tab; onTab: (tab: Tab) => void }) {
  const { c } = useLook();
  return (
    <View accessibilityRole="tablist" style={box(c, 'row bg:card pt6 pb10 px6')}>
      {TABS.map((t) => (
        <Pressable key={t.id} testID={`bfd-tab-${t.id}`} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: t.id === on }} onPress={() => onTab(t.id)} style={({ pressed }) => [box(c, 'f1 center g2 mh48'), pressed && box(c, 'op70')]}>
          <V s={`w56 h30 r15 center mid${t.id === on ? ' bg:tint' : ''}`}><Ico n={t.icon} c={t.id === on ? 'main' : 'soft'} /></V>
          <T r="tab" c={t.id === on ? 'main' : 'soft'} center numberOfLines={1}>{t.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** A page's first line: where you are, one way back, and the way to change how food works. */
export function Head({ title, note, back, onBack, choices, children }: { title?: string; note?: string; back?: string; onBack?: () => void; choices?: () => void; children?: ReactNode }) {
  return (
    <V s="g4 pb4">
      {back || choices || note ? (
        <V s="row center between g12 mh44">
          {back && onBack ? <Tap id="bfd-back" label={`Back to ${back}`} onPress={onBack} s="row center g4 ml-6 pr10 shrink"><Ico n="chevron-left" /><T r="strong" c="main" style={shrink}>{back}</T></Tap> : <T r="smallStrong" c="soft" style={shrink}>{note ?? ''}</T>}
          {choices ? <Tap id="bfd-choices" label="Food choices: numbers, your amount, turn off" onPress={choices} s="w44 h44 r22 center mid still mr-8"><Ico n="settings-2" c="soft" /></Tap> : null}
        </V>
      ) : null}
      {title ? <T r="title">{title}</T> : null}
      {children}
    </V>
  );
}

/** Coach away from food: a few answers to tap and a box to write in. Sample replies that change nothing by themselves. */
function Asked({ food }: { food: boolean }) {
  const [asked, setAsked] = useState<string | null>(null), [words, setWords] = useState('');
  const replies: readonly (readonly [string, RegExp, string])[] = [
    ['Make it shorter', /short|time|quick|minute/i, 'Squats, deadlifts and lunges fit in 20 minutes. Nothing has changed yet. You choose on Workout.'], ['Move it', /move|tomorrow|later|day/i, 'Friday at 5:45 PM is open. You can move it on Plan.'],
    ...(food ? [['What about dinner?', /dinner|eat|food|protein|hungry/i, 'Whatever you were planning is fine. Fish, chicken, tofu, beans or eggs in it would round the day out.'] as const] : []),
  ];
  const send = (q: string) => { if (q.trim()) { setAsked(q.trim()); setWords(''); } };
  return (
    <V s="g12">
      {asked ? <Rise key={asked} s="g8"><V s="selfend bg:main r22 px16 py10 fit"><T c="onMain">{asked}</T></V><V s="self bg:quiet r22 px16 py10 fit"><T accessibilityLiveRegion="polite">{replies.find(([label, re]) => label === asked || re.test(asked))?.[2] ?? 'I can shorten today, or help you move it. This is a sample, so that’s all I know for now.'}</T></V></Rise> : null}
      <V s="row wrap g8">{replies.filter(([label]) => label !== asked).map(([label], i) => <Chip key={label} id={`bfd-coach-${i}`} label={label} onPress={() => send(label)} />)}</V>
      <Field id="bfd-coach-field" label="Ask about today" value={words} onChange={setWords} onSend={() => send(words)} />
    </V>
  );
}

const HOME_NAME: Record<Tab, string> = { today: 'Today', plan: 'Plan', workout: 'Workout', coach: 'Coach', progress: 'Progress' };
/** The other tabs, kept short: enough to show where this take of food lives, and where it stays out of the way. */
function Elsewhere({ tab, home, place, food, onHome }: { tab: Tab; home: Tab; place: string; food: boolean; onHome: () => void }) {
  const words: Record<Tab, readonly [string, readonly string[]]> = {
    today: ['Hello.', [`${TRAINING.today}, ${TRAINING.minutes} minutes`, `Planned for ${TRAINING.at}. It starts when you say so.`]],
    plan: ['This week', ['Monday: Upper body, done', `Today: ${TRAINING.today}, ${TRAINING.at}`, 'Saturday: Full body, 9:00 AM']],
    workout: [TRAINING.today, ['Back squat, 3 sets of 8', 'Romanian deadlift, 3 sets of 8', 'Reverse lunge, 2 sets of 10', 'Calf raise, 2 sets of 12', 'Nothing starts by itself.']],
    coach: ['Coach', [`${TRAINING.today} is planned for ${TRAINING.at}. Want to change anything?`]],
    progress: ['Look what adds up.', ['8 workouts in 4 weeks', '3 planned this week, 1 done']],
  };
  const [title, lines] = words[tab];
  return (
    <V s="px22 pt18 g20">
      <T r="title">{title}</T>
      <V s="g10">{lines.map((l) => <T key={l}>{l}</T>)}</V>
      {tab === 'coach' ? <Asked food={food} /> : null}
      <V s="pt8"><T c="soft">{place}</T><Link id="bfd-go-home" label={`Open ${HOME_NAME[home]}`} icon="chevron-right" onPress={onHome} /></V>
    </V>
  );
}

const LEADS: readonly Readonly<{ id: Lead; name: string }>[] = [{ id: 'grams', name: 'Grams' }, { id: 'palms', name: 'Palms' }, { id: 'words', name: 'Words, no numbers' }];
/** One page, the same in every take: which number leads or none, your own amount, what is private, and off. */
function FoodChoices({ prefs, set, onBack, back, extra }: { prefs: Prefs; set: (patch: Partial<Prefs>, text: string) => void; onBack: () => void; back: string; extra?: ReactNode }) {
  const sample = mealRange('salmon');
  return (
    <V s="px22 pt18 pb24 g22">
      <Head title="Food, your way" back={back} onBack={onBack} />
      {extra}
      <V s="g4">
        <T r="head">What leads</T>
        {LEADS.map((l) => (
          <Tap key={l.id} id={`bfd-lead-${l.id}`} label={`${l.name}: ${say(sample, l.id)}`} role="radio" on={prefs.lead === l.id} onPress={() => set({ lead: l.id }, l.id === 'words' ? 'Numbers are hidden everywhere' : `${l.name} lead now`)} s={`row center g12 py10 px14 mx-14 r20${prefs.lead === l.id ? ' bg:tint' : ''}`}>
            <V s={`w22 h22 r11 center mid ${prefs.lead === l.id ? 'bg:main' : 'bd2:edge'}`}>{prefs.lead === l.id ? <Ico n="check" c="onMain" px={14} /> : null}</V>
            <V s="f1"><T r="strong">{l.name}</T><T r="small" c="soft">{`A salmon dinner: ${say(sample, l.id)}`}</T></V>
          </Tap>
        ))}
        <Did at="lead" />
      </V>
      <V s="g6">
        <T r="head">Your own daily amount</T>
        <V s="row wrap center between g12">
          {prefs.aim === null ? <T style={shrink}>None. Nothing is measured against anything.</T> : <Steps id="bfd-aim" what="protein a day" value={prefs.lead === 'palms' ? palms([prefs.aim, prefs.aim]) : prefs.lead === 'words' ? 'set, hidden' : `${prefs.aim} g`} less={prefs.aim > 40} more={prefs.aim < 200} onLess={() => set({ aim: (prefs.aim ?? 100) - 5 }, 'Your amount changed')} onMore={() => set({ aim: (prefs.aim ?? 100) + 5 }, 'Your amount changed')} />}
          <Link id="bfd-aim-toggle" label={prefs.aim === null ? 'Set one' : 'Remove it'} onPress={() => set({ aim: prefs.aim === null ? 100 : null }, prefs.aim === null ? 'You have an amount now' : 'No daily amount')} />
        </V>
        <Did at="aim" />
        <T r="small" c="soft">You choose it. Form never sets it or raises it.</T>
        <T r="small" c="soft">{CARE}</T>
      </V>
      <V s="g6">
        <V s="row center g8"><Ico n="lock" px={size.iconSmall} /><T r="strong">Only you see food</T></V>
        <T r="small" c="soft">{`It isn’t shown to your group or compared with anyone. ${TABLE}`}</T>
      </V>
      <Button id="bfd-off" tone="line" label="Turn food off" onPress={() => set({ on: false }, 'Food is off')} />
    </V>
  );
}
function Off({ onTurnOn }: { onTurnOn: () => void }) {
  return (
    <V s="px22 pt18 g20">
      <T r="title">Hello.</T>
      <V s="g4"><T r="strong">{`${TRAINING.today}, ${TRAINING.minutes} minutes`}</T><T c="soft">{`Planned for ${TRAINING.at}.`}</T></V>
      <V s="bg:quiet r24 px18 py14 g4"><Did at="off" /><T>Form won’t ask or show anything about food. What you noted is kept, only for you, in case you come back.</T><Link id="bfd-on" label="Turn food on" onPress={onTurnOn} /></V>
    </V>
  );
}

/** The app around one take: its page, whatever stays at the foot, and Open Mat's five tabs. */
export function Frame<S extends Base>({ kept, home, place, extra, foot, bare, children, homeView = 'home', noTabs }: {
  kept: Kept<S>; home: Tab; /** Where food lives in this take, said on the other tabs. */ place: string; extra?: ReactNode; foot?: ReactNode; /** The page scrolls itself. */ bare?: boolean; children: ReactNode; homeView?: string; noTabs?: boolean;
}) {
  const { c, announce } = useLook(), [tab, setTab] = useState<Tab>(home), { now, change, go, said, undo } = kept, { prefs, view } = now, from = useRef(homeView);
  useEffect(announce, [announce, view, tab, prefs.on]);
  if (view !== 'choices') from.current = view;
  const setPrefs = (patch: Partial<Prefs>, text: string) => change({ prefs: { ...prefs, ...patch } } as Partial<S>, { at: 'aim' in patch ? 'aim' : 'on' in patch ? 'off' : 'lead', text });
  const away = tab !== home, choosing = !away && prefs.on && view === 'choices', mine = !away && prefs.on && !choosing;
  const page = away ? <Elsewhere tab={tab} home={home} place={prefs.on ? place : 'Food is off.'} food={prefs.on} onHome={() => setTab(home)} />
    : !prefs.on ? <Off onTurnOn={() => change({ prefs: { ...prefs, on: true }, view: homeView } as unknown as Partial<S>)} />
      : choosing ? <FoodChoices prefs={prefs} set={setPrefs} onBack={() => go(from.current)} back="Food" extra={extra} /> : children;
  return (
    <SaidContext.Provider value={useMemo(() => ({ said, undo }), [said, undo])}>
      <View style={box(c, 'f1')}>
        {mine && bare ? page : <ScrollView key={`${tab}:${prefs.on}:${view}`} style={box(c, 'f1')} contentContainerStyle={box(c, 'grow')} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{page}</ScrollView>}
        {mine ? foot : null}
        {noTabs && mine ? null : <Tabs on={tab} onTab={(t) => { if (t === tab && t === home) go(homeView); setTab(t); }} />}
      </View>
    </SaidContext.Provider>
  );
}
/** A guess on its own line, led by whatever the person chose. */
export const Guess = ({ range, lead, r = 'small', c = 'soft', tail = true }: { range: Range; lead: Lead; r?: Role; c?: ColorName; tail?: boolean }) => <T r={r} c={c}>{cap(say(range, lead, tail))}</T>;
export { grams };
