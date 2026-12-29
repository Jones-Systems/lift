import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import { useAppActive } from '../../../../features/training/useAppActive';
import type { Move, Profile } from '../../../contract';
import { useStudioFontScale } from '../../../typeScale';
import { StillInPlace, turnsOf } from '../figure/Still';
import { moveLabel, type Target } from '../model';
import { lift, Tap, useOnScreen, useReveal } from '../motion';
import { BodyCredit, Still, Turnable } from '../Turnable';
import { Button, d, On, Txt, useGround, useLarge } from '../ui';
import { Fold, Mark, Slab, useFold } from './fold';
import { Sets } from './Sets';
import { p } from './tokens';

/** How an exercise has just arrived at its place. `at` tells one arrival from the next. */
export type Fresh = { id: string; how: 'swapped' | 'added' | 'moved'; at: number };
type RowEditing = { up?(): void; down?(): void; remove?(): void };
type Props = {
  move: Move; unit: Profile['unit']; open: boolean; toggle(): void; change(targets: Target[], text: string): void; swap(): void;
  /** Set on the Edit screen: the order can be changed from the closed row, and the sets lead when it opens. */
  editing?: RowEditing;
  /** What just changed here, with Undo. */ note?: ReactNode;
  fresh?: Fresh; /** Taken out: the row closes and the next ones fill the gap. */ leaving?: boolean;
  /** Something lies over the page, so the figure can rest. */ covered?: boolean; still?: boolean;
};

/** One planned exercise. Closed it is a short line; open it shows the movement, the steps in words and every set. */
export function MoveRow({ move, unit, open, toggle, change, swap, editing, note, fresh, leaving, covered, still }: Props) {
  const ground = useGround();
  const box = useRef<View>(null);
  const reveal = useReveal();
  const large = useLarge();
  const { width } = useWindowDimensions(), narrow = width < p.narrow;
  const inside = useFold(open, box);
  const place = useFold(!leaving);
  const { how, at } = fresh ?? {};
  useEffect(() => {
    if (!at || how === 'swapped') return;
    const timer = setTimeout(() => reveal(box.current), how === 'moved' ? p.time.slide : 0);
    return () => clearTimeout(timer);
  }, [at, how, reveal]);

  const label = moveLabel(move, unit);
  const [sets, reps, load] = label.split(' · ');
  const picture = narrow || large || (editing && width < p.roomy) ? p.still.small : p.still.row;
  const show = <>
    <Stage move={move} turning={inside.rested} covered={covered} />
    <Steps cues={move.cues ?? [move.cue]} />
  </>;
  return (
    <>
      <Slab still={open || still} style={how === 'moved' && s.over}>
        <Fold fold={place}><Mark on={at} arriving={how === 'added'}>
          <View ref={box} collapsable={false}>
            <View style={s.top}>
              <Tap accessibilityLabel={`${move.name}. ${label}`} accessibilityHint={open ? 'Closes this exercise' : 'Shows every set and how to do it'}
                accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })}
                onPress={() => { haptic('selection'); toggle(); }} style={[s.name, !!editing && s.close]}>
                {!(large && narrow) && <Still move={move} size={picture} />}
                <View style={s.words}>
                  <View style={s.title}><Txt role="strong">{move.name}</Txt>{editing && <Chevron open={open} />}</View>
                  {editing ? <>
                    <Txt role="small" tone="muted">{`${sets} · ${reps}`}</Txt>
                    <Txt role="small" tone="muted">{load}</Txt>
                  </> : <Txt role="small" tone="muted">{label}</Txt>}
                </View>
                {!editing && <Chevron open={open} />}
              </Tap>
              {editing && (
                <View style={[s.order, large && s.stack]}>
                  <Shift way="up" name={move.name} press={editing.up} />
                  <Shift way="down" name={move.name} press={editing.down} />
                </View>
              )}
            </View>
            <Fold fold={inside}><View style={[s.open, { borderColor: ground.line }]}>
              {!editing && show}
              <Sets move={move} unit={unit} change={change} />
              {/* Below the steppers, so nothing moves under a finger that is still pressing them. */}
              {open && note}
              <View style={s.pair}>
                <Button kind="soft" icon="repeat" label="Swap exercise" onPress={swap} style={s.action} />
                {editing?.remove && <Button kind="soft" icon="trash-2" label={`Remove ${move.name}`} text="Remove" onPress={editing.remove} style={s.action} />}
              </View>
              {editing && show}
            </View></Fold>
          </View>
        </Mark></Fold>
      </Slab>
      {/* Outside the row, so a row that changes places keeps its size on the way. */}
      {!open && note}
    </>
  );
}
/** Moves an exercise one place. At the end of the list it stays, switched off, so the others keep still. */
function Shift({ way, name, press }: { way: 'up' | 'down'; name: string; press?(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={`Move ${name} ${way}`} accessibilityState={{ disabled: !press }} disabled={!press} onPress={press} depth={0.94}
      style={[s.shift, !press && s.off]}>
      <View style={way === 'up' ? s.up : s.down}><Icon name="arrow-right" size={d.icon.button} color={ground.action} /></View>
    </Tap>
  );
}

export function Chevron({ open }: { open: boolean }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = reduced ? Number(open) : withTiming(Number(open), { duration: p.time.open, easing: lift });
    return () => cancelAnimation(turn);
  }, [open, reduced, turn]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return <Animated.View style={motion}><Icon name="chevron-down" size={d.icon.row} color={ground.muted} /></Animated.View>;
}

