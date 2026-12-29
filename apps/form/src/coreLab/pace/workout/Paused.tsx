import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../../features/shared/icons';
import { usePace } from '../app';
import { p } from '../deep';
import { Button, Sheet, Txt, useLarge } from '../kit';
import { library, plural, setWords, swapsFor, type PacePlan } from '../model';
import { Tap } from '../motion';
import { lying, MovePicture } from '../readyMoves';
import { MoveThumb } from '../Still';
import { FigureCredit } from '../TurnFigure';
import type { Live } from './useSession';
import { w } from './workout.tokens';

const t = w.pause;
export type Help = 'unwell' | 'swap';

/** One way to get help, as a plain row. */
function Row({ icon, title, detail, short, onPress, testID }: { icon: IconName; title: string; detail: string; short: boolean; onPress(): void; testID: string }) {
  const large = useLarge();
  return (
    <Tap label={title} hint={detail} onPress={onPress} testID={testID} give={0.98} style={[s.row, short && s.rowShort]}>
      {/* Larger words need the room more than the pictures beside them do. */}
      {!large && <View style={s.keep}><Icon name={icon} size={t.icon} color={p.theme.accent} /></View>}
      <View style={s.words}><Txt role="strong">{title}</Txt>{!large && <Txt role="detail" color={t.muted}>{detail}</Txt>}</View>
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
                <View style={s.swapMark}><View style={lying(drill) && s.raised}><MoveThumb movement={drill.movement} goblet={drill.id === 'goblet'} empty={!drill.lb} size={w.swap.mark} /></View></View>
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
        {left > 1 && <Button compact kind="soft" icon="minus" label="One set fewer" onPress={act(live.fewer)} testID="fewer-sets" />}
        {live.canSkip && <Button compact kind="soft" icon="skip-forward" label={`Skip ${move.name.toLowerCase()}`} onPress={act(live.skip)} testID="skip-move" />}
      </View>
      {swaps.length > 0 && <FigureCredit />}
    </Sheet>
  );
}

/** A pause is a kind place to be: everything is kept, the next set waits, and help is one tap away. */
export function Paused({ live, short, open }: { live: Live; short: boolean; open(help: Help): void }) {
  const large = useLarge();
  const count = live.entries.length;
  const { next, unit } = live;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-paused" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        <View style={s.head}>
          <Txt role={large ? 'title' : short ? 'display' : 'hero'}>Take your time</Txt>
          {!(large && short) && <Txt color={p.theme.muted}>{count ? `${plural(count, 'set')} done, and ${count === 1 ? 'it’s' : 'they’re'} safe here.` : 'Your workout will wait for you.'}</Txt>}
        </View>
        {next && !large && (
          <View style={s.waiting}>
            <MovePicture move={next.move} kg={(live.draft ?? next.draft).kg} size={short ? t.markShort : t.mark} />
            <View style={s.words}>
              <Txt role="strong">{`${next.move.name}, set ${next.number} of ${next.move.targets.length}`}</Txt>
              <Txt role="detail" color={p.theme.muted}>{setWords(live.draft ?? next.draft, unit)}</Txt>
            </View>
          </View>
        )}
        <View style={s.help}>
          {!large && <Txt role="strong" color={p.theme.muted} header style={s.helpTitle}>Would something help?</Txt>}
          <View style={s.rows}>
            <Row short={short} icon="heart" title="I’m not feeling well" detail="Let’s take care of you first" onPress={() => open('unwell')} testID="pause-unwell" />
            {!!next && <Row short={short} icon="repeat" title="This isn’t working for me" detail="Swap it, ease it or skip it" onPress={() => open('swap')} testID="pause-swap" />}
            <Row short={short} icon="message-circle" title="Ask the coach" detail="Talk it over, then come back" onPress={live.coach} testID="pause-coach" />
          </View>
          {!!next && !large && <View style={s.credit}><FigureCredit /></View>}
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
  body: { flexGrow: 1, gap: p.space.xl, paddingTop: p.space.xxl, paddingBottom: p.space.s },
  bodyShort: { gap: p.space.m, paddingTop: p.space.s },
  keep: { flexShrink: 0 },
  head: { paddingHorizontal: p.space.l, gap: p.space.xs },
  credit: { paddingHorizontal: p.space.l },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingHorizontal: p.space.l },
  // The help stands low on the page, where a thumb already is.
  help: { marginTop: 'auto', gap: p.space.s },
  helpTitle: { paddingHorizontal: p.space.l },
  rows: { marginHorizontal: p.space.ml, borderRadius: p.radius.xl, backgroundColor: p.theme.card, paddingVertical: p.space.s },
  row: { minHeight: t.row, flexDirection: 'row', alignItems: 'center', gap: p.space.ml, paddingHorizontal: p.space.l, paddingVertical: p.space.s },
  rowShort: { minHeight: t.rowShort, paddingVertical: p.space.xs },
  words: { flexShrink: 1, flexGrow: 1 },
  start: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  swaps: { flexGrow: 0, marginHorizontal: -p.space.l },
  swapRow: { paddingHorizontal: p.space.l, gap: p.space.s },
  swap: { width: w.swap.wide, alignItems: 'center', gap: p.space.xs },
  swapMark: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: p.space.s, borderRadius: p.radius.l, backgroundColor: p.theme.soft },
  // Someone lying down is drawn at the foot of the square.
  raised: { transform: [{ translateY: -w.swap.mark * 0.18 }] },
  easier: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.s },
  dockShort: { paddingTop: p.space.xs, paddingBottom: p.space.xs },
});
