import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { liftedKg } from '../../demoStore';
import { Button, laneOf, p, Txt, useLarge } from '../kit';
import { minutesOf, plural, setWords, weightWord, wholeWeight, type PaceMove } from '../model';
import { Counter, Lane, Stride, Tap } from '../motion';
import { MoveMark } from './Track';
import { slotsOf, type Live } from './useSession';
import { w } from './workout.tokens';

const t = w.review;

/** One exercise as its own lane, with a staggered start like runners on a bend. Each logged set can be opened. */
function MoveLane({ live, move, index, first }: { live: Live; move: PaceMove; index: number; first: number }) {
  const lane = laneOf(index);
  const { entries, unit } = live;
  const done = entries.slice(first, first + move.targets.length);
  return (
    <Stride index={index} from="right" far={44}>
      <View style={[s.lane, { marginLeft: Math.min(index, 3) * t.stagger, backgroundColor: lane.bed }]}>
        <View style={s.mark}><MoveMark move={move} index={index} size={t.figure} plain /></View>
        <View style={s.laneWords}>
          <Txt role="strong">{move.name}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets}>
            {move.targets.map((_, i) => {
              const entry = done[i];
              return entry ? (
                <Tap key={i} label={`Set ${i + 1}, ${setWords(entry, unit)}`} hint="Opens this set so you can change it" onPress={() => live.open(first + i)} hitSlop={2} style={[s.set, { backgroundColor: lane.fill }]}>
                  <Txt role="strong">{`${entry.reps}${entry.kg ? ` · ${weightWord(entry.kg, unit)}` : ''}`}</Txt>
                </Tap>
              ) : <View key={i} accessible accessibilityLabel={`Set ${i + 1}, left for another day`} style={s.open}><View style={[s.dot, { borderColor: lane.fill }]} /></View>;
            })}
            {done.length > 0 && done.every(entry => !entry.kg) && <Txt role="small" color={lane.deep}>bodyweight</Txt>}
          </ScrollView>
        </View>
      </View>
    </Stride>
  );
}

