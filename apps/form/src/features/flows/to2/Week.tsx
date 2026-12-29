// The week, and the main control of this flow. Tap a day to see it below. Hold a workout and slide it to another day: the
// rest of the week makes room while it is still under the finger, and stays that way when it is let go.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { itemOf } from './model';
import { T, useFlow } from './parts';
import { capital, consequence, DAY_LIST, DAY_NAMES, dayWord, isMissed, LAST_DAY, movedFrom, moveTo, onDay, TODAY, weekLine, workoutOf, type Item, type Outcome, type Week } from './plan';
import { useTextScale } from '../../../variants/a/theme';
import { C, S, s, TYPE } from './tokens';

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** `stays` is a workout that cannot move: it is done, or under way. The words above say so while it is held. */
type Drag = { id: string; over: number | null; stays?: boolean };
type Box = { left: number; top: number; width: number; height: number };

/** Where a workout stands. Taller means longer; two on one day share its height. */
function boxOf(week: Week, item: Item, column: number): Box {
  const here = onDay(week, item.day!), at = here.findIndex((i) => i.id === item.id), floor = S.dayHigh + S.tokenRoom, width = column - S.tokenGap;
  const own = Math.min(S.tokenRoom - S.tokenBetween, Math.max(S.tokenLeast, S.tokenBase + workoutOf(item).minutes * S.tokenPerMinute));
  const height = here.length > 1 ? (at === 0 ? S.shareMain : S.shareLeast) : own, below = at === 0 ? 0 : S.shareMain + S.tokenBetween;
  return { left: S.stripPad + item.day! * column + S.tokenGap / 2, top: floor - below - height, width, height };
}

const spoken = (week: Week, day: number): string => {
  const here = onDay(week, day), gone = movedFrom(week, day);
  const words = here.map((i) => `${workoutOf(i).name}, ${i.done ? 'done' : isMissed(i) ? 'did not happen' : 'planned'}`);
  return `${DAY_NAMES[day]}${day === TODAY ? ', today' : ''}. ${words.length ? words.join('. ') : week.free.includes(day) ? 'Kept free' : gone ? `Free. ${workoutOf(gone).name} moved${gone.day === null ? ' out of this week' : ` to ${dayWord(gone.day)}`}` : 'Free'}.`;
};

export function WeekHead() {
  const { state, act, insets } = useFlow(), [drag, setDrag] = useState<Drag | null>(null), { week, note, past } = state;
  const trial = useMemo<Outcome | null>(() => {
    if (!drag || drag.stays || drag.over === null || drag.over < TODAY || drag.over === itemOf(state, drag.id).day) return null;
    return moveTo(state.week, drag.id, drag.over);
  }, [drag, state]);

  let line = note?.text ?? weekLine(week);
  if (drag) {
    const { day } = itemOf(state, drag.id), name = workoutOf(itemOf(state, drag.id)).inline;
    if (drag.stays) line = `${capital(name)} is ${itemOf(state, drag.id).done ? 'done, so it stays' : 'under way. End it before you move it'}.`;
    else if (trial) line = `${capital(dayWord(drag.over!))}: ${consequence(week, drag.over!, trial).text}.`;
    else line = drag.over !== null && drag.over < TODAY && drag.over !== day ? `${DAY_NAMES[drag.over]} has passed.` : `Slide ${name} to another day.`;
  }
  return (
    <View style={{ paddingTop: insets.top }}>
      <View style={s.head}>
        <NoteRow heading={!note && !drag} line={line} undo={!drag && !!note && past.length > 0} onUndo={() => act({ type: 'undo' })} />
      </View>
      <Strip drag={drag} trial={trial} onDrag={setDrag} />
    </View>
  );
}

