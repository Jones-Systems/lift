import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import type { Plan, Profile } from '../contract';
import type { PageContent } from '../intake/Page';
import type { EditTarget } from '../intake/Preview';
import { p, Txt } from './kit';
import { plural, type PacePlan } from './model';
import { Counter, settle, Tap, useStill } from './motion';
import { u } from './setup.tokens';

/** What every setup question is given. The answers and where they lead live in the intake. */
export type Setup = {
  profile: Profile; plan: PacePlan; today: Date;
  update(changes: Partial<Profile>): void;
  /** Opens one part of the plan on its own page. */
  edit(step: EditTarget): void;
};
export type Words = Pick<PageContent, 'title' | 'lead'> & { primary?: string; hint?: string; secondary?: string; note?: string };

/** A short phone, where pictures make way for the answers. */
export const useShort = () => useWindowDimensions().height < u.show.short;

/** One answer. Choosing the one that is already chosen does nothing, so it never buzzes twice. */
export function Pick({ label, checked, choose, children, style, testID, give }: {
  label: string; checked: boolean; choose(): void; children: ReactNode; style?: StyleProp<ViewStyle>; testID: string; give?: number;
}) {
  return (
    <Tap role="radio" label={label} state={{ checked }} testID={testID} give={give} style={style}
      onPress={() => { if (checked) return; haptic('selection'); choose(); }}>
      {children}
    </Tap>
  );
}

export function Group({ label, children, style }: { label: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={style}>{children}</View>;
}

/** The mark beside an answer. It keeps its place when the answer is not chosen, so words never shift. */
export function Chosen({ on }: { on: boolean }) {
  return <View style={[s.mark, on && s.marked]}>{on && <Icon name="check" size={p.size.dot + p.space.xs} color={p.theme.onAction} />}</View>;
}

type Spot = { x: number; y: number; width: number; height: number };
/** The lighter patch under the chosen answer. It slides from one answer to the next. */
function usePatch(at: number) {
  const still = useStill();
  const [spots, setSpots] = useState<Record<number, Spot>>({});
  const spot = spots[at];
  const x = useSharedValue(0); const y = useSharedValue(0); const wide = useSharedValue(0); const high = useSharedValue(0);
  const placed = useRef<number>(undefined);
  useEffect(() => {
    if (!spot) return;
    const go = (value: number) => still || placed.current === undefined || placed.current === at ? value : withSpring(value, settle);
    x.value = go(spot.x); y.value = go(spot.y); wide.value = go(spot.width); high.value = go(spot.height);
    placed.current = at;
  }, [at, high, spot, still, wide, x, y]);
  const place = useAnimatedStyle(() => ({ width: wide.value, height: high.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const measure = (i: number) => ({ nativeEvent: { layout } }: { nativeEvent: { layout: Spot } }) =>
    setSpots(old => old[i] && old[i].y === layout.y && old[i].height === layout.height && old[i].x === layout.x && old[i].width === layout.width ? old
      : { ...old, [i]: { x: layout.x, y: layout.y, width: layout.width, height: layout.height } });
  return { shown: !!spot, place, measure };
}

export type Answer<T> = { value: T; title: string; detail?: string; /** Read aloud in place of the title. */ spoken?: string; art?: ReactNode };

/** The answers to one question, together on one light surface. */
export function Answers<T extends string>({ label, id, options, value, choose, least = u.answer.least }: {
  label: string; id: string; options: readonly Answer<T>[]; value: T; choose(value: T): void; least?: number;
}) {
  const { shown, place, measure } = usePatch(options.findIndex(option => option.value === value));
  return (
    <Group label={label} style={s.answers}>
      {shown && <Animated.View pointerEvents="none" style={[s.patch, place]} />}
      {options.map((option, i) => (
        <View key={option.value} onLayout={measure(i)}>
          <Pick label={option.spoken ?? option.title} checked={option.value === value} choose={() => choose(option.value)} testID={`intake-${id}-${option.value}`} give={0.985}
            style={[s.answer, { minHeight: least }]}>
            {option.art}
            <View style={s.fill}>
              <Txt role="strong">{option.title}</Txt>
              {!!option.detail && <Txt role="small" color={p.theme.muted}>{option.detail}</Txt>}
            </View>
            <Chosen on={option.value === value} />
          </Pick>
        </View>
      ))}
    </Group>
  );
}

/** A few short answers side by side, with a patch that slides to the chosen one. */
export function Segments<T extends string | number>({ label, id, options, value, choose }: {
  label: string; id: string; options: readonly { value: T; text: string; spoken?: string }[]; value: T; choose(value: T): void;
}) {
  const { shown, place, measure } = usePatch(options.findIndex(option => option.value === value));
  const still = useStill();
  // The lettering turns light as the patch arrives beneath it, not before.
  const [lit, setLit] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLit(value), still ? 0 : u.segment.arrive);
    return () => clearTimeout(timer);
  }, [still, value]);
  return (
    <Group label={label} style={s.segments}>
      {shown && <Animated.View pointerEvents="none" style={[s.patch, s.thumb, place]} />}
      {options.map((option, i) => (
        <View key={option.value} style={s.fill} onLayout={measure(i)}>
          <Pick label={option.spoken ?? option.text} checked={option.value === value} choose={() => choose(option.value)} testID={`intake-${id}-${option.value}`} style={s.segment}>
            <Txt role="strong" center color={option.value === lit ? p.theme.onAction : p.theme.ink}>{option.text}</Txt>
          </Pick>
        </View>
      ))}
    </Group>
  );
}

/** Slides its content in a short way whenever `on` changes. It never plays on arrival, and the content is there throughout. */
export function Fresh({ on, children, style, from = 'below' }: { on: string | number; children: ReactNode; style?: StyleProp<ViewStyle>; from?: 'below' | 'right' }) {
  const still = useStill();
  const last = useRef(on);
  const away = useSharedValue(0);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (still) return;
    away.value = 1;
    away.value = withSpring(0, settle);
  }, [away, on, still]);
  const motion = useAnimatedStyle(() => ({
    opacity: 1 - away.value * 0.6,
    transform: [{ translateX: from === 'right' ? away.value * u.answer.slide * 2 : 0 }, { translateY: from === 'below' ? away.value * u.answer.slide : 0 }],
  }));
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

