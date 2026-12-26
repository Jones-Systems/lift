// The second page: three small pages of this same app, each truly drawn in its own light. Nobody has to know what
// contrast means; they point at the page they would rather read, and the real one turns into it.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../shared/motionProvider';
import { Thing } from '../art/Thing';
import { pages as P } from '../hello/lighttokens';
import { LookIn, Say, useLook } from '../look';
import type { Answers } from '../model';
import { Glyph, Settle, Tick } from '../parts';
import { LIGHT_IDS, measure as M, type LightId, type LightPalette } from '../tokens';
import type { StepProps } from '../types';

type Pick = { a: Answers; set: (patch: Partial<Answers>) => void; compact?: boolean };

const NAMES: Readonly<Record<LightId, string>> = { sunny: 'Sunny colours', clear: 'Bold and clear', evening: 'Soft evening' };
const NOTES: Readonly<Record<LightId, string>> = {
  sunny: 'Our standard look: warm, flat colour.',
  clear: 'Our easiest to see: white page, strong outlines.',
  evening: 'Dark and warm, for dim rooms.',
};

/** A real piece of a plan, with nothing faked: the same words, picture and button the pages after this use. */
function LittlePage({ width, compact }: { width: number; compact?: boolean }) {
  const look = useLook();
  const { c } = look;
  const inner = width - P.pad * 2;
  const art = inner * (compact ? P.compact : P.picture);
  const disc = inner * (compact ? P.compact : P.disc);
  const words = Math.min(look.px('strong'), width * P.letters);
  return (
    <View style={[s.little, { backgroundColor: c.page.sun }]}>
      <View style={{ width: inner, height: art, alignItems: 'center' }}>
        <View style={[s.disc, { width: disc, height: disc, borderRadius: disc / 2, top: inner * P.dip, backgroundColor: look.disc('sun', 'peach') }]} />
        <View><Thing name="chair" size={art} /></View>
      </View>
      <Say role="strong" align="center" style={{ fontSize: words, lineHeight: words * P.leading }}>{'Sit to\nstand'}</Say>
      {compact ? null : <Say role="body" align="center" style={{ fontSize: words * P.quiet, lineHeight: words * P.leading }}>10 times</Say>}
      {compact ? null : <View style={[s.go, { backgroundColor: c.action }]}><Glyph name="next" size={P.button * 0.58} color={c.onAction} weight={3.2} /></View>}
    </View>
  );
}

type OptionProps = { id: LightId; at: number; on: boolean; compact?: boolean; width: number; named: boolean; onPress: () => void };

