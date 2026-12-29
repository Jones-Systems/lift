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
/** Movements already watched in this workout. Their later sets open on the cues. */
const watched = new Set<string>();

/** Fades what leaves, then what arrives, so two sets of words never sit on each other. */
function Layer({ show, quiet, front, children }: { show: boolean; quiet: boolean; front?: boolean; children: ReactNode }) {
  const [mounted, mount] = useState(show);
  const opacity = useRef(new Animated.Value(show ? 1 : 0)).current;
  const first = useRef(true);
  if (show && !mounted) mount(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const change = Animated.timing(opacity, { toValue: show ? 1 : 0, duration: show ? stage.arrive : stage.leave,
      delay: show && !quiet ? stage.settle : 0, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    change.start(({ finished }) => { if (finished && !show) mount(false); });
    return () => change.stop();
  }, [show, quiet, opacity]);
  if (!mounted) return null;
  return <Animated.View pointerEvents={show ? 'box-none' : 'none'} style={[s.layer, front && s.front, { opacity }]}
    accessibilityElementsHidden={!show} importantForAccessibility={show ? 'auto' : 'no-hide-descendants'}
    {...(Platform.OS === 'web' ? { 'aria-hidden': !show } : {})}>{children}</Animated.View>;
}

function Pill({ label, icon, onPress }: { label: string; icon: 'cues' | 'info'; onPress(): void }) {
  const tone = useTone();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [s.pill, { backgroundColor: tone.surface }, pressed && page.press]}>
    <Symbol name={icon} width={size.small} tint={tone.action} />
    <Copy face="detail" accent>{label}</Copy>
  </Pressable>;
}

/**
 * The movement and its cues share one space. The movement plays through twice at full size, then moves to a small view
 * at the top right and the cues take over. Nothing outside this space moves while that happens.
 */
