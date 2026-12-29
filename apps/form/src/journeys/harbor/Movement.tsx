import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import type { Journey, Training } from '../model';
import { announceScreen } from '../preview';
import type { Demo } from '../shared/demo';
import { Copy, Round, Symbol, useHarbor } from './controls';
import { Figure } from './figure/Figure';
import { figureMove } from './figure/moves';
import type { Place } from './figure/place';
import { useTone } from './tone';
import { dissolve, s as page, size } from './tokens';
import { s, stage } from './workout.tokens';

type Mode = 'large' | 'cues';
const floor = new Set(['push-up', 'floor-press', 'glute-bridge', 'dead-bug', 'forearm-plank']);
/** Bent or stepping: they need more width than someone upright, and sit lower on the right. */
const broad = new Set(['supported-row', 'dumbbell-hinge', 'bodyweight-squat', 'split-squat', 'wall-push-up']);
/** Movements already watched in this workout. Their later sets open on the cues. */
const watched = new Set<string>();

/** Fades what leaves, then what arrives, so two sets of words never sit on each other. `keep` still holds its place. */
function Layer({ show, front, keep, children }: { show: boolean; front?: boolean; keep?: boolean; children: ReactNode }) {
  const [mounted, mount] = useState(show || !!keep);
  const opacity = useRef(new Animated.Value(show ? 1 : 0)).current;
  const first = useRef(true);
  if (show && !mounted) mount(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const change = Animated.timing(opacity, { toValue: show ? 1 : 0, duration: show ? stage.arrive : stage.leave,
      delay: show ? stage.settle : 0, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    change.start(({ finished }) => { if (finished && !show && !keep) mount(false); });
    return () => change.stop();
  }, [show, keep, opacity]);
  if (!mounted) return null;
  return <Animated.View pointerEvents={show ? 'box-none' : 'none'} style={[!keep && s.layer, front && s.front, { opacity }]}
    accessibilityElementsHidden={!show} importantForAccessibility={show ? 'auto' : 'no-hide-descendants'}
    {...(Platform.OS === 'web' ? { 'aria-hidden': !show } : {})}>{children}</Animated.View>;
}

/** Where nothing may travel, the person fades out, takes the new size unseen, and fades back in with the new words. */
function useSeat(mode: Mode, plain: boolean) {
  const [seat, setSeat] = useState(mode);
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!plain) { opacity.setValue(1); return; }
    const timing = (toValue: number, duration: number) => Animated.timing(opacity, { toValue, duration, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    const change = seat === mode ? timing(1, stage.arrive) : timing(0, stage.leave);
    change.start(({ finished }) => { if (finished) setSeat(mode); });
    return () => change.stop();
  }, [mode, plain, seat, opacity]);
  useEffect(() => { if (!plain) setSeat(mode); }, [mode, plain]);
  return { seat: plain ? seat : mode, opacity };
}

function Pill({ label, icon, onPress }: { label: string; icon: 'cues' | 'info'; onPress(): void }) {
  const tone = useTone();
  const { large } = useHarbor();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [s.pill, large && s.pillTight, { backgroundColor: tone.surface }, pressed && page.press]}>
    {!large && <Symbol name={icon} width={size.small} tint={tone.action} />}
    <Copy face="detail" accent>{label}</Copy>
  </Pressable>;
}

/**
 * The movement and its cues share one space. The movement plays through twice at full size, then moves to a small view
 * at the top right and the cues take over. Nothing outside this space moves while that happens.
 */