function Option({ id, at, on, compact, width, named, onPress }: OptionProps) {
  const { c, still } = useLook();
  const side = at - 1;
  const up = useSharedValue(on ? 1 : 0);
  useEffect(() => { up.value = still ? (on ? 1 : 0) : withSpring(on ? 1 : 0, P.spring); }, [on, still, up]);
  // The three lie like a hand of cards; the chosen one straightens and comes to the front.
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateY: Math.abs(side) * P.sink * (1 - up.value) - P.lift * up.value },
      { rotate: `${side * P.fan * (1 - up.value)}deg` },
      { scale: P.scaleOff + (P.scaleOn - P.scaleOff) * up.value },
    ],
  }));
  return (
    <Pressable testID={`ets-light-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${NAMES[id]}. ${NOTES[id]}`} onPress={onPress}
      style={({ pressed }) => [s.column, on && s.front, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <Reanimated.View style={[s.cardSlot, motion]}>
        <View style={[s.card, { width, borderColor: c.ink, borderWidth: on ? P.ringOn : P.ring }]}>
          <LookIn light={id}><LittlePage width={width - (on ? P.ringOn : P.ring) * 2} compact={compact} /></LookIn>
        </View>
        {on ? <View style={s.tick}><Settle from={1.7}><Tick size={M.check + M.tight} color={c.onAction} back={c.action} /></Settle></View> : null}
      </Reanimated.View>
      {named ? <View style={[s.name, chosen(on, c)]}><Say role="strong" color={on ? c.onChosen : c.ink} align="center">{NAMES[id]}</Say></View> : null}
    </Pressable>
  );
}

/** The chosen name sits on a filled round, so it never depends on colour alone. */
const chosen = (on: boolean, c: LightPalette) => ({ backgroundColor: on ? c.chosen : 'transparent', borderColor: on ? c.edge : 'transparent', borderWidth: c.edgeWidth });

/** With very large words the names move under the three pages, one full line each. */
function NameLine({ id, on, onPress }: { id: LightId; on: boolean; onPress: () => void }) {
  const { c } = useLook();
  const ink = on ? c.onChosen : c.tileInk;
  return (
    <Pressable testID={`ets-light-name-${id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${NAMES[id]}. ${NOTES[id]}`} onPress={onPress}
      style={({ pressed }) => [s.line, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={s.fill}>
        <Say role="strong" color={ink}>{NAMES[id]}</Say>
        {on ? <Say role="small" color={ink}>{NOTES[id]}</Say> : null}
      </View>
      {on ? <Settle from={1.6}><Tick size={M.check} color={c.onTick} back={c.tick} /></Settle> : <View style={[s.blank, { borderColor: c.tileInk }]} />}
    </Pressable>
  );
}

export function LightPicker({ a, set, compact }: Pick) {
  const look = useLook();
  const column = (look.width - M.gutter * 2) / 3;
  const named = look.px('strong') * P.word <= column;
  return (
    <View style={s.group} accessibilityRole="radiogroup" accessibilityLabel="How the pages look">
      <View style={s.hand}>
        {LIGHT_IDS.map((id, at) => <Option key={id} id={id} at={at} on={a.light === id} compact={compact} named={named} width={column + P.overlap * 2} onPress={() => set({ light: id })} />)}
      </View>
      {named
        ? <Settle key={a.light} from={1.05}><Say role="body" align="center">{NOTES[a.light]}</Say></Settle>
        : LIGHT_IDS.map((id) => <NameLine key={id} id={id} on={a.light === id} onPress={() => set({ light: id })} />)}
    </View>
  );
}

/** One picture that really moves beside one that does not. */
export function MovingPicker({ a, set }: Pick) {
  const look = useLook();
  return (
    <View style={[s.pair, look.roomy && s.pairTall]} accessibilityRole="radiogroup" accessibilityLabel="Moving pictures">
      <Motion moves label="Moving pictures" on={a.moving} onPress={() => set({ moving: true })} testID="ets-moving-on" />
      <Motion label="Still pictures" on={!a.moving} onPress={() => set({ moving: false })} testID="ets-moving-off" />
    </View>
  );
}

function Motion({ moves, label, on, onPress, testID }: { moves?: boolean; label: string; on: boolean; onPress: () => void; testID: string }) {
  const { c } = useLook();
  // The example keeps moving after "hold still" is chosen, unless the phone itself asks for less movement.
  const calm = useReduceMotion();
  const sway = useSharedValue(0);
  useEffect(() => {
    sway.value = 0;
    if (!moves || calm) return;
    const ease = { duration: P.swayMs, easing: Easing.inOut(Easing.sin) };
    sway.value = withRepeat(withSequence(withTiming(1, ease), withTiming(-1, ease)), -1, true);
  }, [calm, moves, sway]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.abs(sway.value) * P.rise }, { rotate: `${sway.value * P.sway}deg` }] }));
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.motion, { backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <Reanimated.View style={motion}><Thing name="kite" size={P.small} /></Reanimated.View>
      <Say role="strong" color={on ? c.onChosen : c.tileInk} style={s.shrink}>{label}</Say>
      {on ? <View style={s.motionTick}><Settle from={1.7}><Tick size={M.check} color={c.onTick} back={c.tick} /></Settle></View> : null}
    </Pressable>
  );
}

export function LightStep({ a, set }: StepProps) {
  return (
    <View style={s.page}>
      <View style={s.head}>
        <Say role="title" accessibilityRole="header">Which one is kindest to your eyes?</Say>
        <Say role="body">Tap one. The eye button changes it any time.</Say>
      </View>
      <LightPicker a={a} set={set} />
      <MovingPicker a={a} set={set} />
    </View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  page: { gap: M.gap, paddingTop: M.tight },
  head: { gap: M.tight },
  group: { gap: M.tight },
  hand: { flexDirection: 'row', paddingTop: P.lift * 2 },
  column: { flex: 1, alignItems: 'center', gap: P.nameTop },
  cardSlot: { marginHorizontal: -P.overlap },
  front: { zIndex: 1 },
  card: { borderRadius: P.radius, overflow: 'hidden' },
  little: { alignItems: 'center', gap: P.namePad, paddingHorizontal: P.pad, paddingTop: P.padTop, paddingBottom: P.padTop },
  disc: { position: 'absolute' },
  go: { width: P.button, height: P.button, borderRadius: P.button / 2, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', top: -M.gap, right: -M.tight },
  name: { alignSelf: 'stretch', borderRadius: P.nameRadius, paddingVertical: P.namePad, paddingHorizontal: M.tight / 2 },
  line: { minHeight: M.target, borderRadius: M.tileRadius, flexDirection: 'row', alignItems: 'center', gap: M.tight, paddingHorizontal: M.gutter, paddingVertical: M.tight },
  blank: { width: M.check, height: M.check, borderRadius: M.check / 2, borderWidth: M.ring },
  fill: { flex: 1 },
  pair: { flexDirection: 'row', gap: M.gap },
  pairTall: { flexDirection: 'column' },
  motion: { flex: 1, minHeight: M.button, borderRadius: M.tileRadius, flexDirection: 'row', alignItems: 'center', gap: M.tight, padding: P.smallPad },
  motionTick: { position: 'absolute', top: -M.tight, right: -M.tight / 2 },
});