/** The last bend, with one ribbon of track for each exercise and the athlete at the line. */
function LastBend({ live, width, height }: { live: Live; width: number; height: number }) {
  const { plan, entries, flourish } = live;
  const wide = Math.min(14, 46 / plan.moves.length);
  const cx = width - height * 0.62;
  let first = 0;
  return (
    <View style={[s.art, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Circle cx={cx} cy={height * 0.98} r={height * 0.98 - plan.moves.length * (wide + 3)} fill={p.color.skyBed} />
        {plan.moves.map((move, i) => {
          const share = Math.max(0, Math.min(1, (entries.length - first) / move.targets.length));
          first += move.targets.length;
          const r = height * 0.98 - wide / 2 - i * (wide + 3);
          const lane = laneOf(i);
          return <Lane key={move.id} d={`M${cx - r} ${height + 4}V${height * 0.98}A${r} ${r} 0 0 1 ${cx + r} ${height * 0.98}V${height + 4}`} length={Math.PI * r + 10} width={wide} cap="butt" color={lane.fill} bed={lane.bed} share={share} delay={140 + i * 130} duration={1000} />;
        })}
        <Path d={`M${cx - height * 0.98} ${height - 1.5}h${plan.moves.length * (wide + 3)}`} stroke={p.theme.card} strokeWidth={4} />
      </Svg>
      <View style={{ marginRight: height * 0.62 - height * 0.41 }}><PaperFigure decorative movement="stand" size={height * 0.82} state={flourish ? 'celebrate' : 'still'} /></View>
    </View>
  );
}

/** A look back before saving. Every set can still be changed, and stopping early is always a good ending. */
export function Review({ live, view, short }: { live: Live; view: { width: number }; short: boolean }) {
  const large = useLarge();
  const { entries, plan, unit, next, saveFailed } = live;
  const count = entries.length;
  const kg = liftedKg({ entries });
  const slots = slotsOf(plan);
  const title = !count ? 'Nothing logged yet' : next ? 'A good place to stop' : 'That’s every set';
  const words = !count ? 'That’s completely fine. Your workout will wait for you.'
    : next ? `${count === 1 ? 'One set' : `${count} sets`} done, and every one counts.` : 'Lovely work. Here is what you did.';
  return (
    <View style={s.page}>
      <ScrollView testID="workout-review" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        <View>
          {!large && <View style={s.corner}><LastBend live={live} width={view.width * 0.62} height={short ? t.art * 0.8 : t.art} /></View>}
          <View style={[s.top, { minHeight: large ? undefined : short ? t.art * 0.8 : t.art }]}>
            <View style={large ? undefined : { width: view.width * 0.44 }}>
              <Txt role={short ? 'title' : 'display'}>{title}</Txt>
            </View>
          </View>
        </View>
        <View style={s.inset}><Txt color={p.theme.muted} live>{words}</Txt></View>
        {count > 0 && (
          <View style={s.numbers}>
            <View><Counter value={`${minutesOf(live.elapsed())}`} size={t.number} fresh /><Txt role="detail" color={p.theme.muted}>{minutesOf(live.elapsed()) === 1 ? 'minute' : 'minutes'}</Txt></View>
            <View><Counter value={`${entries.reduce((sum, entry) => sum + entry.reps, 0)}`} size={t.number} fresh /><Txt role="detail" color={p.theme.muted}>reps</Txt></View>
            {kg > 0 && <View><Counter value={wholeWeight(kg, unit).toLocaleString('en-US')} size={t.number} fresh /><Txt role="detail" color={p.theme.muted}>{`${unit} lifted`}</Txt></View>}
          </View>
        )}
        {count > 0 && <View style={s.lanes}>
          {plan.moves.map((move, index) => <MoveLane key={move.id} live={live} move={move} index={index} first={slots.findIndex(slot => slot.move.id === move.id)} />)}
        </View>}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        {saveFailed && (
          <View style={s.failed} accessibilityLiveRegion="assertive" testID="workout-save-failed">
            <View style={s.keep}><Icon name="heart" size={22} color={p.theme.accent} /></View>
            <Txt role="detail" style={s.shrink}>{`That didn’t save just yet. ${plural(count, 'set')} still safe here, so let’s try again.`}</Txt>
          </View>
        )}
        {count > 0
          ? <Button label={saveFailed ? 'Try again' : 'Save my workout'} icon={saveFailed ? 'rotate-cw' : undefined} onPress={live.finish} disabled={!live.canSave} testID="workout-save" />
          : <Button label="Keep going" onPress={live.resume} testID="review-resume" />}
        {count === 0 ? <Button kind="plain" label="Leave it for later" onPress={live.leave} testID="review-leave" />
          : next ? <Button kind="plain" label="Keep going" onPress={live.resume} testID="review-resume" />
            : live.canAdd ? <Button kind="plain" label="Keep going with one more set" onPress={live.oneMore} testID="review-more" /> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  body: { flexGrow: 1, gap: p.space.ml, paddingBottom: p.space.s },
  bodyShort: { gap: p.space.s },
  inset: { paddingHorizontal: p.space.l },
  corner: { position: 'absolute', right: 0, top: 0 },
  top: { paddingHorizontal: p.space.l, justifyContent: 'center' },
  art: { alignItems: 'flex-end', justifyContent: 'flex-end' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.xxl, rowGap: p.space.s, paddingHorizontal: p.space.l },
  lanes: { gap: p.space.s },
  lane: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, borderTopLeftRadius: p.radius.pill, borderBottomLeftRadius: p.radius.pill, paddingVertical: p.space.s, paddingLeft: p.space.s },
  mark: { borderRadius: p.radius.pill, backgroundColor: p.theme.card },
  laneWords: { flex: 1, gap: p.space.xs },
  sets: { alignItems: 'center', gap: p.space.s, paddingRight: p.space.l },
  set: { minHeight: t.set, minWidth: t.set, borderRadius: p.radius.pill, paddingHorizontal: p.space.m, paddingVertical: p.space.xs, alignItems: 'center', justifyContent: 'center' },
  open: { minHeight: t.set, justifyContent: 'center', paddingHorizontal: p.space.xs },
  dot: { width: t.dot, height: t.dot, borderRadius: t.dot, borderWidth: p.size.ring, backgroundColor: p.theme.card },
  failed: { flexDirection: 'row', alignItems: 'center', gap: p.space.sm, paddingBottom: p.space.s },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.s },
  dockShort: { paddingTop: p.space.xs, paddingBottom: p.space.xs },
});
