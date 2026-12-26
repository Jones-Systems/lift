import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { PaperFigure } from '../../features/shared/illustration';
import { countLabel } from '../intake/model';
import { Button, laneOf, p, Txt, useLarge } from './kit';
import { buildMove } from './model';
import { Counter, Lane, Stride } from './motion';
import { CalmScene } from './recapCalm';
import { u } from './setup.tokens';
import { Fold, Room } from './setupParts';
import { Numbers } from './workout/Numbers';
import { Stage } from './workout/Stage';

const squat = buildMove('squat', 1, 8, 'lb');
const tone = laneOf(0);

/** One set on the same track and with the same buttons as a real workout. Logged, the lane fills and the athlete strolls along it. */
export function PracticeLap({ reps, confirmed, change, type, undo }: { reps: number; confirmed: boolean; change(reps: number): void; type(): void; undo(): void }) {
  const [width, setWidth] = useState<number>(u.practice.wide);
  if (confirmed) return (
    <>
      <Room least={u.practice.least} most={u.practice.most}>{size => <CalmScene {...size} walk />}</Room>
      <View style={s.logged}>
        <View accessibilityLiveRegion="polite" aria-live="polite"><Txt role="title" center>Squat, {countLabel(reps, 'rep')}</Txt></View>
        <Button compact kind="soft" icon="undo-2" label="Undo set" onPress={undo} testID="intake-undo-set" />
      </View>
    </>
  );
  return (
    <>
      <Room least={u.practice.least}>{({ height }) => <View style={[s.stage, { height }]}><Stage move={{ ...squat, targets: [{ reps, kg: 0 }] }} kg={0} done={0} min={u.practice.least} /></View>}</Room>
      <View style={s.dial} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        <Txt role="title" center>Squat</Txt>
        <Numbers value={{ reps, kg: 0 }} weighted={false} unit="lb" lane={tone} short={false} width={width} update={next => { if (next.reps) change(next.reps); }} type={type} />
        <Txt role="detail" color={p.theme.muted} center>No need to squat now. This one isn’t saved.</Txt>
      </View>
    </>
  );
}

const example = 6;

/** Two sets running side by side round the same bend, with a footfall for every rep. */
export function TwoSets({ reps }: { reps: number }) {
  const large = useLarge();
  const [open, setOpen] = useState(false);
  const most = Math.max(reps, example);
  const gap = reps - example;
  const sets = [{ title: 'Example set', short: 'Example', value: example, tone: laneOf(2) }, { title: 'Your practice set', short: 'Yours', value: reps, tone: laneOf(0) }];
  return (
    <>
      <Room least={u.pair.least} most={u.pair.most}>
        {({ width, height }) => {
          // Both lanes leave one start line at the lower left and climb round the same bend.
          const outer = Math.min(width * 0.84, height * 0.94);
          return (
            <>
              <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
                <Circle cx={width * 0.74} cy={height * 0.74} r={outer * 0.34} fill={p.color.sunBed} />
                {sets.map(({ value, tone: lane }, i) => {
                  const r = outer - u.pair.lane / 2 - (1 - i) * (u.pair.lane + 8);
                  const [cx, cy] = [width + p.space.xs, height - 6];
                  const a = (t: number) => ({ x: cx - Math.cos(t * Math.PI / 2) * r, y: cy - Math.sin(t * Math.PI / 2) * r });
                  const [from, to] = [a(0), a(1)];
                  const share = 0.9 * value / most;
                  const steps = value > 24 ? '' : Array.from({ length: value }, (_, k) => { const at = a(share * (k + 0.5) / value); return `M${at.x} ${at.y}h0.01`; }).join('');
                  return (
                    <Svg key={i}>
                      <Lane d={`M${from.x} ${from.y}A${r} ${r} 0 0 1 ${to.x} ${to.y}`} length={Math.PI / 2 * r} width={u.pair.lane} color={lane.fill} bed={lane.bed} share={share} delay={i * 260} duration={1000} cap="butt" />
                      <Path d={steps} stroke={p.color.chalk} strokeWidth={u.pair.foot} strokeLinecap="round" />
                    </Svg>
                  );
                })}
              </Svg>
              <View pointerEvents="none" style={[s.absolute, { left: width * 0.74 - outer * 0.31, top: height - outer * 0.6 }]}><PaperFigure decorative movement="squat" size={outer * 0.62} state="demo" /></View>
            </>
          );
        }}
      </Room>
      <View style={[s.pair, large && s.stack]}>
        {sets.map(({ title, short, value, tone: lane }, i) => (
          <Stride key={title} index={i} from="below" style={!large && s.one}>
            <View accessible accessibilityLabel={`${title}, ${countLabel(value, 'rep')}`} style={[s.score, { backgroundColor: lane.bed }]}>
              <Counter value={`${value}`} size={u.pair.numeral} label=" " />
              <View style={s.shrink}><Txt role="strong">{value === 1 ? 'rep' : 'reps'}</Txt><Txt role="small" color={lane.deep}>{short}</Txt></View>
            </View>
          </Stride>
        ))}
      </View>
      <Txt center>{gap === 0 ? 'Both sets have the same number of reps.' : `Your practice set has ${Math.abs(gap)} ${gap > 0 ? 'more' : 'fewer'} ${Math.abs(gap) === 1 ? 'rep' : 'reps'}.`}</Txt>
      <Fold label="What goes in Progress?" open={open} toggle={() => setOpen(!open)} />
      {open && <Stride from="below"><Txt role="detail" center>Once you save a workout, Progress compares sets of the same exercise at the same weight.</Txt></Stride>}
    </>
  );
}

const s = StyleSheet.create({
  absolute: { position: 'absolute' },
  stage: { marginHorizontal: p.space.l },
  logged: { alignItems: 'center', gap: p.space.m },
  dial: { gap: p.space.s },
  pair: { flexDirection: 'row', gap: p.space.s },
  stack: { flexDirection: 'column' },
  one: { flexGrow: 1, flexBasis: 0 },
  score: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p.space.s, borderRadius: p.radius.pill, paddingHorizontal: p.space.m, paddingVertical: p.space.s },
  shrink: { flexShrink: 1 },
});