/** What just changed, with Undo beside it. It keeps its height, so the week under it never moves. */
function NoteRow({ heading, line, undo, onUndo }: { heading: boolean; line: string; undo: boolean; onUndo: () => void }) {
  const { fontScale } = useTextScale(), { style, cap } = TYPE.note, lines = fontScale > S.big ? S.noteLinesBig : S.noteLines;
  return (
    <View style={[s.noteRow, { minHeight: lines * style.lineHeight * Math.min(fontScale, cap) + S.noteFoot }]}>
      <View style={s.noteText}>
        {heading ? <T role="lead">Your week</T> : null}
        <T testID="to2-note" role="note" color={heading ? C.soft : C.ink} accessibilityLiveRegion="polite">{line}</T>
      </View>
      {undo ? (
        <Pressable testID="to2-undo" accessibilityRole="button" accessibilityLabel="Undo the last change" onPress={onUndo} style={({ pressed }) => [s.undo, pressed && s.held]}>
          <Icon name="rotate-ccw" size={S.iconSmall} color={C.ink} /><T role="note">Undo</T>
        </Pressable>
      ) : null}
    </View>
  );
}

function Strip({ drag, trial, onDrag }: { drag: Drag | null; trial: Outcome | null; onDrag: (drag: Drag | null) => void }) {
  const { state, act, reduceMotion, size } = useFlow(), { week, selected, moving, note } = state;
  const [width, setWidth] = useState(Math.min(size.width, S.maxWidth)), column = (width - 2 * S.stripPad) / DAY_LIST.length;
  const shown = trial?.week ?? week, x = useSharedValue(0), y = useSharedValue(0);
  const tab = useSharedValue(S.stripPad + selected * column), movingItem = moving ? itemOf(state, moving) : null;
  useEffect(() => { const to = S.stripPad + selected * column; tab.value = reduceMotion ? to : withTiming(to, { duration: S.tabMs, easing: EASE }); }, [selected, column, reduceMotion, tab]);
  const tabStyle = useAnimatedStyle(() => ({ left: tab.value, width: column }), [column]);

  // The gesture reads what is on screen now, so it is made once and never restarts under a finger.
  const live = useRef({ state, column, drag }); live.current = { state, column, drag };
  /** A click follows the end of a drag on the web. It must not also choose a day. */
  const justDragged = useRef(0);
  const pan = useMemo(() => {
    const dayAt = (px: number) => Math.min(LAST_DAY, Math.max(0, Math.floor((px - S.stripPad) / live.current.column))), touched = { x: 0, y: 0 };
    return Gesture.Pan().runOnJS(true).minDistance(S.dragStart)
      // Where the finger came down. By the time the drag starts, a quick one is already over the next day.
      .onBegin((e) => { touched.x = e.x; touched.y = e.y; })
      .onStart((e) => {
        const now = live.current.state, day = dayAt(touched.x), here = onDay(now.week, day);
        const hit = here.length > 1 && touched.y < S.dayHigh + S.tokenRoom - S.shareMain ? here[1] : here[0]; if (!hit) return;
        x.value = e.x - touched.x; y.value = e.y - touched.y; onDrag({ id: hit.id, over: day, stays: hit.done || now.session?.id === hit.id });
      })
      .onUpdate((e) => {
        const held = live.current.drag; if (!held || held.stays) return;
        x.value = e.x - touched.x; y.value = e.y - touched.y; const over = dayAt(e.x); if (over !== held.over) onDrag({ ...held, over });
      })
      .onFinalize((_, ok) => {
        const held = live.current.drag; if (!held) return; justDragged.current = Date.now(); onDrag(null);
        if (ok && !held.stays && held.over !== null) act({ type: 'move', id: held.id, to: held.over });
      });
  }, [act, onDrag, x, y]);

  const choose = (day: number) => { if (Date.now() - justDragged.current > 80) act({ type: 'select', day }); };
  const target = drag && trial ? drag.over : null;
  return (
    <GestureDetector gesture={pan}>
      <View testID="to2-week" accessibilityRole="tablist" onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        <Animated.View style={[s.tab, tabStyle]} />
        <View style={[s.strip, s.days]}>
          {DAY_LIST.map((day) => {
            const off = (!!moving || !!drag) && day < TODAY && day !== movingItem?.day;
            return (
              <Pressable key={day} testID={`to2-day-${day}`} accessibilityRole="tab" accessibilityState={{ selected: day === selected }} accessibilityLabel={spoken(shown, day)} onPress={() => choose(day)} style={[s.day, off && s.faded]}>
                <T role={day === TODAY || day === selected ? 'stripStrong' : 'strip'} color={day === TODAY ? C.green : C.ink} numberOfLines={1}>{day === TODAY ? 'Today' : DAY_NAMES[day].slice(0, 3)}</T>
              </Pressable>
            );
          })}
        </View>
        <View pointerEvents="none" style={fillBox}>
          {DAY_LIST.map((day) => <Slot key={day} week={shown} day={day} column={column} open={!!movingItem && day >= TODAY && day !== movingItem.day} />)}
          {drag ? null : week.items.filter((i) => i.day !== null && note?.changed.includes(i.id)).map((i) => <View key={`changed-${i.id}`} style={[s.changed, { left: S.stripPad + (i.day! + 0.5) * column, top: S.dayHigh + S.tokenRoom + S.tokenGap }]} />)}
          {target !== null && drag ? <Target item={itemOf({ week: shown }, drag.id)} week={shown} column={column} /> : null}
          {shown.items.filter((i) => i.day !== null).map((item) => {
            const held = drag?.id === item.id && !drag.stays, now = held ? itemOf(state, item.id) : item;
            return <Token key={item.id} item={now} box={boxOf(held ? week : shown, now, column)} held={held} x={x} y={y} waiting={moving === item.id} />;
          })}
        </View>
      </View>
    </GestureDetector>
  );
}
const fillBox = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

