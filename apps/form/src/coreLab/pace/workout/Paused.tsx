import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { usePace } from '../app';
import { Button, laneOf, p, Sheet, Txt } from '../kit';
import { library, plural, swapsFor, type PacePlan } from '../model';
import { Stride, Tap } from '../motion';
import type { Live } from './useSession';
import { KeyPose, lying } from './Track';
import { w } from './workout.tokens';

const t = w.pause;
export type Help = 'unwell' | 'swap';

/** The infield with a water bottle, and the athlete having a lie-down. */
function Breather({ width, height }: { width: number; height: number }) {
  const cx = width / 2;
  const size = Math.min(width * 0.58, height * 1.5);
  const ground = height - size * 0.13 - 6;
  return (
    <View style={[s.art, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Circle cx={cx + size * 0.3} cy={ground - height * 0.32} r={height * 0.36} fill={p.color.sunBed} />
        <Circle cx={cx + size * 0.3} cy={ground - height * 0.32} r={height * 0.22} fill={p.color.sun} />
        <Path d={`M${cx - size * 0.72} ${ground - height * 0.5}h${height * 0.3}m${-height * 0.46} 15h${height * 0.3}M${cx - size * 0.08} ${ground - height * 0.66}h${height * 0.2}`} stroke={p.color.skyBed} strokeWidth={9} strokeLinecap="round" />
        <Ellipse cx={cx} cy={ground} rx={size * 0.95} ry={size * 0.17} fill={p.color.mint} />
        <Ellipse cx={cx} cy={ground} rx={size * 0.95 - 13} ry={size * 0.17 - 5} fill={p.theme.paper} />
        <Ellipse cx={cx} cy={ground} rx={size * 0.95 - 18} ry={size * 0.17 - 7} fill={p.color.mintBed} />
        <G transform={`translate(${cx + size * 0.6} ${ground - size * 0.15}) scale(${size / 230})`}>
          <Rect x={-8} y={0} width={17} height={36} rx={6} fill={p.color.sky} />
          <Rect x={-8} y={14} width={17} height={9} fill={p.theme.card} />
          <Rect x={-5} y={-8} width={11} height={9} rx={3} fill={p.theme.ink} />
        </G>
      </Svg>
      <View style={{ marginBottom: height - ground - size * 0.055, marginRight: size * 0.12 }}><PaperFigure decorative movement="bridge" size={size} /></View>
    </View>
  );
}

/** One way to get help, as a lane that runs in from the side of the phone. */
function Lane({ icon, title, detail, fill, bed, side, index, short, onPress, testID }: {
  icon: IconName; title: string; detail: string; fill: string; bed: string; side: 'left' | 'right'; index: number; short: boolean; onPress(): void; testID: string;
}) {
  const left = side === 'left';
  return (
    <Stride index={index} from={side} far={34}>
      <Tap label={title} hint={detail} onPress={onPress} testID={testID} give={0.98} style={[s.choice, left ? s.fromLeft : s.fromRight, short && s.choiceShort, short && (left ? s.nearLeft : s.nearRight), { backgroundColor: bed }]}>
        <View style={[s.disc, short && s.discShort, { backgroundColor: fill }]}><Icon name={icon} size={24} color={p.theme.ink} /></View>
        <View style={s.words}><Txt role="lead">{title}</Txt><Txt role="detail" color={p.theme.muted}>{detail}</Txt></View>
      </Tap>
    </Stride>
  );
}

export function Unwell({ live, close }: { live: Live; close(): void }) {
  const app = usePace();
  const count = live.entries.length;
  return (
    <Sheet title="Let’s stop here for now" onClose={close} testID="unwell"
      footer={<>
        {count > 0 ? <Button label="Save what I did and finish" onPress={live.finish} testID="unwell-save" /> : <Button label="Leave it for today" onPress={live.leave} testID="unwell-leave" />}
        <Button kind="soft" label="Rest a little longer" onPress={close} testID="unwell-rest" />
      </>}>
      <Txt>Sit or lie down, breathe slowly and take small sips of water. There is no hurry at all.</Txt>
      <Txt>If it feels serious, or it isn’t easing, please talk to a doctor or someone you trust right away.</Txt>
      <Button kind="plain" icon="message-circle" label="Tell the coach how I feel" onPress={() => app.active && live.coach()} style={s.start} />
      {count > 0 && <Txt role="detail" color={p.theme.muted}>{`${count === 1 ? 'The set' : `All ${count} sets`} you did will be kept.`}</Txt>}
    </Sheet>
  );
}

export function NotWorking({ live, close }: { live: Live; close(): void }) {
  const { profile } = usePace();
  const { next, unit, plan } = live;
  if (!next) return null;
  const { move, index } = next;
  const lane = laneOf(index);
  const swaps = swapsFor(plan as PacePlan, move.id, profile).slice(0, 6);
  const left = move.targets.length - next.done.length;
  const easier = move.weighted ? (live.draft?.kg ?? 0) > 0 : (live.draft?.reps ?? 1) > 1;
  const act = (go: () => unknown) => () => { close(); go(); };
  return (
    <Sheet title="Let’s change it" detail={next.done.length ? 'The sets you did stay as they are.' : `Instead of ${move.name.toLowerCase()}`} onClose={close} testID="not-working">
      {swaps.length > 0 && (
        <>
          <Txt role="strong">Try another exercise</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.swaps} contentContainerStyle={s.swapRow}>
            {swaps.map((drill, i) => (
              <Tap key={drill.id} label={`Swap to ${drill.name}`} onPress={act(() => live.swap(drill.id, drill.name))} testID={`swap-${drill.id}`} style={s.swap}>
                <View style={[s.swapMark, { backgroundColor: laneOf(index + i + 1).bed }]}>
                  <View style={lying(drill) && { marginBottom: w.swap.mark * 0.2 }}><KeyPose movement={drill.movement} size={w.swap.mark * 0.9} /></View>
                </View>
                <Txt role="detail" center>{library[drill.id].name}</Txt>
              </Tap>
            ))}
          </ScrollView>
          <Txt role="strong">Or make it easier</Txt>
        </>
      )}
      <View style={s.easier}>
        {easier && <Button compact kind="soft" style={{ backgroundColor: lane.bed }} icon={move.weighted ? 'weight' : 'minus'} onPress={act(live.lighter)} testID="make-lighter"
          label={move.weighted ? `Go ${unit === 'lb' ? '5 lb' : '2 kg'} lighter` : 'Two reps fewer'} />}
        {left > 1 && <Button compact kind="soft" style={{ backgroundColor: lane.bed }} icon="minus" label="One set less" onPress={act(live.fewer)} testID="fewer-sets" />}
        {live.canSkip && <Button compact kind="soft" style={{ backgroundColor: lane.bed }} icon="skip-forward" label={`Skip ${move.name.toLowerCase()}`} onPress={act(live.skip)} testID="skip-move" />}
      </View>
    </Sheet>
  );
}

/** A pause is a kind place to be: everything is kept, and three ways to get help come in like lanes. */
export function Paused({ live, view, short, open }: { live: Live; view: { width: number }; short: boolean; open(help: Help): void }) {
  const count = live.entries.length;
  const lane = [laneOf(4), laneOf(3), laneOf(2)];
  return (
    <View style={s.page}>
      <ScrollView testID="workout-paused" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        <Breather width={view.width} height={short ? t.artShort : t.art} />
        <View style={s.head}>
          <Txt role={short ? 'title' : 'display'}>Take your time</Txt>
          <Txt color={p.theme.muted}>{count ? `${plural(count, 'set')} done, and ${count === 1 ? 'it’s' : 'they’re'} safe here.` : 'Your workout will wait for you.'}</Txt>
        </View>
        <View style={[s.choices, short && s.choicesShort]}>
          <Lane short={short} index={0} side="left" icon="heart" title="I’m not feeling well" detail="Let’s take care of you first" fill={lane[0].fill} bed={lane[0].bed} onPress={() => open('unwell')} testID="pause-unwell" />
          {!!live.next && <Lane short={short} index={1} side="right" icon="repeat" title="This isn’t working for me" detail="Swap it, ease it or skip it" fill={lane[1].fill} bed={lane[1].bed} onPress={() => open('swap')} testID="pause-swap" />}
          <Lane short={short} index={2} side="left" icon="message-circle" title="Ask the coach" detail="Talk it over, then come back" fill={lane[2].fill} bed={lane[2].bed} onPress={live.coach} testID="pause-coach" />
        </View>
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        <Button label="Keep going" onPress={live.resume} testID="pause-resume" />
        <Button kind="plain" label="Leave it for now" hint="Your workout stays open on Today" onPress={live.leave} testID="pause-leave" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  body: { flexGrow: 1, gap: p.space.l, justifyContent: 'space-evenly', paddingBottom: p.space.s },
  bodyShort: { gap: p.space.sm },
  art: { alignItems: 'center', justifyContent: 'flex-end' },
  head: { paddingHorizontal: p.space.l, gap: p.space.xxs },
  choices: { gap: p.space.sm },
  choicesShort: { gap: p.space.s },
  choice: { minHeight: t.choice, flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingVertical: p.space.s },
  fromLeft: { marginRight: t.inset, paddingLeft: p.space.l, paddingRight: p.space.l, borderTopRightRadius: p.radius.pill, borderBottomRightRadius: p.radius.pill },
  fromRight: { marginLeft: t.inset, paddingLeft: p.space.m, paddingRight: p.space.l, borderTopLeftRadius: p.radius.pill, borderBottomLeftRadius: p.radius.pill },
  choiceShort: { minHeight: t.choiceShort, paddingVertical: p.space.xs, gap: p.space.sm },
  nearLeft: { marginRight: t.insetShort },
  nearRight: { marginLeft: t.insetShort },
  discShort: { width: t.iconShort, height: t.iconShort },
  disc: { flexShrink: 0, width: t.icon, height: t.icon, borderRadius: t.icon, alignItems: 'center', justifyContent: 'center' },
  words: { flexShrink: 1 },
  start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  swaps: { flexGrow: 0, marginHorizontal: -p.space.l },
  swapRow: { paddingHorizontal: p.space.l, gap: p.space.m },
  swap: { width: w.swap.wide, alignItems: 'center', gap: p.space.xs },
  swapMark: { width: w.swap.mark, height: w.swap.mark, borderRadius: w.swap.mark, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  easier: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.s },
  dockShort: { paddingTop: p.space.xs, paddingBottom: p.space.xs },
});
