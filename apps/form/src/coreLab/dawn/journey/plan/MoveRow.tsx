import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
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
import { BodyCredit, canTurn, Turnable } from '../Turnable';
import { Button, Card, d, IconButton, light, theme, Txt, useGutter, useLarge } from '../ui';
import { Carry, Fold, Leaf, PageTurn, Slab, slideTime, Spot, toneOf, useFold } from './paper';
import { SetWindows } from './SetWindows';

/** How an exercise has just arrived at its place. `at` tells one arrival from the next. */
export type Fresh = { id: string; how: 'swapped' | 'added' | 'moved'; at: number };
type RowEditing = { up?(): void; down?(): void; remove?(): void };
type Props = {
  move: Move; unit: Profile['unit']; index: number; open: boolean; toggle(): void; change(targets: Target[]): void; swap(): void;
  /** Set on the Edit screen: the row is a card that shows how to change it before it is opened. */
  editing?: RowEditing;
  fresh?: Fresh; /** Taken out: the row folds away and the next ones close the gap. */ leaving?: boolean;
  /** Something lies over the page, so the figure can rest. */ covered?: boolean; still?: boolean;
};

/** One planned exercise. Closed it is a short line; open it is a sheet of paper with every set, the figure and the steps. */
export function MoveRow({ move, unit, index, open, toggle, change, swap, editing, fresh, leaving, covered, still }: Props) {
  const box = useRef<View>(null);
  const reveal = useReveal();
  const large = useLarge();
  const narrow = useWindowDimensions().width < 360;
  const sheet = useFold(open, box);
  const place = useFold(!leaving);
  const { how, at } = fresh ?? {};
  useEffect(() => {
    if (!at || how === 'swapped') return;
    const timer = setTimeout(() => reveal(box.current), how === 'moved' ? slideTime : 0);
    return () => clearTimeout(timer);
  }, [at, how, reveal]);

  const label = moveLabel(move, unit);
  const [sets, reps, load] = label.split(' · ');
  const cut = (['a', 'b', 'c'] as const)[toneOf(move)];
  const show = (
    <Leaf at={editing ? 2 : 0} style={[s.show, editing && s.showLast]}>
      <Stage move={move} turning={sheet.rested} covered={covered} />
      <Steps cues={move.cues ?? [move.cue]} />
    </Leaf>
  );
  const windows = <Leaf at={editing ? 0 : 1} style={s.sets}><SetWindows move={move} unit={unit} change={change} /></Leaf>;
  const actions = (
    <Leaf at={editing ? 1 : 2} style={s.actions}>
      <Button kind="soft" icon="repeat" label="Swap exercise" onPress={swap} style={s.action} />
      {editing?.remove && <Button kind="plain" icon="trash-2" label={`Remove ${move.name}`} text="Remove" onPress={editing.remove} style={s.action} />}
      {editing && (editing.up || editing.down) && (
        <View style={s.order}>
          <MoveButton way="up" name={move.name} press={editing.up} words />
          <MoveButton way="down" name={move.name} press={editing.down} words />
        </View>
      )}
    </Leaf>
  );
  return (
    <Slab still={open || still} style={how === 'moved' && s.over}>
      <Rise index={index} tilt={index % 2 ? -1 : 1} distance={d.gap.lg}>
        <Fold fold={place}><Leaf at={0}><Carry on={how === 'moved' ? at : undefined}>
          <View ref={box} collapsable={false}>
            {(editing || sheet.shown) && <Card cut={cut} style={[StyleSheet.absoluteFill, !editing && s.wide]}>{null}</Card>}
            <PageTurn on={how === 'swapped'}>
              <View style={[s.top, editing && s.topCard, editing && large && s.topLarge]}>
                <Tap accessibilityLabel={`${move.name}. ${label}`} accessibilityHint={open ? 'Closes this exercise' : 'Shows every set and how to do it'}
                  accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })}
                  onPress={() => { haptic('selection'); toggle(); }} style={[s.name, narrow && s.nameNarrow, editing && large && s.whole]}>
                  {!(large && narrow) && <Spot move={move} size={editing && narrow ? d.plan.spotSmall : d.plan.spot} />}
                  <View style={s.words}>
                    <Txt role="lead" style={s.bold}>{move.name}</Txt>
                    {editing ? (
                      <>
                        <View style={s.amount}><Txt role="small" tone="action" style={s.bold}>{`${sets} · ${reps.replace(' to ', '–')}`}</Txt>{!narrow && <Chevron open={open} size={18} />}</View>
                        <View style={s.amount}><Txt role="small" tone="muted">{load}</Txt>{narrow && <Chevron open={open} size={18} />}</View>
                      </>
                    ) : <Txt role="small" tone="muted">{label}</Txt>}
                  </View>
                  {!editing && <Chevron open={open} size={22} />}
                </Tap>
                {editing && !open && (
                  <View style={s.controls}>
                    <IconButton label={`Swap ${move.name}`} icon="repeat" color={theme.action} onPress={swap} />
                    <View style={large && s.order}>
                      <MoveButton way="up" name={move.name} press={editing.up} />
                      <MoveButton way="down" name={move.name} press={editing.down} />
                    </View>
                  </View>
                )}
              </View>
              <View style={!editing && s.wide}><Fold fold={sheet}>
                {editing ? <>{windows}{actions}{show}</> : <>{show}{windows}{actions}</>}
              </Fold></View>
            </PageTurn>
          </View>
        </Carry></Leaf></Fold>
      </Rise>
    </Slab>
  );
}

