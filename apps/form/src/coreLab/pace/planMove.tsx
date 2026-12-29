import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import type { Profile } from '../contract';
import { laneFor, p, Round, Txt, useLarge, useTextScale } from './kit';
import { moveWords, plural, setWords, weightWord, type PaceMove, type Target } from './model';
import { run, Tap, useStill } from './motion';
import { g } from './plan.tokens';
import { Unroll } from './planUnroll';
import { MoveThumb } from './Still';
import { FigureCredit, TurnFigure } from './TurnFigure';

type Unit = Profile['unit'];

/** The mark beside a line of help. */
export function Steps({ color, size = g.show.cue }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, marginTop: size }} />;
}

/** A small picture of one exercise. */
export const Pose = ({ move, size }: { move: PaceMove; size: number }) => <MoveThumb movement={move.movement} goblet={move.id === 'goblet' && move.kg > 0} empty={move.kg <= 0} size={size} />;

/** The colour an exercise keeps on every screen. */
export const Mark = ({ move }: { move: Pick<PaceMove, 'id' | 'tone'> }) => <View style={[s.mark, { backgroundColor: laneFor(move).fill }]} />;

/** Short facts on one line, "3 sets · 8 to 10 reps", that break between facts. The dot before a fact is cut off where a line starts. */
export function Facts({ facts, role = 'detail', color = p.theme.muted }: { facts: readonly string[]; role?: 'detail' | 'body' | 'small'; color?: string }) {
  const dot = p.space.m * Math.max(1, useTextScale());
  return (
    <View style={s.facts}>
      <View style={[s.factRow, { marginLeft: -dot }]}>
        {facts.map(fact => (
          <View key={fact} style={[s.fact, { paddingLeft: dot }]}>
            <View style={[s.factDot, { width: dot }]}><Txt role={role} color={color}>·</Txt></View>
            <Txt role={role} color={color}>{fact}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

export const MoveFacts = ({ move, unit, color }: { move: PaceMove; unit: Unit; color?: string }) => <Facts role="small" facts={moveWords(move, unit).split(' · ')} color={color} />;

/** Every set in the order it is done, each with its own reps and weight. */
export function SetList({ sets, unit, across }: { sets: readonly Target[]; unit: Unit; across?: boolean }) {
  return (
    <View style={across ? s.across : s.sets}>
      {sets.map((set, i) => (
        <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${setWords(set, unit)}`} style={across ? undefined : s.set}>
          <Txt role="small" color={p.theme.muted}>{`Set ${i + 1}`}</Txt>
          <Txt role="strong">{plural(set.reps, 'rep')}</Txt>
          <Txt role="small" color={p.theme.muted}>{weightWord(set.kg, unit)}</Txt>
        </View>
      ))}
    </View>
  );
}

/** The person doing one exercise, with nothing drawn around them. */
export function Stage({ move, size, moving = true }: { move: PaceMove; tone?: unknown; size: number; moving?: boolean }) {
  return <TurnFigure move={move} size={size} playing={moving} label={`${move.name}, shown by a moving figure`} />;
}

/** How to do one exercise: the moving figure, every set beside it, and what to keep in mind. */
function How({ move, unit }: { move: PaceMove; unit: Unit }) {
  const large = useLarge();
  const still = useStill();
  const [inner, setInner] = useState(0);
  const [playing, setPlaying] = useState(!still);
  const [turns, setTurns] = useState(false);
  const size = Math.round(Math.min(g.show.most, inner * (large ? 1 : g.show.share)));
  const scale = Math.max(1, useTextScale());
  return (
    <View style={s.how} onLayout={event => setInner(event.nativeEvent.layout.width)}>
      <View style={[s.beside, large && s.stack]}>
        {inner > 0 && (
          <View>
            <TurnFigure move={move} size={size} playing={playing} label={`${move.name}, shown by a moving figure`} onTurnable={setTurns} />
            <View style={s.figureFoot}>
              {!still && <Round icon={playing ? 'pause' : 'play'} label={playing ? 'Pause the figure' : 'Play the figure'} size={p.size.touch} fill={p.color.clear} ink={p.theme.muted} onPress={() => setPlaying(!playing)} />}
              {turns && <Txt role="small" color={p.theme.muted} style={s.fill}>Drag to turn</Txt>}
            </View>
          </View>
        )}
        <View style={s.fill}><SetList sets={move.targets} unit={unit} across={large} /></View>
      </View>
      <View style={s.cues}>
        {(move.cues ?? [move.cue]).slice(0, 3).map(cue => (
          <View key={cue} style={s.cue}><Steps color={laneFor(move).fill} size={g.show.cue * scale} /><Txt role="detail" style={s.fill}>{cue}</Txt></View>
        ))}
      </View>
    </View>
  );
}

/** One exercise: its picture, name and short form. Tapping it opens the figure, the cues and every set in the same place. */
export function MoveRow({ move, unit, open, toggle, swap, rowRef, onTall, done, note }: {
  move: PaceMove; unit: Unit; open: boolean; toggle(): void; swap?(): void; done?: boolean;
  /** What just changed here, with the way back beside it. */ note?: ReactNode;
  /** `onTall` gives the full height of the opened row as soon as it is known. */
  rowRef?: RefObject<View | null>; onTall?(height: number): void;
}) {
  const still = useStill();
  const top = useRef<number>(g.row.high);
  const away = useSharedValue(open ? 1 : 0);
  useEffect(() => { away.value = still ? Number(open) : withTiming(Number(open), run(280)); }, [away, open, still]);
  // The small picture makes way when the row opens and the moving figure takes over.
  const picture = useAnimatedStyle(() => ({ opacity: 1 - away.value }));
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: -(g.row.thumb + p.space.s) * away.value }] }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${away.value * 180}deg` }] }));
  return (
    <View ref={rowRef} collapsable={false}>
      <View onLayout={event => { top.current = event.nativeEvent.layout.height; }}>
        <Tap testID={`plan-move-${move.id}`} label={`${move.name}. ${moveWords(move, unit)}${done ? '. Done today' : ''}`} hint={open ? 'Closes the details' : 'Shows how to do it and every set'}
          state={{ expanded: open }} feel="selection" give={0.985} onPress={toggle} style={s.row}>
          <Animated.View style={[s.thumb, picture]} pointerEvents="none">
            <Pose move={move} size={g.row.thumb} />
            {done && <View style={s.tick}><Icon name="check" size={g.row.check} color={p.color.chalk} /></View>}
          </Animated.View>
          <Animated.View style={[s.fill, words]}>
            <View style={s.name}><Txt role="lead">{move.name}</Txt><Mark move={move} /></View>
            <MoveFacts move={move} unit={unit} />
          </Animated.View>
          <Animated.View style={turn}><Icon name="chevron-down" size={p.size.iconS + 2} color={p.theme.muted} /></Animated.View>
        </Tap>
        {note}
      </View>
      <Unroll open={open} onTall={high => onTall?.(top.current + high)}>
        <View style={s.panel}>
          <How move={move} unit={unit} />
          <View style={s.after}>
            {swap && (
              <Tap testID={`plan-swap-${move.id}`} label={`Swap ${move.name} for another exercise`} onPress={swap} style={s.swap}>
                <Icon name="repeat" size={p.size.iconS} color={p.theme.ink} />
                <Txt role="strong">Swap exercise</Txt>
              </Tap>
            )}
            <View style={s.credit}><FigureCredit /></View>
          </View>
        </View>
      </Unroll>
    </View>
  );
}

/** What just changed on this row, and Undo beside it. */
export function Changed({ text, undo, testID, inset = 0 }: { text: string; undo(): void; testID?: string; inset?: number }) {
  return (
    <View style={[s.changed, { paddingLeft: inset }]} testID={testID}>
      <Txt role="small" color={p.theme.ink} live>{text}</Txt>
      <Tap label={`Undo. ${text}`} onPress={undo} style={s.undo} testID="change-undo"><Icon name="undo-2" size={p.size.iconS} color={p.theme.accent} /><Txt role="strong" color={p.theme.accent}>Undo</Txt></Tap>
    </View>
  );
}

/** One calm surface that holds rows that belong together. */
export const Group = ({ children }: { children: ReactNode }) => <View style={s.group}>{children}</View>;

const s = StyleSheet.create({
  group: { backgroundColor: p.theme.card, borderRadius: p.radius.xl, paddingVertical: p.space.s, paddingHorizontal: p.space.sm, gap: g.row.gap },
  row: { minHeight: g.row.high, flexDirection: 'row', alignItems: 'center', gap: p.space.s, paddingVertical: p.space.xs },
  thumb: { width: g.row.thumb, height: g.row.thumb },
  tick: {
    position: 'absolute', right: 0, bottom: 0, width: g.row.tick, height: g.row.tick, borderRadius: g.row.tick / 2,
    backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center',
  },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  mark: { width: g.row.mark, height: g.row.mark, borderRadius: g.row.mark / 2 },
  facts: { overflow: 'hidden' },
  factRow: { flexDirection: 'row', flexWrap: 'wrap' },
  fact: { flexShrink: 1 },
  factDot: { position: 'absolute', left: 0, alignItems: 'center' },
  panel: { paddingBottom: p.space.m, gap: p.space.m },
  how: { gap: p.space.m },
  beside: { flexDirection: 'row', alignItems: 'center', gap: p.space.ml },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  figureFoot: { flexDirection: 'row', alignItems: 'center', minHeight: p.space.xl },
  sets: { gap: p.space.m },
  across: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.l },
  set: {},
  cues: { gap: p.space.s, paddingHorizontal: p.space.xs },
  cue: { flexDirection: 'row', gap: p.space.s },
  fill: { flex: 1 },
  after: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.m, paddingHorizontal: p.space.xs },
  credit: { flexShrink: 1 },
  swap: {
    flexShrink: 1, minHeight: p.size.touch, borderRadius: p.radius.xl, backgroundColor: p.color.chalk, paddingHorizontal: p.space.ml, paddingVertical: p.space.s,
    flexDirection: 'row', alignItems: 'center', gap: p.space.s,
  },
  changed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: p.space.s },
  undo: { minHeight: p.size.touch, flexDirection: 'row', alignItems: 'center', gap: p.space.xs, paddingHorizontal: p.space.xs },
});