export function Movement({ j, run, demo }: { j: Journey; run: Training; demo: Demo }) {
  const { move, cue, session, editing } = run;
  const { short, large, quiet, contentWidth } = useHarbor();
  const tone = useTone();
  const id = session.id + '/' + move.key;
  const [mode, setMode] = useState<Mode>(() =>
    editing || watched.has(id) || session.sets.some(set => set.key === move.key) ? 'cues' : 'large');
  const auto = useRef(true);
  const [box, measure] = useState<{ w: number; h: number; real?: boolean }>({ w: contentWidth, h: stage.min });
  const [head, setHead] = useState(0);
  const [lead, setLead] = useState(0);
  const [room, setRoom] = useState(0);
  const [need, setNeed] = useState(0);
  const [before, setBefore] = useState<string>();
  const drawn = !!figureMove(move.movement);
  const [ready, setReady] = useState<'live' | 'none'>();
  const { seat, opacity } = useSeat(mode, quiet || ready === 'none');
  const mini = short ? stage.miniShort : stage.mini;
  const reserved = drawn ? mini.w + stage.gap : 0;
  const options = move.cues.includes(cue) ? move.cues : cue ? [cue] : [];
  const chosen = !!j.data.primary[move.id];
  const count = options.length > 1 ? ' · ' + (options.indexOf(cue) + 1) + ' of ' + options.length : '';
  const cueLabel = (chosen ? 'Your cue' : 'Cue') + count;

  useEffect(() => announceScreen(mode === 'cues' ? 'cues' : 'set'), [mode]);
  const showCues = () => { watched.add(id); setMode('cues'); };
  const enlarge = () => { auto.current = false; haptic('selection'); setMode('large'); };
  const again = () => { if (auto.current && mode === 'large' && !demo.held && !quiet) showCues(); };
  const choose = (next: string) => {
    haptic('selection');
    setBefore(cue);
    j.data.pin(move.id, next);
  };
  const undo = () => { if (before) j.data.pin(move.id, before); setBefore(undefined); };

  // Words wait one moment for their real height, so nothing is seen moving into place.
  const settled = !!box.real && head > 0;
  const bottom = stage.keys;
  const lying = !!move.movement && floor.has(move.movement);
  const free = Math.max(stage.least, box.h - head - bottom);
  // Someone standing fills the height beside the words. Someone on the floor needs the width below them.
  const beside = box.w - stage.gutter * 2 - reserved + stage.gutter + 4;
  const wide = short ? stage.broadShort : stage.broad;
  const big: Place = lying ? { x: box.w / 2, y: head + free / 2 - (short ? stage.lift : 0), w: Math.max(80, box.w - stage.side * 2), h: free + (short ? stage.lift * 2 : 0) }
    : move.movement && broad.has(move.movement) ? { x: box.w * wide.x, y: (head * wide.under + box.h - bottom) / 2,
      w: box.w * wide.w, h: Math.max(stage.least, box.h - bottom - head * wide.under) }
    : { x: (beside + box.w - stage.side) / 2 - stage.lean, y: (box.h - bottom) / 2, w: (box.w - stage.side - beside) * stage.reach, h: Math.max(80, box.h - bottom - 4) };
  const place: Place = seat === 'large' || !drawn
    ? big : { x: box.w - stage.gutter - mini.w / 2, y: mini.h / 2, w: mini.w - (lying ? 2 : 10), h: mini.h - 12 };
  const titleWidth = Math.max(120, box.w - stage.gutter * 2 - reserved);
  const guide = () => j.go('guide', { guide: move });

  return <View testID="workout-stage" style={[s.stage, large && { minHeight: Math.max(stage.min, head + (lying ? stage.large : short ? 0 : stage.more) + bottom) }, Platform.OS === 'web' && !settled && s.unsettled]}
    onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width !== box.w || layout.height !== box.h) measure({ w: layout.width, h: layout.height, real: true });
    }}>
      <Layer show={mode === 'cues'}>
        <View style={[s.listArea, short && s.listAreaShort, { top: head - lead }]}>
          <ScrollView style={[page.fill, Platform.OS === 'web' && need > room + 1 && dissolve]} contentContainerStyle={!short && s.listEnd}
            onLayout={({ nativeEvent: { layout } }) => setRoom(layout.height)} onContentSizeChange={(_, height) => setNeed(height)} nestedScrollEnabled
            showsVerticalScrollIndicator={false}>
            <View accessible={!before} accessibilityLabel={cueLabel + '. ' + cue} style={[s.list, s.lead, { paddingRight: stage.gutter + reserved, minHeight: drawn ? mini.h - head + lead + (short ? 1 : 8) : 0 }]}>
              <View style={[page.line, page.wrap]}>
                <Copy face="detail" quiet>{cueLabel}</Copy>
                {chosen && before && before !== cue && <Pressable accessibilityRole="button" accessibilityLabel="Undo cue change"
                  onPress={undo} style={({ pressed }) => [page.line, s.undo, pressed && page.press]}>
                  <Symbol name="undo" width={size.small} tint={tone.action} /><Copy face="detail" accent>Undo</Copy>
                </Pressable>}
              </View>
              <Copy testID="workout-lead-cue" face={large ? 'label' : short ? 'cueShort' : 'cue'} accessibilityLiveRegion="polite">{cue}</Copy>
            </View>
            {options.filter(option => option !== cue).map(option => <View key={option} style={[s.list, large && { paddingRight: stage.gutter + reserved }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={option} accessibilityHint="Show this cue first."
                onPress={() => choose(option)} style={({ pressed }) => [s.other, short && s.otherShort, { borderTopColor: tone.line }, pressed && page.press]}>
                <Copy>{option}</Copy>
              </Pressable>
            </View>)}
          </ScrollView>
        </View>
        <View style={s.keys}>
          <Pill label="Movement guide" icon="info" onPress={guide} />
          {drawn && !quiet && <Round icon={demo.held ? 'play' : 'pause'} label={demo.held ? 'Play demonstration' : 'Pause demonstration'} onPress={demo.toggle} />}
        </View>
      </Layer>
      {drawn && <Layer show={mode === 'cues'}>
        <View style={[s.mini, { width: mini.w, height: mini.h, backgroundColor: tone.raised }]} />
      </Layer>}
      {drawn && <Animated.View pointerEvents="box-none" style={[s.layer, { opacity }]}><Figure key={demo.take} movement={move.movement!} playing={demo.playing} at={demo.phase} place={place} calm={quiet || !box.real}
        turnable={mode === 'large'} label={move.name + ' demonstration' + (demo.pose ? ', ' + demo.pose.toLowerCase() + ' pose' : '')}
        onRep={reps => { if (reps >= stage.reps) again(); }} onReady={setReady} onTurn={() => { auto.current = false; }} /></Animated.View>}
      {drawn && mode === 'cues' && <Pressable testID="workout-mini" accessibilityRole="button" accessibilityLabel="Show movement larger" onPress={enlarge}
        style={({ pressed }) => [s.mini, s.miniKey, { width: mini.w, height: mini.h }, pressed && page.press]} />}
      {drawn && <Layer show={mode === 'cues'}><View pointerEvents="none" style={[s.mini, s.miniKey, { width: mini.w, height: mini.h }]}>
        <Symbol name="expand" width={size.small} tint={tone.ink} />
      </View></Layer>}
      {drawn && <Layer show={mode === 'large'} front>
        <View style={s.keys} pointerEvents="box-none">
          <View style={s.keyset}>
            {!quiet && <>
              <Round icon={demo.held ? 'play' : 'pause'} label={demo.held ? 'Play demonstration' : 'Pause demonstration'} onPress={demo.toggle} />
              <Round icon="replay" label="Replay demonstration" onPress={demo.replay} />
            </>}
            <Round icon="step" label="Next key pose" value={demo.poseText} onPress={demo.step} />
          </View>
          <Pill label="Show cues" icon="cues" onPress={showCues} />
        </View>
        {demo.pose && <Copy face="detail" quiet accessibilityLiveRegion="polite" style={s.pose}>{demo.pose} · still pose</Copy>}
      </Layer>}
      <View style={[s.title, s.front, { width: titleWidth }]} pointerEvents="box-none" onLayout={({ nativeEvent: { layout } }) => {
        if (Math.abs(layout.height - head) > 0.5) setHead(layout.height);
      }}>
        <Copy testID="workout-movement" accessibilityRole="header" face={short ? 'moveShort' : 'move'}>{move.name}</Copy>
        <View pointerEvents="box-none" onLayout={({ nativeEvent: { layout } }) => { if (Math.abs(layout.height - lead) > 0.5) setLead(layout.height); }}>
          <Layer show={mode === 'large'} keep>{cue ? <Pressable testID="workout-cue" accessibilityRole="button" focusable={mode === 'large'} tabIndex={mode === 'large' ? 0 : -1} accessibilityLabel={cueLabel + '. ' + cue}
            accessibilityHint="Show the cues now." onPress={showCues} style={({ pressed }) => [s.leadSmall, pressed && page.press]}>
            <Copy face="detail" accent>{cueLabel}</Copy>
            <Copy face="label">{cue}</Copy>
          </Pressable> : null}</Layer>
        </View>
      </View>
  </View>;
}