/** An arrow that moves an exercise one place. At the end of the list it stays, switched off, so the others keep still. */
function MoveButton({ way, name, press, words }: { way: 'up' | 'down'; name: string; press?(): void; words?: boolean }) {
  return (
    <Tap accessibilityLabel={`Move ${name} ${way}`} accessibilityState={{ disabled: !press }} disabled={!press} onPress={press} depth={0.94}
      style={[s.mover, words && s.moverWords, !press && s.off]}>
      <View style={way === 'up' ? s.up : s.down}><Icon name="arrow-right" size={21} color={theme.action} /></View>
      {words && <Txt role="strong" tone="action">{`Move ${way}`}</Txt>}
    </Tap>
  );
}

function Chevron({ open, size }: { open: boolean; size: number }) {
  const reduced = useReduceMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = reduced ? Number(open) : withSpring(Number(open), settle);
    return () => cancelAnimation(turn);
  }, [open, reduced, turn]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return <Animated.View style={motion}><Icon name="chevron-down" size={size} color={theme.action} /></Animated.View>;
}

// Milliseconds the flat figure stays while the turnable one gets ready, and the size of both.
const handover = 140;
const figure = d.plan.stage - d.gap.md;

/** The moving figure in the light of a low sun. It can be turned once the sheet lies open, and rests while it cannot be seen. */
function Stage({ move, turning, covered }: { move: Move; turning: boolean; covered?: boolean }) {
  const awake = useAppActive();
  const { width } = useWindowDimensions();
  const gutter = useGutter();
  const [ref, seen] = useOnScreen();
  const reduced = useReduceMotion();
  const playing = awake && seen && !covered;
  // The turnable figure needs a moment before it draws. The flat one stays until then, so the stage is never empty.
  const [handed, hand] = useState(false);
  useEffect(() => {
    if (!turning) { hand(false); return; }
    const timer = setTimeout(() => hand(true), reduced ? 0 : handover);
    return () => clearTimeout(timer);
  }, [reduced, turning]);
  const label = `${move.name} demonstration`;
  const flat = <PlannedGrip move={move}><PaperFigure movement={move.movement} size={figure} state="demo" paused={!playing} label={label} /></PlannedGrip>;
  const beside = (width - gutter * 2 - d.gap.sm * 2 - figure) / 2 - d.gap.sm;
  return (
    <View>
      <View ref={ref} collapsable={false} style={s.stage}>
        <View aria-hidden pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 326 168" preserveAspectRatio="xMidYMax slice">
            <Path fill={light.butter} d="M0 0H326V168H0Z" />
            <Path fill={light.glow} d="M58 168C30 88 88 14 166 14C244 14 296 88 270 168Z" />
            <Path fill={light.sun} d="M86 168C64 104 104 36 164 34C226 36 264 102 244 168Z" />
            <Path fill={light.sunDeep} opacity={0.55} d="M80 136Q160 156 248 118Q256 146 244 168H86Q78 150 80 136Z" />
            <Path fill={light.blush} d="M0 128Q46 112 96 134Q150 152 214 140Q276 126 326 138V168H0Z" />
            <Path fill={light.mist} d="M0 146Q80 134 164 146Q250 156 326 144V168H0Z" />
            <Ellipse cx={163} cy={158} rx={104} ry={7} fill={light.water} />
          </Svg>
        </View>
        {turning && <Turnable move={move} size={figure} playing={playing} label={label} corner={{ right: -beside, bottom: d.gap.sm }}>{flat}</Turnable>}
        {!handed && <View aria-hidden={turning || undefined} pointerEvents="none" style={turning && s.leavingFigure}>{flat}</View>}
      </View>
      {canTurn(move) && <BodyCredit style={s.credit} />}
    </View>
  );
}

