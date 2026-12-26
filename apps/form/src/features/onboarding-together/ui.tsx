// The pieces every step is built from: handed-over content, big soft choices that tie a knot when picked, filled
// question-mark buttons, and the sheet that carries short explanations. Taps always work at once; motion follows.
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon, iconSize, type IconName } from '../shared/icons';
import { Mover, type MoverProps } from './art/Mover';
import type { PersonId } from './art/cast';
import { useLook, Txt } from './look';
import { INFO, type InfoId } from './model';
import { geo, motion, round, sp, stroke, uiGeo as G } from './tokens';

/* ---------------- content handed from side to side ---------------- */

/** 1 when moving forward, -1 when going back: content arrives from the matching side. */
export const DirectionContext = createContext<1 | -1>(1);

/** One item handed in from the side with a small turn, each a beat after the last. Calm look and reduced motion: a short fade. */
export function Hand({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const from = useContext(DirectionContext);
  const x = useSharedValue(still ? 0 : 1);
  // Readable from its very first frame: it slides into place, it never waits to be seen.
  const show = useSharedValue<number>(G.hand.seen);
  useEffect(() => {
    const wait = still ? 0 : Math.min(index, 7) * motion.step;
    show.value = withTiming(1, { duration: motion.calm });
    x.value = withDelay(wait, withSpring(0, motion.hand));
  }, [index, still, show, x]);
  const moved = useAnimatedStyle(() => ({
    opacity: show.value,
    transform: [{ translateX: x.value * from * G.hand.travel }, { rotate: `${x.value * from * G.hand.turn}deg` }],
  }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}

/** Tightens with one small squeeze whenever `on` becomes true. */
export function Knot({ on, children, style }: { on: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const k = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (on && !still) k.value = withSequence(withTiming(G.knot.squeeze, { duration: G.knot.ms }), withSpring(1, motion.knot));
  }, [on, still, k]);
  const pulled = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return <Reanimated.View style={[style, pulled]}>{children}</Reanimated.View>;
}

/** Who stands for you in the pictures. */
export const MeContext = createContext<PersonId>('coral');
/** The moving figure, drawn as whoever stands for you. */
export const Figure = (props: Omit<MoverProps, 'person'>) => <Mover {...props} person={useContext(MeContext)} />;

/** A mark that springs into place when it appears. `soft` is for anything with words: it only settles, and never hides them. */
export function Pop({ children, style, delay = 0, soft }: { children: ReactNode; style?: StyleProp<ViewStyle>; delay?: number; soft?: boolean }) {
  const { still } = useLook();
  const k = useSharedValue<number>(still ? 1 : soft ? G.knot.soft : 0);
  useEffect(() => { k.value = still ? 1 : withDelay(delay, withSpring(1, motion.knot)); }, [k, still, delay]);
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: k.value }, { rotate: `${soft ? 0 : (1 - k.value) * G.knot.turn}deg` }] }));
  return <Reanimated.View style={[style, popped]}>{children}</Reanimated.View>;
}

/** The tied mark on anything picked: a small loop and tail rather than a tick in a box. */
export function TiedMark({ size = G.mark, tone }: { size?: number; tone?: string }) {
  const { c } = useLook();
  const color = tone ?? c.action;
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M14 1.8c7 0 12.2 5 12.2 12.1S21 26.2 14 26.2 1.8 21 1.8 13.9 7 1.8 14 1.8Z" fill={color} />
      <Path d="m8.4 14.3 3.9 4.1 7.5-8.6" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/* ---------------- buttons ---------------- */

export type BtnKind = 'main' | 'soft' | 'plain';

export function Btn({ label, onPress, kind = 'main', icon, waiting, testID, hint, style }: {
  label: string; onPress: () => void; kind?: BtnKind; icon?: IconName;
  /** Looks unfinished but still answers a tap (the step then says what is missing). */
  waiting?: boolean; testID?: string; hint?: string; style?: StyleProp<ViewStyle>;
}) {
  const { c, still } = useLook();
  const k = useSharedValue(1);
  const squeeze = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  const fg = kind === 'main' ? (waiting ? c.soft : c.onAction) : kind === 'soft' ? c.ink : c.action;
  const bg = (pressed: boolean) => (kind === 'main' ? (waiting ? c.sunken : pressed ? c.actionPressed : c.action) : pressed ? c.pick : kind === 'soft' ? c.raised : c.clear);
  return (
    <Reanimated.View style={[squeeze, style]}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress}
        onPressIn={() => { if (!still) k.value = withSpring(G.press, motion.knot); }} onPressOut={() => { k.value = withSpring(1, motion.knot); }}
        style={({ pressed }) => [kind === 'plain' ? s.plain : s.btn, {
          backgroundColor: bg(pressed), borderColor: kind === 'soft' || waiting ? c.edge : c.clear, borderWidth: kind === 'plain' ? 0 : stroke.line,
        }]}>
        {icon ? <Icon name={icon} size="nav" color={fg} /> : null}
        <Txt t={kind === 'plain' ? 'strong' : 'button'} center style={[s.shrink, { color: fg }]}>{label}</Txt>
      </Pressable>
    </Reanimated.View>
  );
}

