// The studio's chart: long strips of painted paper pulled up through a slot in the table, each with its number on top.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { rng, smooth } from '../t3t4-core/draw';
import { grouped, type Entry } from '../t3t4-core/model';
import { OpenFlower, Sprig } from './HistoryArt';
import { cutPath, Press, Txt } from './kit';
import { c, motion, size, sp } from './tokens';

export type Strip = {
  key: string; label: string; spoken: string; value: number; shown: string;
  /** The part of `value` cut from a second colour and tucked behind, so it shows at the top. */ extra?: number;
  /** Drawn as a dotted cutting line: planned, not done yet. */ planned?: number;
  /** An exercise snack that lifted no weight still shows, as a cutting in a glass on the table. */ snack?: Pick<Entry, 'exerciseIds'>;
  current: boolean; future: boolean;
};
/** A strip is soft until it is chosen, then painted at full strength. */
export type Paint = { strong: string; soft: string };
type ChartProps = { strips: readonly Strip[]; color: Paint; extraColor: Paint; selected: number; onSelect: (index: number) => void; summary: string };

export function ProgressChart({ strips, color, extraColor, selected, onSelect, summary }: ChartProps) {
  const { width: screen, compact } = useRoom();
  const inner = screen - EDGE * 2;
  const col = inner / strips.length;
  const tall = compact ? 196 : 250;
  const room = tall - NUMBER;
  const most = Math.max(1, ...strips.map((one) => Math.max(one.value, one.planned ?? 0)));
  const done = strips.filter((one) => one.value > 0).length;
  const wide = col >= size.touch;
  // Narrow months are too slim to press one by one, so the whole chart follows a finger instead.
  const drag = useMemo(() => {
    const at = (x: number) => onSelect(Math.max(0, Math.min(strips.length - 1, Math.floor((x - EDGE) / col))));
    // Up and down stays with the page: the chart only takes a finger that moves sideways.
    return Gesture.Race(Gesture.Pan().activeOffsetX([-6, 6]).failOffsetY([-10, 10]).onUpdate((event) => { runOnJS(at)(event.x); }), Gesture.Tap().maxDuration(600).onEnd((event) => { runOnJS(at)(event.x); }));
  }, [col, onSelect, strips.length]);
  const step = (by: number) => onSelect(Math.max(0, Math.min(strips.length - 1, selected + by)));
  const cloth = useMemo(() => smooth([[-20, 8], [screen * 0.2, 3], [screen * 0.52, 7], [screen * 0.8, 2], [screen + 20, 6], [screen + 20, TABLE + 20], [-20, TABLE + 20]], true, 0.5), [screen]);
  const columns = strips.map((one, i) => {
    const body = (
      <>
        <View style={[s.slot, { height: tall + HEADROOM, marginTop: -HEADROOM }]}>
          {one.planned ? <><Txt role="tab" color={c.soft}>{grouped(one.planned)}</Txt><CutLine width={stripWidth(col, i)} height={(one.planned / most) * room} seed={i} /></> : null}
          {one.snack && !one.value ? <View style={s.glass}><Sprig entry={one.snack} size={GLASS} /></View> : null}
          {one.value > 0 ? <PaperStrip index={i} wait={i * (wide ? 45 : 20)} width={stripWidth(col, i)} tall={tall} height={Math.max(6, (one.value / most) * room)} base={one.extra ? Math.max(0, ((one.value - one.extra) / most) * room) : null}
            color={color} extraColor={extraColor} on={i === selected} label={one.shown} show={wide || i === selected || one.current || one.value === most} best={one.value === most && done > 2} /> : null}
        </View>
        <View style={s.under}>
          {i === selected ? <Svg width={Math.min(col, 64)} height={30} viewBox="0 0 64 30" preserveAspectRatio="none" style={s.dab}><Path d="M4 15 C6 4 20 3 34 4 C50 4 61 7 60 16 C59 26 46 27 30 27 C14 27 3 25 4 15 Z" fill={c.butter} /></Svg> : null}
          <Txt role="tab" color={one.future ? c.soft : c.ink} center numberOfLines={1} style={wide ? undefined : { width: col * 2, maxWidth: col * 2, marginHorizontal: -col / 2 }}>{wide || i % 2 === 0 ? one.label : ' '}</Txt>
        </View>
      </>
    );
    return wide
      ? <Press key={one.key} label={one.spoken} selected={i === selected} onPress={() => onSelect(i)} tip={0} style={{ width: col }}>{body}</Press>
      : <View key={one.key} style={{ width: col }}>{body}</View>;
  });
  return (
    <View style={s.chart}>
      <View pointerEvents="none" style={[s.table, { top: tall - 6 }]}><Svg width={screen} height={TABLE}><Path d={cloth} fill={c.cream} /><Path d={cloth} fill="none" stroke={c.scrap} strokeWidth={2} /></Svg></View>
      {wide ? <View role="group" accessibilityLabel={summary} style={s.columns}>{columns}</View> : (
        <GestureDetector gesture={drag} touchAction="pan-y">
          <View accessible accessibilityRole="adjustable" accessibilityLabel={summary} accessibilityValue={{ text: strips[selected]?.spoken }} aria-valuetext={strips[selected]?.spoken} tabIndex={0}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
            {...{ onKeyDown: (event: { key: string }) => { if (event.key === 'ArrowRight') step(1); else if (event.key === 'ArrowLeft') step(-1); } }} style={s.columns}>{columns}</View>
        </GestureDetector>
      )}
    </View>
  );
}
const EDGE = 8;
const NUMBER = 46;
const BEST = 24;
/** Space for a strip to bounce past its mark. */
const HEADROOM = 20;
const GLASS = 52;
const TABLE = 54;
/** Hand cut: no two strips are quite as wide. */
const stripWidth = (col: number, i: number) => Math.min(66, col * (col < 40 ? 0.74 : 0.7)) * (0.9 + rng(i * 7 + 3)() * 0.2);

