// One thing the person did. A workout is a thick ribbon made of its movements' colours, by their share of the sets; an
// exercise snack is one small round mark. A tap fans the movements out from under the ribbon.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { entrySets, entryVolume, FEELING_LABEL, itemVolume, metricText, relativeDate, shortDate, type HistoryEntry, type HistoryItem } from '../core/history';
import { EXERCISES, setText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { Glyph, springOf, Squash, Txt, useCalm } from './kit';
import { Still } from './HistoryFigure';
import { c, fade, hue as hues, hueOf, radius, sp } from './tokens';

/** What one movement added to an entry. */
export const volumeOf = (entry: HistoryEntry, id: ExerciseId) => entry.items.reduce((sum, item) => sum + (item.exerciseId === id ? itemVolume(item) : 0), 0);

/** `focus` lights one movement and lets the others step back. */
export function Entry({ entry, open, fresh, focus, onToggle }: { entry: HistoryEntry; open: boolean; fresh: boolean; focus: ExerciseId | null; onToggle: () => void }) {
  const { large } = useThemeText();
  const snack = entry.kind === 'snack';
  const kg = focus ? volumeOf(entry, focus) : entryVolume(entry);
  const when = entry.day > -2 ? relativeDate(entry.day) : shortDate(entry.day);
  const names = entry.items.map((item) => EXERCISES[item.exerciseId].name).join(', ');
  const facts = `${entry.minutes} ${entry.minutes === 1 ? 'minute' : 'minutes'}${kg ? `, ${metricText('weight', kg)}` : ''}`;
  return (
    <View style={fresh ? s.fresh : null}>
      <Squash give={0.03} label={`${fresh ? 'Just added. ' : ''}${entry.title}, ${when}, ${facts}. ${snack ? '' : names}`} hint={open ? 'Closes the details' : 'Shows every set'}
        state={{ expanded: open }} onPress={onToggle} style={snack ? [s.snack, { backgroundColor: hueOf(entry.items[0].exerciseId).wash }] : s.workout}>
        {snack ? (
          <>
            <View style={[s.ball, { backgroundColor: hueOf(entry.items[0].exerciseId).base }]}><Still id={entry.items[0].exerciseId} size={sp[28]} color={hueOf(entry.items[0].exerciseId).on} /></View>
            <View style={[s.snackWords, large && s.shrink]}>
              <Txt role="strong" style={s.shrink}>{entry.title}</Txt>
              <Txt role="small" color={c.soft}>{`${when}, ${entry.minutes} min`}</Txt>
            </View>
            <Turn open={open} />
          </>
        ) : (
          <>
            <View style={[s.line, large && s.stack]}>
              <Txt role="lead" style={s.shrink}>{entry.title}</Txt>
              {kg ? <Txt role="strong">{metricText('weight', kg)}</Txt> : null}
            </View>
            <Ribbon items={entry.items} focus={focus} />
            <View style={s.line}>
              <Txt role="small" color={c.soft} style={s.shrink}>{`${when}, ${entry.minutes} min`}</Txt>
              {fresh ? <View style={s.badge}><Txt role="smallStrong">Just added</Txt></View> : null}
              <View style={s.end}><Turn open={open} /></View>
            </View>
          </>
        )}
      </Squash>
      <Unfold open={open}>
        <View style={s.details}>
          {entry.items.map((item, i) => <Movement key={`${item.exerciseId}-${i}`} item={item} order={i} shift={i / Math.max(1, entry.items.length)} snack={snack} />)}
          <View style={s.after}>
            {entry.feeling ? <><Glyph name="smile" size={24} /><Txt role="strong">{FEELING_LABEL[entry.feeling]}</Txt></> : null}
            {snack ? null : <Txt role="body" color={c.soft}>{`${entrySets(entry)} ${entrySets(entry) === 1 ? 'set' : 'sets'} in all`}</Txt>}
          </View>
        </View>
      </Unfold>
    </View>
  );
}

function Ribbon({ items, focus }: { items: readonly HistoryItem[]; focus: ExerciseId | null }) {
  return (
    <View style={s.ribbon} aria-hidden>
      {items.map((item, i) => {
        const tone = hueOf(item.exerciseId);
        return (
          <View key={`${item.exerciseId}-${i}`} style={[s.part, { flexGrow: item.sets.length, backgroundColor: tone.base }, focus && focus !== item.exerciseId ? s.aside : null]}>
            <Still id={item.exerciseId} size={sp[30]} color={tone.on} />
          </View>
        );
      })}
    </View>
  );
}

function Movement({ item, order, shift, snack }: { item: HistoryItem; order: number; shift: number; snack: boolean }) {
  const calm = useCalm();
  const tone = hueOf(item.exerciseId);
  const out = useSharedValue(calm ? 1 : 0);
  useEffect(() => { out.value = calm ? 1 : withDelay(order * 35, withSpring(1, springOf('heavy'))); }, [calm, order, out]);
  // Comes from where its colour sits in the ribbon above.
  const fan = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - out.value) * -(order + 1) * sp[52] }, { translateX: (1 - out.value) * shift * sp[200] }, { scaleX: 0.55 + 0.45 * out.value }] }));
  const volume = itemVolume(item);
  return (
    <Reanimated.View style={[s.movement, { backgroundColor: tone.wash }, fan]} accessible
      accessibilityLabel={`${EXERCISES[item.exerciseId].name}: ${item.sets.map((set) => setText(item.exerciseId, set)).join('; ')}`}>
      {snack ? null : (
        <View style={s.name}>
          <View style={[s.dot, { backgroundColor: tone.base }]}><Still id={item.exerciseId} size={sp[26]} color={tone.on} /></View>
          <Txt role="strong" style={s.grow}>{EXERCISES[item.exerciseId].name}</Txt>
          {volume ? <Txt role="small" color={tone.deep}>{metricText('weight', volume)}</Txt> : null}
        </View>
      )}
      <View style={s.sets}>{item.sets.map((set, i) => <View key={i} style={s.set}><Txt role="smallStrong">{setText(item.exerciseId, set)}</Txt></View>)}</View>
    </Reanimated.View>
  );
}

