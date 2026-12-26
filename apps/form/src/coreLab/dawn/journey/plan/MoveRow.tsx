import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { PaperFigure } from '../../../../features/shared/illustration';
import { webChoice } from '../../../../features/shared/webChoice';
import { useAppActive } from '../../../../features/training/useAppActive';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Move, Profile } from '../../../contract';
import { useStudioFontScale } from '../../../typeScale';
import { moveLabel, type Target } from '../model';
import { Rise, settle, Tap, useOnScreen, useReveal } from '../motion';
import { Button, d, light, theme, Txt } from '../ui';
import { Backing, Holder, Leaf, PageTurn, Slab, Spot, Unfold } from './paper';
import { SetWindows } from './SetWindows';

type RowEditing = { earlier?(): void; later?(): void; remove?(): void };
type Props = {
  move: Move; unit: Profile['unit']; index: number; open: boolean; toggle(): void;
  change(targets: Target[]): void; swap(): void; editing?: RowEditing;
  /** How this movement has just arrived. A swapped one turns over like a page, an added one comes into view. */
  fresh?: 'swapped' | 'added';
};

/** One planned movement. Closed it is a short line; open it is a sheet of paper with the figure, the steps and every set. */
export function MoveRow({ move, unit, index, open, toggle, change, swap, editing, fresh }: Props) {
  const box = useRef<View>(null);
  const reveal = useReveal();
  const turned = fresh === 'swapped';
  const settled = useRef(fresh !== 'added');
  useEffect(() => {
    // Opening, moving or adding a row brings it into view. Rows that were simply there stay put.
    if (settled.current) { settled.current = false; return; }
    if (!open && fresh !== 'added') return;
    const frame = requestAnimationFrame(() => reveal(box.current));
    return () => cancelAnimationFrame(frame);
  }, [open, index, fresh, reveal]);
  const label = moveLabel(move, unit);
  const detail = (
    <PageTurn on={turned}>
      <Slab style={[s.top, open && s.topOpen]}>
        <Tap accessibilityLabel={`${move.name}. ${label}`} accessibilityHint={open ? 'Folds this exercise away' : 'Shows how to do it and every set'}
          accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })}
          onPress={() => { haptic('selection'); toggle(); }} style={s.row}>
          {!open && <Spot move={move} size={d.plan.spot} patch={index} />}
          <Words open={open}>
            <Txt role={open ? 'title' : 'lead'} style={open ? undefined : s.name}>{move.name}</Txt>
            <Txt role="small" tone="muted">{label}</Txt>
          </Words>
          <Chevron open={open} />
        </Tap>
      </Slab>
      {open && (
        <Unfold still={turned}>
          <Slab><Leaf at={0} style={s.show}>
            <Stage move={move} />
            <Steps cues={move.cues ?? [move.cue]} />
          </Leaf></Slab>
          <Leaf at={1} style={s.sets}><SetWindows move={move} unit={unit} change={change} /></Leaf>
          <Slab><Leaf at={2} style={s.foot}>
            <View style={s.actions}>
              <Button kind="soft" icon="repeat" label="Swap exercise" onPress={swap} style={s.swap} />
              {editing?.remove && <Button kind="plain" icon="trash-2" label={`Remove ${move.name}`} text="Remove" onPress={editing.remove} style={s.small} />}
            </View>
            {(editing?.earlier || editing?.later) && <View style={s.actions}>
              {editing?.earlier && <Button kind="soft" icon="chevron-up" label={`Move ${move.name} earlier`} text="Earlier" onPress={editing.earlier} style={s.small} />}
              {editing?.later && <Button kind="soft" icon="chevron-down" label={`Move ${move.name} later`} text="Later" onPress={editing.later} style={s.small} />}
            </View>}
          </Leaf></Slab>
        </Unfold>
      )}
    </PageTurn>
  );
  return (
    <Holder>
      <Rise index={index} tilt={index % 2 ? -1 : 1} distance={d.gap.lg}><View ref={box} collapsable={false}>{open && <Backing still={turned} />}{detail}</View></Rise>
    </Holder>
  );
}