/** A strip's uneven top; the rest runs down past the table so it can be pulled up or let down without redrawing. */
function stripPath(w: number, tall: number, seed: number) {
  const next = rng(seed * 13 + 5);
  const deep = Math.min(11, w * 0.24);
  const lean = (next() - 0.5) * 3;
  const slant = (next() - 0.5) * deep;
  const y = (k: number, off: number) => (deep * 0.6 + slant * (k - 0.5) + off).toFixed(1);
  const at = (k: number, off: number) => `${(w * k).toFixed(1)} ${y(k, off)}`;
  // Three ways to cut a top: a wave, a slanted snip with soft corners, or pinking shears.
  const top = seed % 3 === 0 ? `M0 ${deep + 4} Q0 ${y(0, 0)} ${at(0.16, 0)} C${at(0.32, 0)} ${at(0.38, -deep * 0.6)} ${at(0.54, -deep * 0.35)} S${at(0.78, deep * 0.35)} ${at(0.88, 0)} Q${w} ${y(1, 0)} ${w} ${deep + 4}`
    : seed % 3 === 1 ? `M0 ${deep + 5} Q1 ${y(0, 0)} ${at(0.2, -slant * 0.4)} L${at(0.8, slant * 0.4)} Q${w} ${y(1, slant * 0.4)} ${w} ${deep + 5}`
      : `M0 ${deep + 2} ${Array.from({ length: 5 }, (_, i) => `L${at(i * 0.2 + 0.1, -deep * 0.35)} L${at(i * 0.2 + 0.2, deep * 0.35)}`).join(' ')} L${w} ${deep + 2}`;
  return `${top} C${w + lean} ${tall * 0.3} ${w - 2} ${tall * 0.6} ${w - 1} ${tall} L0 ${tall} C${2 + lean} ${tall * 0.6} ${-lean * 0.5} ${tall * 0.3} 0 ${deep + 4} Z`;
}
/** Where the brush ran drier: a lighter wash down one side. */
function brushPath(w: number, tall: number, seed: number) {
  const next = rng(seed * 29 + 11);
  const at = () => w * (0.3 + next() * 0.3);
  return `M${w * 0.08} 18 L${at()} 16 C${at()} ${tall * 0.12} ${at()} ${tall * 0.2} ${at()} ${tall * 0.32} S${at()} ${tall * 0.55} ${at()} ${tall * 0.7} L${at()} ${tall} L${w * 0.05} ${tall} Z`;
}
type PaperStripProps = { index: number; wait: number; width: number; tall: number; height: number; base: number | null; color: Paint; extraColor: Paint; on: boolean; label: string; show: boolean; best: boolean };
function PaperStrip({ index, wait, width, tall, height, base, color, extraColor, on, label, show, best }: PaperStripProps) {
  const { reduceMotion } = useDemo();
  const up = useSharedValue(reduceMotion ? height : 0);
  const low = useSharedValue(reduceMotion ? base ?? 0 : 0);
  const pick = useSharedValue(on ? 1 : 0);
  useEffect(() => { up.value = reduceMotion ? height : withDelay(wait, withSpring(height, motion.lay)); }, [height, wait, reduceMotion, up]);
  useEffect(() => { low.value = reduceMotion ? base ?? 0 : withDelay(wait + 70, withSpring(base ?? 0, motion.lay)); }, [base, wait, reduceMotion, low]);
  useEffect(() => { pick.value = reduceMotion ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: 160 }); }, [on, pick, reduceMotion]);
  const shade = (paint: Paint) => (on ? paint.strong : paint.soft);
  const side = index % 2 ? 1 : -1;
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: tall - up.value }] }), [tall]);
  const front = useAnimatedStyle(() => ({ transform: [{ translateY: tall - low.value }] }), [tall]);
  const glow = useAnimatedStyle(() => ({ transform: [{ translateX: side * 2 }, { scaleX: 1 + pick.value * 0.2 }] }), [side]);
  const d = useMemo(() => stripPath(width, tall, index + 1), [width, tall, index]);
  const d2 = useMemo(() => stripPath(width, tall, index * 3 + 1), [width, tall, index]);
  const d3 = useMemo(() => stripPath(width, tall, index * 3 + 3), [width, tall, index]);
  return (
    <>
      <Reanimated.View style={[s.strip, { width, height: tall }, back]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, glow]}><Svg width={width} height={tall} style={s.over}><Path d={d2} fill={on ? c.butter : c.scrap} /></Svg></Reanimated.View>
        <View>
          <Svg width={width} height={tall} style={s.over}>
            <Path d={d} fill={c.shadeSoft} transform="translate(2.5 2)" />
            <Path d={d} fill={shade(base === null ? color : extraColor)} />
            <Path d={brushPath(width, tall, index)} fill={c.paper} opacity={0.13} />
          </Svg>
        </View>
        {show ? <View style={s.number}>{best ? <OpenFlower size={BEST} index={2} /> : null}<Txt role="tab" numberOfLines={1}>{label}</Txt></View> : null}
      </Reanimated.View>
      {base === null ? null : (
        <Reanimated.View style={[s.strip, { width: width * 1.06, height: tall }, front]}>
          <Svg width={width * 1.06} height={tall} style={s.over}><Path d={d3} fill={c.shade} transform="translate(0 -2)" /><Path d={d3} fill={shade(color)} transform="scale(1.06 1)" /><Path d={brushPath(width, tall, index + 3)} fill={c.paper} opacity={0.13} /></Svg>
        </Reanimated.View>
      )}
    </>
  );
}
/** A dotted cutting line for a strip that has not been made yet. */
function CutLine({ width, height, seed }: { width: number; height: number; seed: number }) {
  const d = useMemo(() => cutPath(width - 4, height + 30, seed + 5, 9, 1.5), [width, height, seed]);
  return <Svg width={width} height={height + 2} style={s.cut}><Path d={d} transform="translate(2 2)" fill={c.paper} stroke={c.edge} strokeWidth={2} strokeDasharray="5 6" strokeLinecap="round" /></Svg>;
}

const s = StyleSheet.create({
  chart: { marginHorizontal: -size.gutter },
  table: { position: 'absolute', left: 0, right: 0 },
  columns: { flexDirection: 'row', paddingHorizontal: EDGE },
  slot: { marginHorizontal: -sp[8], alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  strip: { position: 'absolute', top: HEADROOM },
  over: { overflow: 'visible' },
  number: { position: 'absolute', left: -sp[24], right: -sp[24], top: -sp[48], height: sp[48], alignItems: 'center', justifyContent: 'flex-end' },
  cut: { overflow: 'hidden' },
  glass: { marginBottom: -sp[2] },
  under: { height: size.touch, alignItems: 'center', justifyContent: 'center' },
  dab: { position: 'absolute' },
});