/** The chevron tips over as the entry opens. */
function Turn({ open }: { open: boolean }) {
  const calm = useCalm();
  const at = useSharedValue(open ? 1 : 0);
  useEffect(() => { at.value = calm ? Number(open) : withSpring(open ? 1 : 0, springOf('bounce')); }, [open, calm, at]);
  const tip = useAnimatedStyle(() => ({ transform: [{ rotate: `${at.value * 180}deg` }] }));
  return <Reanimated.View style={tip}><Glyph name="down" size={20} color={c.soft} /></Reanimated.View>;
}

/** Opens to the height of what is inside, pushing the list along with it. Already open at the start: simply there. */
function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const calm = useCalm();
  const [kept, setKept] = useState(open);
  const [moving, setMoving] = useState(false);
  const was = useRef(open);
  const height = useSharedValue(0);
  const full = useRef(0);
  if (open && !kept) setKept(true);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (calm) { setKept(open); return; }
    setMoving(true);
    if (!open) {
      height.value = full.current;
      height.value = withTiming(0, { duration: 200, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(setKept)(false); });
    }
  }, [open, calm, height]);
  const grow = useAnimatedStyle(() => ({ height: Math.max(0, height.value) }));
  if (!kept) return null;
  const free = calm || (!moving && was.current === open);
  return (
    <Reanimated.View style={free ? null : [s.clip, grow]}>
      <View style={free ? null : s.inner} onLayout={(e) => {
        const next = e.nativeEvent.layout.height;
        if (Math.abs(next - full.current) < 1 && height.value > 0) return;
        full.current = next;
        if (open && !free) height.value = withSpring(next, springOf('heavy'));
      }}>{children}</View>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  fresh: { paddingHorizontal: sp[12], marginHorizontal: -sp[12], paddingBottom: sp[4], borderRadius: radius.card, backgroundColor: c.mist },
  workout: { gap: sp[6], paddingVertical: sp[10], borderRadius: radius.chip },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: sp[10] },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  end: { marginLeft: 'auto' },
  ribbon: { flexDirection: 'row', gap: sp[3], minHeight: sp[40], borderRadius: radius.pill, overflow: 'hidden' },
  part: { flexBasis: 0, alignItems: 'center', justifyContent: 'center' },
  aside: { opacity: fade.ghost },
  badge: { backgroundColor: hues.sun.base, borderRadius: radius.pill, paddingHorizontal: sp[12], paddingVertical: sp[3] },
  snack: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: sp[12], minHeight: sp[48], paddingLeft: sp[4], paddingRight: sp[16], paddingVertical: sp[3], borderRadius: radius.pill },
  snackWords: { flexShrink: 1 },
  ball: { width: sp[44], height: sp[44], borderRadius: sp[22], alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  inner: { position: 'absolute', left: 0, right: 0, top: 0 },
  details: { gap: sp[8], paddingTop: sp[4], paddingBottom: sp[12] },
  movement: { gap: sp[6], padding: sp[8], borderRadius: sp[28] },
  name: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingRight: sp[8] },
  grow: { flex: 1 },
  dot: { width: sp[36], height: sp[36], borderRadius: sp[18], alignItems: 'center', justifyContent: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[4] },
  set: { backgroundColor: c.white, borderRadius: radius.pill, paddingHorizontal: sp[10], paddingVertical: sp[6] },
  after: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: sp[8], paddingHorizontal: sp[12] },
});