/** Round button that sits on the picture. */
export function RoundBtn({ icon, text, label, onPress, testID }: { icon?: IconName; text?: string; label: string; onPress: () => void; testID?: string }) {
  const { c, scale } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [text && !icon ? s.textRound : s.roundBtn, { backgroundColor: pressed ? c.pick : c.cloth }]}>
      {icon ? <Icon name={icon} size={iconSize.nav * Math.min(scale('heading'), G.infoMaxScale)} color={c.ink} /> : null}
      {text ? <Txt t="strong">{text}</Txt> : null}
    </Pressable>
  );
}

/* ---------------- choices ---------------- */

/** A wide soft pill: art on the left, words, and a tied mark when picked. */
export function Choice({ title, detail, picked, onPress, art, multi, testID, right }: {
  title: string; detail?: string; picked: boolean; onPress: () => void; art?: ReactNode; multi?: boolean; testID?: string; right?: ReactNode;
}) {
  const { c } = useLook();
  return (
    <Knot on={picked}>
      <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: picked }} aria-checked={picked}
        accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={onPress}
        style={({ pressed }) => [s.choice, { backgroundColor: picked ? c.pick : pressed ? c.sunken : c.raised, borderColor: picked ? c.action : c.line }]}>
        {art ? <View style={s.choiceArt}>{art}</View> : null}
        <View style={s.fill}>
          <Txt t="strong" tone={picked ? 'pickInk' : 'ink'}>{title}</Txt>
          {detail ? <Txt t="small" tone="soft">{detail}</Txt> : null}
        </View>
        {right}
        <View style={s.markSlot}>{picked ? <Pop><TiedMark /></Pop> : null}</View>
      </Pressable>
    </Knot>
  );
}

/** A short round choice for lists of words. */
export function Chip({ label, picked, onPress, multi = true, testID, grow, tight }: { tight?: boolean; label: string; picked: boolean; onPress: () => void; multi?: boolean; testID?: string; grow?: boolean }) {
  const { c } = useLook();
  return (
    <Knot on={picked} style={grow ? s.grow : undefined}>
      <Pressable testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: picked }} aria-checked={picked} accessibilityLabel={label} onPress={onPress}
        style={({ pressed }) => [s.chip, tight && s.chipTight, { backgroundColor: picked ? c.action : pressed ? c.sunken : c.raised, borderColor: picked ? c.action : c.edge }]}>
        <Txt t="strong" center tone={picked ? 'onAction' : 'ink'}>{label}</Txt>
      </Pressable>
    </Knot>
  );
}

/* ---------------- headings and explanations ---------------- */

/** Brings a view that has just opened up under the page edge. */
export const RevealContext = createContext<(view: View | null) => void>(() => undefined);

export const InfoContext = createContext<(id: InfoId) => void>(() => undefined);

/** Small filled question mark with a comfortable target; opens a short explanation. */
export function InfoDot({ id, label }: { id: InfoId; label?: string }) {
  const { c, scale } = useLook();
  const open = useContext(InfoContext);
  const size = geo.info * Math.min(scale('heading'), G.infoMaxScale);
  return (
    <Pressable testID={`together-info-${id}`} accessibilityRole="button" accessibilityLabel={label ?? INFO[id].title} onPress={() => open(id)} hitSlop={sp.s4} style={[s.info, size > geo.info && s.infoApart]}>
      {({ pressed }) => (
        <View style={[s.infoDot, { width: size, height: size, backgroundColor: pressed ? c.action : c.ink }]}>
          <Txt t="strong" center style={{ color: c.cloth, fontSize: size * G.infoGlyph, lineHeight: size }} allowFontScaling={false}>?</Txt>
        </View>
      )}
    </Pressable>
  );
}

export function Heading({ title, info, lead }: { title: string; info?: InfoId; lead?: string }) {
  // With a question mark the title is laid out word by word, so the mark always sits right after the last word.
  const words = title.split(' ');
  return (
    <Hand index={0} style={s.heading}>
      {info ? (
        <View style={s.words}>
          {words.map((word, i) => {
            const text = <Txt key={i} t="title" {...(i ? { 'aria-hidden': true } : { accessibilityRole: 'header', accessibilityLabel: title })}>{i === words.length - 1 ? word : `${word} `}</Txt>;
            return i === words.length - 1 ? <View key={i} style={s.last}>{text}<InfoDot id={info} /></View> : text;
          })}
        </View>
      ) : <Txt t="title" center accessibilityRole="header">{title}</Txt>}
      {lead ? <Txt t="body" tone="soft" center>{lead}</Txt> : null}
    </Hand>
  );
}

export function SubHeading({ title, info }: { title: string; info?: InfoId }) {
  return (
    <View style={s.sub}>
      <Txt t="strong" accessibilityRole="header" style={s.shrink}>{title}</Txt>
      {info ? <InfoDot id={info} /> : null}
    </View>
  );
}

/* ---------------- sheet ---------------- */

