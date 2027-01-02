// The few controls a word can have: a slide with a button at each end, lines to choose from, and small pictures of what changes.
import { useRef } from 'react';
import { PanResponder, View } from 'react-native';
import { countSets, nameOf, plural } from '../../whole/core/facts';
import type { PlannedMove } from '../../whole/core/types';
import { Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { Cap } from './page';
import { k } from './tokens';

/** Left to right for less to more. Drag, tap anywhere on it, or step with the ends. */
export function Slider({ label, value, min, max, step, say, onChange, testID, big, ends }: { label: string; value: number; min: number; max: number; step: number; say: (n: number) => string; onChange: (n: number) => void; testID?: string; /** On a page of its own. */ big?: boolean; /** Words under the two ends. */ ends?: [string, string] }) {
  const styles = useStyles(), wide = useRef(1), start = useRef(0), now = useRef({ value, onChange, min, max, step }); now.current = { value, onChange, min, max, step };
  const knob = big ? k.knob.width : k.thinKnob.width, room = (big ? k.knobIn : k.thinIn) * 2 + knob;
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step)), part = Math.min(1, Math.max(0, (value - min) / Math.max(1, max - min)));
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { start.current = Math.min(1, Math.max(0, (e.nativeEvent.locationX - room / 2) / wide.current)); send(start.current); }, onPanResponderMove: (_, g) => send(start.current + g.dx / wide.current),
  })).current;
  function send(at: number) { const n = now.current, raw = n.min + Math.min(1, Math.max(0, at)) * (n.max - n.min), next = Math.min(n.max, Math.max(n.min, Math.round(raw / n.step) * n.step)); if (next !== n.value) n.onChange(next); }
  return <View style={styles.slider}><View style={styles.slideRow}>
    <IconButton bare={!big} icon="minus" label={`Less, ${label}`} testID={testID ? `${testID}-down` : undefined} disabled={value <= min} onPress={() => onChange(clamp(value - step))} />
    <View testID={testID} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step)))}
      onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width - room); }} {...pan.panHandlers} style={[styles.track, big ? k.track : k.thin, big && styles.trackBig]}>
      <View pointerEvents="none" style={[styles.room, { left: 0, right: room }]}><View style={[styles.fill, { width: `${part * 100}%` }]} /></View>
      <View pointerEvents="none" style={[styles.room, { left: big ? k.knobIn : k.thinIn, right: room - (big ? k.knobIn : k.thinIn) }]}><View style={[styles.knob, big ? k.knob : k.thinKnob, { left: `${part * 100}%` }]} /></View>
    </View>
    <IconButton bare={!big} icon="plus" label={`More, ${label}`} testID={testID ? `${testID}-up` : undefined} disabled={value >= max} onPress={() => onChange(clamp(value + step))} />
  </View>{ends ? <Cap max={1.2}><View style={styles.ends}><Txt role="meta" tone="soft">{ends[0]}</Txt><Txt role="meta" tone="soft">{ends[1]}</Txt></View></Cap> : null}</View>;
}

export type Choice = { id: string; text: string; sub?: string; pic?: string; on?: boolean; off?: boolean };
/** Choices as lines of large words. Tapping only chooses; Done keeps. */
export function Choices({ list, onPick, many, label }: { list: readonly Choice[]; onPick: (id: string) => void; many?: boolean; label: string }) {
  const styles = useStyles();
  return <View accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label}>{list.map((x, i) => <Tap key={x.id} testID={`choose-${x.id}`} role={many ? 'checkbox' : 'radio'} chosen={!!x.on} disabled={x.off} label={[x.text, x.sub].filter(Boolean).join(', ')} onPress={() => onPick(x.id)} style={[styles.choice, i > 0 && styles.hair]} down={styles.press}>
    {x.pic ? <Pic id={x.pic} box={k.pic} plain /> : null}
    <View style={styles.grow}><Txt role={x.pic ? 'bodyStrong' : 'sectionTitle'} tone={x.on || many || x.pic ? 'ink' : 'soft'}>{x.text}</Txt>{x.sub ? <Txt role="meta" tone="soft">{x.sub}</Txt> : null}</View>
    <View style={[styles.tick, x.on && styles.tickOn]}>{x.on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View></Tap>)}</View>;
}

export type BankWord = { id: string; text: string; on?: boolean };
/** A bank of words to put into the sentence above it. Each one sits on its own line of ink, and fills when it is in. */
export function Bank({ list, onPick, one, label, testID = 'bank', small }: { list: readonly BankWord[]; onPick: (id: string) => void; /** Only one can be in. */ one?: boolean; label: string; testID?: string; small?: boolean }) {
  const styles = useStyles(), { narrow, roomy } = useLook();
  return <View accessibilityRole={one ? 'radiogroup' : undefined} accessibilityLabel={label} style={styles.bank}>{list.map((x) => <Tap key={x.id} testID={`${testID}-${x.id}`} role={one ? 'radio' : 'checkbox'} chosen={!!x.on} label={x.text} onPress={() => onPick(x.id)} down={k.pressed} style={[styles.bankWord, x.on && styles.bankOn]}><Txt role={small || (narrow && !roomy) ? 'bodyStrong' : 'sectionTitle'} tone={x.on ? 'onAction' : 'ink'} style={styles.bankText}>{x.text}</Txt></Tap>)}</View>;
}

/** What a change does to the real workout: each movement with its sets. One that goes fades where it was. */
export function Effect({ before, after }: { before: readonly PlannedMove[]; after: readonly PlannedMove[] }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), gone = before.filter((m) => !after.some((x) => x.id === m.id)), box = narrow ? k.step.height * 8 : k.effect;
  const one = (m: PlannedMove, out: boolean) => <View key={m.id} style={[styles.effect, out && k.dim]}><Pic id={m.id} box={box} plain playing={!out} />{roomy ? null : <Txt role="caption" tone={out ? 'soft' : 'ink'} digits>{out ? 'out' : plural(m.sets.length, 'set')}</Txt>}</View>;
  return <View accessible accessibilityLabel={`${plural(after.length, 'movement')}, ${plural(countSets(after), 'set')}. ${after.map((m) => `${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`).join('. ')}`} style={styles.effects}>{after.map((m) => one(m, false))}{gone.map((m) => one(m, true))}</View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, slider: { gap: space.s8 }, slideRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, ends: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: size.target + space.s16 },
  track: { flex: 1, backgroundColor: c.quiet, overflow: 'hidden', justifyContent: 'center' }, trackBig: { backgroundColor: c.panel }, room: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' }, fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: wash.aquaDeep, minWidth: k.track.height / 2 },
  /* A plain round handle: white, with a green edge. Nothing is drawn on it, so it can't be read as a button. */ knob: { position: 'absolute', backgroundColor: wash.white, borderColor: c.action },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.row, paddingVertical: space.s8 }, hair: { borderTopWidth: k.hair, borderTopColor: c.stageDeep }, press: k.pressed, tick: { width: k.tick, height: k.tick, borderRadius: k.tick / 2, borderWidth: k.under, borderColor: c.stageDeep, alignItems: 'center', justifyContent: 'center' }, tickOn: { backgroundColor: c.action, borderColor: c.action },
  bank: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, bankWord: { minHeight: size.target + space.s4, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: space.s12, paddingVertical: space.s4, backgroundColor: wash.white, borderTopLeftRadius: k.markRadius, borderTopRightRadius: k.markRadius, borderBottomWidth: k.under, borderBottomColor: c.action }, bankOn: { backgroundColor: c.action }, bankText: { flexShrink: 1 },
  effects: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s8, rowGap: space.s12 }, effect: { alignItems: 'center' },
}));