const slotBox = (day: number, column: number, height: number): Box => ({ left: S.stripPad + day * column + S.tokenGap / 2, top: S.dayHigh + S.tokenRoom - height, width: column - S.tokenGap, height });

/** An empty day says why it is empty when there is a reason: kept free, or something moved away. */
function Slot({ week, day, column, open }: { week: Week; day: number; column: number; open: boolean }) {
  const taken = onDay(week, day).length > 0, gone = movedFrom(week, day), kept = week.free.includes(day);
  if (taken || (!gone && !kept && !open)) return null;
  const box = slotBox(day, column, S.slotHigh);
  if (open) return <View style={[s.slot, s.slotHere, box]} />;
  return <T role="strip" color={C.soft} numberOfLines={1} style={[s.word, { left: box.left, width: box.width, top: box.top + box.height / 2 }]}>{kept ? 'Free' : 'Moved'}</T>;
}

function Target({ item, week, column }: { item: Item; week: Week; column: number }) {
  return <View style={[s.slot, s.slotHere, boxOf(week, item, column)]} />;
}

function Token({ item, box, held, x, y, waiting }: { item: Item; box: Box; held: boolean; x: SharedValue<number>; y: SharedValue<number>; waiting: boolean }) {
  const { reduceMotion } = useFlow(), workout = workoutOf(item), missed = isMissed(item);
  const left = useSharedValue(box.left), top = useSharedValue(box.top), height = useSharedValue(box.height), up = useSharedValue(0), wasHeld = useRef(false);
  useEffect(() => {
    const go = (value: SharedValue<number>, to: number) => { value.value = reduceMotion ? to : withTiming(to, { duration: S.moveMs, easing: EASE }); };
    // Let go: it settles from where the finger left it, not from where it was picked up.
    if (wasHeld.current && !held) { left.value += x.value; top.value += y.value; }
    wasHeld.current = held; up.value = held ? 1 : 0;
    go(left, box.left); go(top, box.top); go(height, box.height);
  }, [box.left, box.top, box.height, held, reduceMotion, left, top, height, up, x, y]);
  const place = useAnimatedStyle(() => ({ left: left.value, top: top.value, height: height.value, transform: [{ translateX: up.value ? x.value : 0 }, { translateY: up.value ? y.value : 0 }, { scale: up.value ? S.lift : 1 }] }));
  const look = item.done ? s.done : missed ? s.missed : item.day === TODAY ? s.today : workout.light ? s.light : s.strength;
  const words = item.done ? C.green : missed ? C.soft : workout.light && item.day !== TODAY ? C.ink : C.onDark;
  return (
    <Animated.View testID={`to2-token-${item.id}`} style={[s.token, look, { width: box.width }, place, held && s.lifted, waiting && s.held]}>
      {item.done && box.height > S.shareLeast ? <Icon name="check" size={S.icon} color={words} /> : null}
      <T role="token" color={words} numberOfLines={1}>{workout.short}</T>
    </Animated.View>
  );
}