/** The person showing the movement, in soft light on the deep tone. It moves once the row lies open and rests out of sight. */
function Stage({ move, turning, covered }: { move: Move; turning: boolean; covered?: boolean }) {
  const awake = useAppActive();
  const short = useWindowDimensions().height < p.short;
  const [ref, seen] = useOnScreen();
  // The picture is there while the row opens. Once the person has their own, this one leaves.
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [taken, take] = useState(false);
  useEffect(() => {
    if (!turning) { take(false); return; }
    const timer = setTimeout(() => take(true), p.time.handover);
    return () => clearTimeout(timer);
  }, [turning]);
  return (
    <On ground="deep">
      <View ref={ref} collapsable={false} style={[s.stage, { height: short ? p.stage.short : p.stage.height }]}
        onLayout={({ nativeEvent: { layout: { width, height } } }) => setBox({ width, height })}>
        {!taken && box.width > 0 && <View aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill}><StillInPlace id={turnsOf(move) ?? 'stand'} {...box} /></View>}
        {turning && <Turnable move={move} playing={awake && seen && !covered} label={`${move.name} demonstration`} style={StyleSheet.absoluteFill} />}
      </View>
      <On ground="leaf"><BodyCredit /></On>
    </On>
  );
}

/** What to do, in the order it is done. */
export function Steps({ cues }: { cues: readonly string[] }) {
  const size = p.cue * Math.max(1, useStudioFontScale());
  return (
    <View style={s.steps}>
      {cues.map((cue, i) => (
        <View key={cue} style={s.step} accessible accessibilityLabel={`Step ${i + 1}. ${cue}`}>
          <Txt role="strong" tone="accent" style={{ width: size }}>{i + 1}</Txt>
          <Txt style={s.words}>{cue}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  over: { zIndex: p.front },
  words: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 0, flexDirection: 'row', alignItems: 'center', gap: d.gap.lg, minHeight: p.still.row + d.gap.lg, paddingVertical: d.gap.xs },
  close: { gap: d.gap.md },
  order: { flexDirection: 'row' },
  stack: { flexDirection: 'column' },
  shift: { width: d.touch, height: d.touch, alignItems: 'center', justifyContent: 'center', borderRadius: d.round.full },
  off: { opacity: p.off },
  up: { transform: [{ rotate: '-90deg' }] },
  down: { transform: [{ rotate: '90deg' }] },
  title: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  open: { gap: d.gap.lg, paddingTop: d.gap.sm, paddingBottom: d.gap.xxl },
  stage: { overflow: 'hidden', backgroundColor: p.lit, borderRadius: d.round.lg },
  steps: { gap: d.gap.sm },
  step: { flexDirection: 'row', gap: d.gap.sm },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  action: { flexGrow: 1, paddingHorizontal: d.gap.md, minHeight: d.touch },
});
