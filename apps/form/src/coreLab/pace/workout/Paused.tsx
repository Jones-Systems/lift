import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { AthleteMat } from '../../athlete/grip';
import { usePace } from '../app';
import { Button, laneFor, p, Sheet, Txt, useLarge } from '../kit';
import { library, plural, swapsFor, type PacePlan } from '../model';
import { Tap } from '../motion';
import type { Live } from './useSession';
import { KeyPose, lying } from './Track';
import { w } from './workout.tokens';

const t = w.pause;
export type Help = 'unwell' | 'swap';

/** The athlete having a lie-down on the infield, with a bottle of water in reach. */
function Breather({ width, height }: { width: number; height: number }) {
  const cx = width / 2;
  const size = Math.min(width * 0.62, height * 1.55);
  const ground = height - size * 0.16;
  const r = Math.min(height * 0.86, ground - p.space.xs);
  return (
    <View style={{ height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <Path d={`M${cx - r} ${ground}A${r} ${r} 0 0 1 ${cx + r} ${ground}Z`} fill={p.color.sunBed} />
        <Ellipse cx={cx} cy={ground} rx={size * 0.86} ry={size * 0.15} fill={p.color.mint} />
        <G transform={`translate(${cx + size * 0.58} ${ground - size * 0.15}) scale(${size / 230})`}>
          <Rect x={-8} y={0} width={17} height={36} rx={6} fill={p.color.sky} />
          <Rect x={-8} y={14} width={17} height={9} fill={p.theme.card} />
          <Rect x={-5} y={-8} width={11} height={9} rx={3} fill={p.theme.ink} />
        </G>
      </Svg>
      <View style={[s.lying, { left: cx - size * 0.56, bottom: height - ground - size * 0.055 }]}>
        <AthleteMat.Provider value={false}><PaperFigure decorative movement="bridge" size={size} /></AthleteMat.Provider>
      </View>
    </View>
  );
}

/** One way to get help, as a plain row. */
function Row({ icon, title, detail, short, onPress, testID }: { icon: IconName; title: string; detail: string; short: boolean; onPress(): void; testID: string }) {
  return (
    <Tap label={title} hint={detail} onPress={onPress} testID={testID} give={0.98} style={[s.row, short && s.rowShort]}>
      <View style={s.keep}><Icon name={icon} size={t.icon} color={p.theme.action} /></View>
      <View style={s.words}><Txt role="strong">{title}</Txt><Txt role="detail" color={p.theme.muted}>{detail}</Txt></View>
      <View style={s.keep}><Icon name="chevron-right" size={p.size.iconS} color={p.theme.muted} /></View>
    </Tap>
  );
}

export function Unwell({ live, close }: { live: Live; close(): void }) {
  const app = usePace();
  const count = live.entries.length;
  return (
    <Sheet title="Let’s stop here" onClose={close} testID="unwell"
      footer={<>
        {count > 0 ? <Button label="Save what I did and finish" onPress={live.finishUnwell} testID="unwell-save" /> : <Button label="Leave it for today" onPress={live.leave} testID="unwell-leave" />}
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
  const { move } = next;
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
            {swaps.map(drill => (
              <Tap key={drill.id} label={`Swap to ${drill.name}`} onPress={act(() => live.swap(drill.id, drill.name))} testID={`swap-${drill.id}`} style={s.swap}>
                <View style={[s.swapMark, { backgroundColor: laneFor(drill).bed }]}>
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
        {easier && <Button compact kind="soft" icon={move.weighted ? 'weight' : 'minus'} onPress={act(live.lighter)} testID="make-lighter"
          label={move.weighted ? `Go ${unit === 'lb' ? '5 lb' : '2 kg'} lighter` : 'Two reps fewer'} />}
        {left > 1 && <Button compact kind="soft" icon="minus" label="One set less" onPress={act(live.fewer)} testID="fewer-sets" />}
        {live.canSkip && <Button compact kind="soft" icon="skip-forward" label={`Skip ${move.name.toLowerCase()}`} onPress={act(live.skip)} testID="skip-move" />}
      </View>
    </Sheet>
  );
}

/** A pause is a kind place to be: everything is kept, and help is one tap away. */
export function Paused({ live, view, short, open }: { live: Live; view: { width: number }; short: boolean; open(help: Help): void }) {
  const large = useLarge();
  const count = live.entries.length;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-paused" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        {!large && <Breather width={view.width} height={short ? t.artShort : t.art} />}
        <View style={s.head}>
          <Txt role={short || large ? 'title' : 'display'}>Take your time</Txt>
          <Txt color={p.theme.muted}>{count ? `${plural(count, 'set')} done, and ${count === 1 ? 'it’s' : 'they’re'} safe here.` : 'Your workout will wait for you.'}</Txt>
        </View>
        <View style={s.rows}>
          <Row short={short} icon="heart" title="I’m not feeling well" detail="Let’s take care of you first" onPress={() => open('unwell')} testID="pause-unwell" />
          {!!live.next && <Row short={short} icon="repeat" title="This isn’t working for me" detail="Swap it, ease it or skip it" onPress={() => open('swap')} testID="pause-swap" />}
          <Row short={short} icon="message-circle" title="Ask the coach" detail="Talk it over, then come back" onPress={live.coach} testID="pause-coach" />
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
  lying: { position: 'absolute' },
  keep: { flexShrink: 0 },
  head: { paddingHorizontal: p.space.l, gap: p.space.xxs },
  rows: { marginHorizontal: p.space.ml, borderRadius: p.radius.xl, backgroundColor: p.theme.soft, paddingVertical: p.space.s },
  row: { minHeight: t.row, flexDirection: 'row', alignItems: 'center', gap: p.space.ml, paddingHorizontal: p.space.l, paddingVertical: p.space.s },
  rowShort: { minHeight: t.rowShort, paddingVertical: p.space.xs },
  words: { flexShrink: 1, flexGrow: 1 },
  start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  swaps: { flexGrow: 0, marginHorizontal: -p.space.l },
  swapRow: { paddingHorizontal: p.space.l, gap: p.space.m },
  swap: { width: w.swap.wide, alignItems: 'center', gap: p.space.xs },
  swapMark: { width: w.swap.mark, height: w.swap.mark, borderRadius: w.swap.mark, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  easier: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.s },
  dockShort: { paddingTop: p.space.xs, paddingBottom: p.space.xs },
});
