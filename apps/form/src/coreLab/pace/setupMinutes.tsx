import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { countLabel } from '../intake/model';
import { p, Txt, useLarge } from './kit';
import { Counter, Lane } from './motion';
import { u } from './setup.tokens';
import { Group, HopOn, Pick, Room, sizeWords, type Setup } from './setupParts';
import { weekTotal } from './setupWeek';

const lengths = [10, 20, 35] as const;

/** Three lengths on the face of an hour. The lap fills round to the one that is chosen. */
export function MinuteLap({ profile, plan, update }: Setup) {
  const large = useLarge();
  const { minutes, days } = profile;
  return (
    <>
      <Group label="Time per workout" style={s.fill}>
        <Room least={u.dial.least}>
          {({ width, height }) => {
            const size = Math.min(u.dial.most, height, width - p.space.l * 2);
            const r = (size - u.dial.stop) / 2;
            const cx = width / 2; const cy = height / 2;
            const spot = (at: number) => ({ x: cx + Math.sin(at / 60 * Math.PI * 2) * r, y: cy - Math.cos(at / 60 * Math.PI * 2) * r });
            const lap = `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx} ${cy + r}A${r} ${r} 0 1 1 ${cx} ${cy - r}`;
            const marks = Array.from({ length: 12 }, (_, i) => {
              const a = i / 12 * Math.PI * 2;
              const [from, to] = [r - u.dial.lane * 0.86, r - u.dial.lane * (i % 3 ? 1.06 : 1.26)];
              return `M${cx + Math.sin(a) * from} ${cy - Math.cos(a) * from}L${cx + Math.sin(a) * to} ${cy - Math.cos(a) * to}`;
            }).join('');
            return (
              <>
                <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Circle cx={cx} cy={cy} r={r - u.dial.lane * 1.5} fill={p.color.sunBed} />
                  <Path d={marks} stroke={p.theme.line} strokeWidth={4} strokeLinecap="round" />
                  <Lane d={lap} length={Math.PI * 2 * r} width={u.dial.lane} color={p.color.sun} bed={p.theme.line} share={minutes / 60} duration={u.time.lane} />
                  <Path d={`M${cx} ${cy - r - u.dial.lane / 2}v${u.dial.lane}`} stroke={p.color.chalk} strokeWidth={4} />
                </Svg>
                <View style={[s.centre, { height }]} pointerEvents="none">
                  <Counter value={`${minutes}`} label={`${minutes} minutes`} size={u.dial.numeral} align="center" maxScale={1.1} />
                  <Txt role="lead" center style={s.word}>minutes</Txt>
                </View>
                {lengths.map((length, i) => {
                  const on = minutes === length;
                  const { x, y } = spot(length);
                  return (
                    <Pick key={length} label={`${length} min`} checked={on} choose={() => update({ minutes: length })} testID={`intake-minutes-${length}`} give={0.9}
                      style={[s.stop, { left: x - u.dial.stop / 2, top: y - u.dial.stop / 2, zIndex: 3 - i }]}>
                      <HopOn on={on}>
                        <View style={[s.ball, { backgroundColor: on ? p.color.sun : p.theme.paper, borderColor: on ? p.theme.ink : p.color.sun }]}>
                          <Txt role="lead" center style={s.close}>{length}</Txt>
                          {!large && <Txt role="small" center style={s.close}>min</Txt>}
                        </View>
                      </HopOn>
                    </Pick>
                  );
                })}
              </>
            );
          }}
        </Room>
      </Group>
      <View accessibilityLiveRegion="polite" aria-live="polite">
        {!!plan.total && <Txt role="strong" center>{sizeWords(plan)}</Txt>}
        <Txt role="detail" color={p.theme.muted} center>{countLabel(days.length, 'workout')} a week, {weekTotal(profile)}</Txt>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flexGrow: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  stop: { position: 'absolute' },
  ball: { width: u.dial.stop, height: u.dial.stop, borderRadius: u.dial.stop, borderWidth: u.progress.rim, alignItems: 'center', justifyContent: 'center' },
  word: { marginTop: p.space.xxs },
  close: { marginVertical: -p.space.xxs },
});