/** Scrolls the page just far enough to show all of a view. The page around it provides this. */
export const RevealContext = createContext<(target: View) => void>(() => {});
/** Something that opened further down. The page follows whenever it grows past the bottom. */
export function Reveal({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reveal = useContext(RevealContext);
  const ref = useRef<View>(null);
  const tall = useRef(0);
  return (
    <View ref={ref} collapsable={false} style={style} onLayout={({ nativeEvent: { layout } }) => {
      const grew = layout.height > tall.current + 1;
      tall.current = layout.height;
      if (grew && ref.current) reveal(ref.current);
    }}>{children}</View>
  );
}

/** A quiet line that opens something underneath it. */
export function Fold({ label, open, toggle, testID }: { label: string; open: boolean; toggle(): void; testID?: string }) {
  return (
    <Tap label={label} state={{ expanded: open }} onPress={toggle} testID={testID} style={s.fold}>
      <Txt role="strong" color={p.theme.accent}>{label}</Txt>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={p.size.iconS} color={p.theme.accent} />
    </Tap>
  );
}

/** A number that rolls when it changes, with its word beside it: "20 min". */
export function Fact({ n, word, size = u.counter.fact }: { n: number; word: string; size?: number }) {
  return (
    <View style={s.fact}>
      <Counter value={`${n}`} label={`${n} ${word}`} size={size} maxScale={2.4} />
      <Txt role="small" color={p.theme.muted}>{word}</Txt>
    </View>
  );
}

/** The plan as it stands, under every question. Its numbers roll when an answer changes them. */
export function SoFar({ profile, plan }: Pick<Setup, 'profile' | 'plan'>) {
  const paused = profile.avoid === 'pause';
  const days = profile.days.length;
  return (
    <View style={s.soFar} testID="intake-so-far" accessible accessibilityLiveRegion="polite"
      accessibilityLabel={paused ? 'Your plan so far. Training is paused.' : `Your plan so far. ${plan.name}, ${plan.minutes} minutes, ${sizeWords(plan)}, ${plural(days, 'day')} a week`}>
      <Fresh on={plan.name} style={s.shrink}><Txt role="small" style={s.bold}>{paused ? 'Training is paused' : plan.name}</Txt></Fresh>
      {!paused && <View style={s.facts}>
        <Fact n={plan.minutes} word="min" />
        <Fact n={plan.total} word={plan.total === 1 ? 'set' : 'sets'} />
        <Fact n={days} word="days" />
      </View>}
    </View>
  );
}

/* ---------- words ---------- */

export const sizeWords = (plan: Plan) => `${plural(plan.moves.length, 'exercise')} and ${plural(plan.total, 'set')}`;
/** "Mon, Wed and Fri" */
export const listWords = (words: readonly string[]) => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? '';

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  bold: { fontFamily: p.theme.bold },
  mark: { width: u.answer.mark, height: u.answer.mark, borderRadius: p.radius.pill, borderWidth: p.size.hair * 1.5, borderColor: p.theme.muted, alignItems: 'center', justifyContent: 'center' },
  marked: { backgroundColor: p.theme.action, borderColor: p.theme.action },
  answers: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, padding: p.space.xs },
  patch: { position: 'absolute', left: 0, top: 0, borderRadius: p.radius.l - p.space.xs, backgroundColor: p.theme.card },
  answer: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingLeft: p.space.ml, paddingRight: p.space.ml, paddingVertical: p.space.s },
  segments: { flexDirection: 'row', backgroundColor: p.theme.soft, borderRadius: p.radius.pill, padding: u.segment.inset },
  segment: { minHeight: u.segment.least, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p.space.xs },
  thumb: { backgroundColor: p.theme.action, borderRadius: p.radius.pill },
  fold: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.size.touch, alignSelf: 'flex-start' },
  fact: { flexDirection: 'row', alignItems: 'baseline', gap: p.space.xs },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.s },
  soFar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: p.space.m, paddingBottom: p.space.sm },
});