export function Movement({ j, run, demo }: { j: Journey; run: Training; demo: Demo }) {
  const { move, cue, session, editing } = run;
  const { short, large, quiet } = useHarbor();
  const tone = useTone();
  const id = session.id + '/' + move.key;
  const [mode, setMode] = useState<Mode>(() =>
    editing || watched.has(id) || session.sets.some(set => set.key === move.key) ? 'cues' : 'large');
  const auto = useRef(true);
  const [state, ready] = useState<'live' | 'none'>();
  const [box, measure] = useState({ w: 0, h: 0 });
  const [head, setHead] = useState(stage.headGuess);
  const [lead, setLead] = useState(0);
  const [need, setNeed] = useState(0);
  const [before, setBefore] = useState<string>();
  const drawn = !!figureMove(move.movement);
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
  // Without a live person nothing plays through, so the cues follow after about as long.
  useEffect(() => {
    if (state !== 'none' || mode !== 'large' || quiet || demo.held || !auto.current) return;
    const timer = setTimeout(showCues, stage.wait);
    return () => clearTimeout(timer);
  }, [state, mode, quiet, demo.held]);

  const choose = (next: string) => {
    haptic('selection');
    setBefore(cue);
    j.data.pin(move.id, next);
  };
  const undo = () => { if (before) j.data.pin(move.id, before); setBefore(undefined); };

  const bottom = stage.keys;
  const lying = !!move.movement && floor.has(move.movement);
  const free = Math.max(stage.least, box.h - head - bottom);
  // Someone standing fills the height beside the words. Someone on the floor needs the width below them.
  const beside = box.w - stage.gutter * 2 - reserved + stage.gutter + 4;
  const big: Place = lying || large ? { x: box.w / 2, y: head + free / 2, w: Math.max(80, box.w - stage.side * 2), h: free }
    : { x: (beside + box.w - stage.side) / 2, y: (box.h - bottom) / 2, w: box.w - stage.side - beside, h: Math.max(80, box.h - bottom - 4) };
  const place: Place = mode === 'large' || !drawn
    ? big : { x: box.w - stage.gutter - mini.w / 2, y: mini.h / 2, w: mini.w - 10, h: mini.h - 12 };
  const titleWidth = Math.max(120, box.w - stage.gutter * 2 - reserved);
  const guide = () => j.go('guide', { guide: move });

  return <View testID="workout-stage" style={[s.stage, large && { flexGrow: 0, flexBasis: 'auto', height: Math.max(stage.large, need + head + bottom) }]}
    onLayout={({ nativeEvent: { layout } }) => {
      if (layout.width !== box.w || layout.height !== box.h) measure({ w: layout.width, h: layout.height });
    }}>
    {box.w > 0 && <>
      <Layer show={mode === 'cues'} quiet={quiet}>
        <View style={[s.listArea, { top: head - lead }]}>
          <ScrollView style={[page.fill, Platform.OS === 'web' && dissolve]} contentContainerStyle={s.listEnd} nestedScrollEnabled
            showsVerticalScrollIndicator={false} onContentSizeChange={(_, height) => setNeed(height)}>
            <View style={[s.list, s.lead, { paddingRight: stage.gutter + reserved, minHeight: drawn ? mini.h - head + lead + 8 : 0 }]}>
              <View style={[page.line, page.wrap]}>
                <Copy face="detail" quiet>{cueLabel}</Copy>
                {chosen && before && before !== cue && <Pressable accessibilityRole="button" accessibilityLabel="Undo cue change"
                  onPress={undo} hitSlop={12} style={({ pressed }) => [page.line, pressed && page.press]}>
                  <Symbol name="undo" width={size.small} tint={tone.action} /><Copy face="detail" accent>Undo</Copy>
                </Pressable>}
              </View>
              <Copy testID="workout-lead-cue" face="cue" accessibilityLiveRegion="polite">{cue}</Copy>
            </View>
            {options.filter(option => option !== cue).map(option => <View key={option} style={s.list}>
              <Pressable accessibilityRole="button" accessibilityLabel={option} accessibilityHint="Show this cue first."
                onPress={() => choose(option)} style={({ pressed }) => [s.other, { borderTopColor: tone.line }, pressed && page.press]}>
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
      {drawn && <Layer show={mode === 'cues'} quiet={quiet}>
        <View style={[s.mini, { width: mini.w, height: mini.h, backgroundColor: tone.raised }]} />
      </Layer>}
      {drawn && <Figure key={demo.take} movement={move.movement!} playing={demo.playing} at={demo.phase} place={place} calm={quiet}
        turnable={mode === 'large'} label={move.name + ' demonstration' + (demo.pose ? ', ' + demo.pose.toLowerCase() + ' pose' : '')}
        onRep={reps => { if (reps >= stage.reps) again(); }} onTurn={() => { auto.current = false; }} onReady={ready} />}
      {drawn && mode === 'cues' && <Pressable testID="workout-mini" accessibilityRole="button" accessibilityLabel="Show movement larger" onPress={enlarge}
        style={({ pressed }) => [s.mini, s.miniKey, { width: mini.w, height: mini.h }, pressed && page.press]}>
        <Symbol name="expand" width={size.small} tint={tone.ink} />
      </Pressable>}
      {drawn && <Layer show={mode === 'large'} quiet={quiet} front>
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
      </Layer>}
      <View style={[s.title, s.front, { width: titleWidth }]} pointerEvents="box-none" onLayout={({ nativeEvent: { layout } }) => {
        if (Math.abs(layout.height - head) > 0.5) setHead(layout.height);
      }}>
        <Copy testID="workout-movement" accessibilityRole="header" face="move">{move.name}</Copy>
        <View onLayout={({ nativeEvent: { layout } }) => { if (Math.abs(layout.height - lead) > 0.5) setLead(layout.height); }}
          style={mode === 'cues' && { opacity: 0 }} pointerEvents={mode === 'cues' ? 'none' : 'auto'}
          accessibilityElementsHidden={mode === 'cues'} importantForAccessibility={mode === 'cues' ? 'no-hide-descendants' : 'auto'}
          {...(Platform.OS === 'web' ? { 'aria-hidden': mode === 'cues' } : {})}>
          {cue ? <Pressable testID="workout-cue" accessibilityRole="button" focusable={mode === 'large'} accessibilityLabel={cueLabel + '. ' + cue}
            accessibilityHint="Show the cues now." onPress={showCues} style={({ pressed }) => [s.leadSmall, pressed && page.press]}>
            <Copy face="detail" accent>{cueLabel}</Copy>
            <Copy face="label">{cue}</Copy>
          </Pressable> : null}
        </View>
      </View>
    </>}
  </View>;
}