function Steps({ cues }: { cues: readonly string[] }) {
  const size = d.plan.step * Math.max(1, useStudioFontScale());
  return (
    <View style={s.steps}>
      {cues.map((cue, i) => (
        <View key={cue} style={s.step} accessible accessibilityLabel={`Step ${i + 1}. ${cue}`}>
          <View style={[s.number, { width: size, height: size, borderRadius: size }]}><Txt role="small" center style={s.bold}>{i + 1}</Txt></View>
          <Txt style={s.words}>{cue}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  over: { zIndex: d.solid },
  wide: { marginHorizontal: -d.gap.sm },
  whole: { flexBasis: '100%' },
  bold: { fontFamily: theme.bold },
  words: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  topCard: { minHeight: d.plan.controls, padding: d.gap.sm },
  topLarge: { flexWrap: 'wrap', justifyContent: 'flex-end' },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 0, flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.plan.spot + d.gap.sm, paddingVertical: d.gap.xs, paddingRight: d.gap.xs },
  nameNarrow: { gap: d.gap.sm },
  amount: { flexDirection: 'row', alignItems: 'center', gap: d.gap.hair },
  controls: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  mover: { minWidth: d.touch, minHeight: d.touch, flexDirection: 'row', gap: d.gap.sm, alignItems: 'center', justifyContent: 'center', borderRadius: d.round.lg },
  moverWords: { flexGrow: 1, backgroundColor: theme.soft, paddingHorizontal: d.gap.md, minHeight: d.touch + d.gap.sm },
  off: { opacity: d.plan.off },
  up: { transform: [{ rotate: '-90deg' }] },
  down: { transform: [{ rotate: '90deg' }] },
  show: { backgroundColor: theme.card, paddingBottom: d.gap.lg },
  showLast: { borderBottomLeftRadius: d.round.lg, borderBottomRightRadius: d.round.lg },
  stage: { height: d.plan.stage, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', marginHorizontal: d.gap.sm, borderTopLeftRadius: d.round.lg, borderTopRightRadius: d.round.xl, borderBottomLeftRadius: d.round.xl, borderBottomRightRadius: d.round.lg },
  leavingFigure: { position: 'absolute', bottom: 0 },
  credit: { paddingTop: d.gap.xs },
  steps: { gap: d.gap.sm, paddingHorizontal: d.gap.lg, paddingTop: d.gap.md },
  step: { flexDirection: 'row', gap: d.gap.md },
  number: { alignItems: 'center', justifyContent: 'center', backgroundColor: light.butter },
  sets: { backgroundColor: light.cream, paddingHorizontal: d.gap.lg, paddingTop: d.gap.md, paddingBottom: d.gap.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, backgroundColor: theme.card, borderBottomLeftRadius: d.round.lg, borderBottomRightRadius: d.round.lg, padding: d.gap.md },
  action: { flexGrow: 1, paddingHorizontal: d.gap.md },
  order: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, flexGrow: 1, maxWidth: '100%' },
});