/** The name slides over to where the small figure stood, because the large one now shows below it. */
function Words({ open, children }: { open: boolean; children: ReactNode }) {
  const reduced = useReduceMotion();
  const x = useSharedValue(0);
  const last = useRef(open);
  useEffect(() => {
    if (last.current === open) return;
    last.current = open;
    if (!reduced) { x.value = open ? d.plan.spot + d.gap.md : -d.gap.md; x.value = withSpring(0, settle); }
  }, [open, reduced, x]);
  useEffect(() => () => cancelAnimation(x), [x]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={[s.words, motion]}>{children}</Animated.View>;
}

function Chevron({ open }: { open: boolean }) {
  const reduced = useReduceMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = reduced ? Number(open) : withSpring(Number(open), settle);
    return () => cancelAnimation(turn);
  }, [open, reduced, turn]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return <Animated.View style={motion}><Icon name="chevron-down" size={22} color={theme.action} /></Animated.View>;
}

/** The moving figure in the light of a low sun. It rests whenever it cannot be seen. */
function Stage({ move }: { move: Move }) {
  const awake = useAppActive();
  const [ref, seen] = useOnScreen();
  return (
    <View ref={ref} collapsable={false} style={s.stage} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 326 168" preserveAspectRatio="xMidYMax slice">
        <Path fill={light.butter} d="M0 0H326V168H0Z" />
        <Path fill={light.glow} d="M58 168C30 88 88 14 166 14C244 14 296 88 270 168Z" />
        <Path fill={light.sun} d="M86 168C64 104 104 36 164 34C226 36 264 102 244 168Z" />
        <Path fill={light.sunDeep} opacity={0.55} d="M80 136Q160 156 248 118Q256 146 244 168H86Q78 150 80 136Z" />
        <Path fill={light.blush} d="M0 128Q46 112 96 134Q150 152 214 140Q276 126 326 138V168H0Z" />
        <Path fill={light.mist} d="M0 146Q80 134 164 146Q250 156 326 144V168H0Z" />
        <Ellipse cx={163} cy={158} rx={104} ry={7} fill={light.water} />
      </Svg>
      <PlannedGrip move={move}>
        <PaperFigure movement={move.movement} size={d.plan.stage} state="demo" paused={!awake || !seen} decorative />
      </PlannedGrip>
    </View>
  );
}

function Steps({ cues }: { cues: readonly string[] }) {
  const size = d.plan.step * Math.max(1, useStudioFontScale());
  return (
    <View style={s.steps}>
      {cues.map((cue, i) => (
        <View key={cue} style={s.step} accessible accessibilityLabel={`Step ${i + 1}. ${cue}`}>
          <View style={[s.number, { width: size, height: size, borderRadius: size, backgroundColor: [light.butter, light.sun, light.gold][i % 3] }]}><Txt role="small" center style={s.digit}>{i + 1}</Txt></View>
          <Txt style={s.cue}>{cue}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  top: { backgroundColor: theme.paper },
  topOpen: { backgroundColor: theme.card, borderTopLeftRadius: d.round.xl, borderTopRightRadius: d.round.lg, paddingLeft: d.gap.lg, paddingRight: d.gap.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.plan.spot + d.gap.sm, paddingVertical: d.gap.xs, paddingRight: d.gap.sm },
  words: { flex: 1 },
  name: { fontFamily: theme.bold },
  show: { backgroundColor: theme.card, paddingBottom: d.gap.lg },
  stage: { height: d.plan.stage, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', marginHorizontal: d.gap.sm, borderTopLeftRadius: d.round.lg, borderTopRightRadius: d.round.xl, borderBottomLeftRadius: d.round.xl, borderBottomRightRadius: d.round.lg },
  steps: { gap: d.gap.sm, paddingHorizontal: d.gap.lg, paddingTop: d.gap.md },
  step: { flexDirection: 'row', gap: d.gap.md },
  number: { alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: theme.bold },
  cue: { flex: 1 },
  sets: { backgroundColor: light.cream, paddingHorizontal: d.gap.lg, paddingTop: d.gap.md, paddingBottom: d.gap.lg },
  foot: { backgroundColor: theme.card, borderBottomLeftRadius: d.round.lg, borderBottomRightRadius: d.round.xl, padding: d.gap.md, gap: d.gap.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  swap: { flexGrow: 1 },
  small: { flexGrow: 1, paddingHorizontal: d.gap.md },
});