/** A second sheet of cloth drawn up from below, with the same bowed edge as the page. */
export function Sheet({ visible, title, onClose, children, footer, testID }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string }) {
  const { c, still, width, height } = useLook();
  const [mounted, setMounted] = useState(visible);
  const up = useSharedValue(0);
  useEffect(() => {
    if (visible) setMounted(true);
    up.value = visible ? (still ? withTiming(1, { duration: motion.calm }) : withSpring(1, motion.sheet)) : withTiming(0, { duration: motion.calm });
    if (visible) return undefined;
    const done = setTimeout(() => setMounted(false), motion.calm + motion.step);
    return () => clearTimeout(done);
  }, [visible, still, up]);
  const rise = useAnimatedStyle(() => (still ? { opacity: up.value } : { transform: [{ translateY: (1 - up.value) * height }] }));
  const dim = useAnimatedStyle(() => ({ opacity: up.value }));
  const edge = useMemo(() => `M0 ${G.sheetBow} Q ${width / 2} ${-G.sheetBow} ${width} ${G.sheetBow} V${G.sheetBow + 2} H0Z`, [width]);
  if (!mounted && !visible) return null;
  return (
    <View style={s.layer} testID={testID} accessibilityViewIsModal>
      <Reanimated.View style={[s.layer, { backgroundColor: c.scrim }, dim]}>
        <Pressable style={s.layer} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} />
      </Reanimated.View>
      <Reanimated.View style={[s.sheet, { maxHeight: height * G.sheetMax }, rise]}>
        <Svg width="100%" height={G.sheetBow + 1} viewBox={`0 0 ${width} ${G.sheetBow + 1}`} preserveAspectRatio="none"><Path d={edge} fill={c.cloth} /></Svg>
        <View style={[s.sheetBody, { backgroundColor: c.cloth }]}>
          <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetContent} showsVerticalScrollIndicator={false}>
            <Txt t="title" center accessibilityRole="header">{title}</Txt>
            {children}
          </ScrollView>
          <View style={s.sheetFoot}>{footer ?? <Btn kind="soft" label="Got it" onPress={onClose} testID={testID ? `${testID}-close` : undefined} />}</View>
        </View>
      </Reanimated.View>
    </View>
  );
}

export function InfoSheet({ id, onClose }: { id: InfoId | null; onClose: () => void }) {
  // Keep the words while the sheet slides away.
  const last = useRef<InfoId>('company');
  if (id) last.current = id;
  const info = INFO[last.current];
  return (
    <Sheet visible={!!id} title={info.title} onClose={onClose} testID="together-info-sheet">
      {info.text.map((line) => <Txt key={line} center>{line}</Txt>)}
      {info.source ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Open source: ${info.source.label}`} onPress={() => void Linking.openURL(info.source!.url)} style={s.source}>
          <Txt t="small" tone="soft" center>General information, not medical advice.</Txt>
          <Txt t="label" tone="action" center>{info.source.label}</Txt>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

/** Stable unique id for SVG gradients. */
export const useArtId = () => useId().replace(/[^a-zA-Z0-9]/g, '');

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  btn: { minHeight: geo.button, borderRadius: round.full, paddingHorizontal: sp.s24, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10 },
  plain: { minHeight: geo.target, borderRadius: round.full, paddingHorizontal: sp.s16, paddingVertical: sp.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8 },
  roundBtn: { width: geo.target, height: geo.target, borderRadius: round.full, alignItems: 'center', justifyContent: 'center' },
  textRound: { minWidth: geo.target, minHeight: geo.target, paddingHorizontal: sp.s16, borderRadius: round.full, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: G.choice, borderRadius: G.choiceRadius, borderWidth: stroke.pick, paddingVertical: sp.s8, paddingLeft: sp.s16, paddingRight: sp.s14, flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
  choiceArt: { width: G.choiceArt, alignItems: 'center', justifyContent: 'center' },
  markSlot: { width: G.mark, height: G.mark },
  chip: { minHeight: geo.target, borderRadius: round.chip, borderWidth: stroke.line, paddingHorizontal: sp.s16, paddingVertical: sp.s10, alignItems: 'center', justifyContent: 'center' },
  chipTight: { paddingHorizontal: sp.s10 },
  info: { minWidth: geo.target, minHeight: geo.target, alignItems: 'center', justifyContent: 'center', marginVertical: -sp.s10 },
  infoApart: { marginLeft: sp.s6 },
  infoDot: { borderRadius: round.full, alignItems: 'center', justifyContent: 'center' },
  heading: { gap: sp.s4 },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  last: { flexDirection: 'row', alignItems: 'center', gap: sp.s2 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: sp.s2, minHeight: sp.s32 },
  layer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheetBody: { flexShrink: 1, marginTop: -stroke.hair },
  sheetScroll: { flexShrink: 1 },
  sheetContent: { paddingHorizontal: sp.s28, paddingTop: sp.s8, paddingBottom: sp.s16, gap: sp.s12 },
  sheetFoot: { paddingHorizontal: geo.gutter, paddingBottom: sp.s24, paddingTop: sp.s8, gap: sp.s8 },
  source: { minHeight: geo.target, justifyContent: 'center', gap: sp.s2 },
});
