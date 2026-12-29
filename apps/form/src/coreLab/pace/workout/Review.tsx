import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { p } from '../deep';
import { Button, laneFor, Sheet, Txt, useLarge } from '../kit';
import { plural, setWords, weightWord } from '../model';
import { Stride, Tap } from '../motion';
import { MovePicture } from '../readyMoves';
import { FigureCredit } from '../TurnFigure';
import { Changed } from './Changed';
import { Said } from './Rest';
import { slotsOf, type Live } from './useSession';
import { w } from './workout.tokens';

/** Every logged set, one exercise after another. Picking one opens it to look at or change. */
export function LoggedSets({ live, close }: { live: Live; close(): void }) {
  const { entries, plan, unit } = live;
  const slots = slotsOf(plan).slice(0, entries.length);
  return (
    <Sheet title="Which set?" onClose={close} testID="logged-sets">
      {plan.moves.map(move => {
        const own = slots.filter(slot => slot.move.id === move.id);
        return own.length > 0 && (
          <View key={move.id} style={s.group}>
            <Txt role="strong" header>{move.name}</Txt>
            <View style={s.sets}>
              {own.map(({ at, number }) => {
                const { reps, kg } = entries[at];
                return (
                  <Tap key={at} label={`Set ${number}, ${setWords(entries[at], unit)}`} hint="Opens this set so you can change it" onPress={() => { close(); live.open(at); }} testID={`logged-${at + 1}`} style={s.set}>
                    <Txt role="small" color={p.theme.muted}>{`Set ${number}`}</Txt><Txt role="strong">{`${plural(reps, 'rep')}${kg ? `, ${weightWord(kg, unit)}` : ''}`}</Txt>
                  </Tap>
                );
              })}
            </View>
          </View>
        );
      })}
    </Sheet>
  );
}

/** One exercise as it went: its picture, its name and every set. A logged set opens again with a tap. With `room`, it is all larger. */
function Done({ live, index, room = 0, alone }: { live: Live; index: number; /** Size of the picture where there is room for a large one. */ room?: number; /** The only exercise on a tall phone. */ alone: boolean }) {
  const large = useLarge();
  const { entries, plan, unit } = live;
  const move = plan.moves[index];
  const lane = laneFor(move, p.color);
  const own = slotsOf(plan).filter(slot => slot.index === index);
  const count = own.filter(slot => slot.at < entries.length).length;
  // Four sets stand two by two.
  const width = `${100 / Math.min(own.length, own.length === 4 ? 2 : w.review.across)}%` as const;
  return (
    <Stride index={index} from="right" far={18}>
      <View style={alone ? s.alone : s.move}>
        {!large && <View style={alone && s.middle}><MovePicture move={move} size={room || w.review.mark} /></View>}
        <View style={!alone && s.about}>
          <View style={s.moveHead}>
            <Txt role={room ? 'title' : 'lead'} header>{move.name}</Txt>
            <Txt role={alone ? 'body' : 'detail'} color={p.theme.muted}>{`${count >= own.length ? plural(count, 'set') : `${count} of ${plural(own.length, 'set')}`}${move.weighted ? '' : ', bodyweight'}`}</Txt>
          </View>
          <View style={s.went}>
            {own.map(({ at, number }) => {
              const entry = entries[at];
              return entry ? (
                <Tap key={at} label={`${move.name}, set ${number}, ${setWords(entry, unit)}`} hint="Opens this set so you can change it" onPress={() => live.open(at)} testID={`review-set-${at + 1}`} style={[s.done, { width }]}>
                  <View style={[s.line, { backgroundColor: lane.fill }]} />
                  {/* Larger text keeps the sets side by side by leaving out the word. */}
                  <Txt role={room ? 'display' : 'strong'} header={false}>{room || large ? `${entry.reps}` : plural(entry.reps, 'rep')}</Txt>
                  {room > 0 && <Txt role="detail" color={p.theme.muted}>{entry.reps === 1 ? 'rep' : 'reps'}</Txt>}
                  {move.weighted && <Txt role="small" color={p.theme.muted}>{weightWord(entry.kg, unit)}</Txt>}
                </Tap>
              ) : <View key={at} accessible accessibilityLabel={`Set ${number}, not done`} style={[s.done, { width }]}><View style={[s.line, s.open]} /></View>;
            })}
          </View>
        </View>
      </View>
    </Stride>
  );
}

/**
 * The end of a workout: every exercise as it went, each set a tap away, and saving. It looks the same when stopping early,
 * which is always fine. Nothing saves until the person says so.
 */
export function Review({ live, short, pick }: { live: Live; short: boolean; pick(): void }) {
  const large = useLarge();
  const { entries, plan, next, saveFailed, flourish, skipped } = live;
  const fresh = flourish && !next;
  // Larger words on a small phone leave out what the buttons say, so the sets are on the first screen.
  const brief = large && short;
  const count = entries.length;
  const [title, detail] = !count ? ['Nothing logged yet', 'That’s fine. Your workout will be here when you want it.']
    : next ? ['Finish here?', `${count} of ${plan.total} sets done.${brief ? '' : ' Save or keep going.'}`]
      : ['That’s everything', plan.total === 1 ? 'One set done.' : `All ${plan.total} sets done.`];
  // Exercises nobody has started yet stay out of the way.
  const shown = plan.moves.map((move, index) => ({ move, index })).filter(({ move }) => entries.some(entry => entry.moveId === move.id));
  const later = plan.moves.length - shown.length;
  const alone = shown.length === 1 && !short && !large;
  const altered = !next || live.changedSet !== undefined;
  const room = large ? 0 : short ? shown.length === 1 ? w.review.one : 0 : (w.review.marks[shown.length - 1] ?? 0) - (alone && altered && live.changed ? w.review.less : 0);
  return (
    <View style={s.page}>
      <ScrollView testID="workout-review" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        {/* A changed set, or a change that left nothing more to do, ends up here, so its way back does too. */}
        {altered && <Changed live={live} brief={brief} />}
        {fresh ? <Said live={live} short={short} /> : (
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${title}. ${detail}`} style={s.head}>
            <Txt role={short || large ? 'title' : 'display'}>{title}</Txt>
            <Txt color={p.theme.muted}>{detail}</Txt>
          </View>
        )}
        <View style={[s.list, short && s.listShort, !!room && s.spread]}>{shown.map(({ move, index }) => <Done key={move.id} live={live} index={index} room={room} alone={alone} />)}</View>
        {count > 0 && later > 0 && <Txt role="detail" color={p.theme.muted}>{`Not started: ${plan.moves.slice(-later).map(move => move.name.toLowerCase()).join(', ')}.`}</Txt>}
        {skipped.length > 0 && <Txt role="detail" color={p.theme.muted}>{`Skipped: ${[...new Set(skipped.map(skip => skip.name.toLowerCase()))].join(', ')}.`}</Txt>}
        {count > 0 && !large && <FigureCredit />}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        {saveFailed && (
          <View style={s.failed} accessibilityLiveRegion="assertive" testID="workout-save-failed">
            <View style={s.keep}><Icon name="info" size={22} color={p.theme.accent} /></View>
            <Txt role="detail" style={s.shrink}>{`That didn’t save just yet. ${count === 1 ? 'Your set is' : `Your ${count} sets are`} still here.`}</Txt>
          </View>
        )}
        {count > 0
          ? <Button label={saveFailed ? 'Try again' : 'Save and finish'} icon={saveFailed ? 'rotate-cw' : undefined} onPress={live.finish} disabled={!live.canSave} testID="workout-save" style={large && s.wide} />
          : <Button label="Keep going" onPress={live.resume} testID="review-resume" />}
        <View style={s.quiet}>
          {count === 0 && <Button kind="plain" label="Leave it for later" onPress={live.leave} testID="review-leave" />}
          {count > 0 && !!next && <Button kind="plain" label="Keep going" onPress={live.resume} testID="review-resume" style={s.snug} />}
          {live.canAdd && <Button kind="plain" label="Do one more set" onPress={live.oneMore} testID="review-more" style={s.snug} />}
          {/* Every set on the page opens with a tap too. */}
          {count > 0 && !brief && <Button kind="plain" label="Go back to a set" onPress={pick} testID="review-back" style={s.snug} />}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  body: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.xl, paddingTop: p.space.m, paddingBottom: p.space.s },
  bodyShort: { gap: p.space.ml, paddingTop: p.space.xs },
  head: { gap: p.space.xxs },
  list: { gap: p.space.xl },
  listShort: { gap: p.space.ml },
  spread: { flexGrow: 1, justifyContent: 'space-evenly' },
  alone: { gap: p.space.xl },
  middle: { alignItems: 'center' },
  move: { flexDirection: 'row', gap: p.space.m },
  about: { flex: 1, gap: p.space.xs },
  moveHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: p.space.s },
  // Each set brings its own space to the right, so the last one ends a little short of the edge.
  went: { flexDirection: 'row', flexWrap: 'wrap', marginRight: -p.space.m },
  done: { minHeight: w.review.set, paddingTop: p.space.xs, paddingRight: p.space.m },
  line: { height: w.chip.line, borderRadius: w.chip.line, marginBottom: p.space.xs },
  open: { backgroundColor: w.track.later },
  group: { gap: p.space.s },
  sets: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.ml, rowGap: p.space.s },
  set: { minHeight: p.size.button, justifyContent: 'center', borderRadius: p.radius.l, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, backgroundColor: p.theme.soft },
  failed: { flexDirection: 'row', alignItems: 'center', gap: p.space.sm, paddingBottom: p.space.s },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.s },
  dockShort: { paddingTop: p.space.xs, paddingBottom: p.space.s },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: p.space.xs, paddingTop: p.space.xs },
  snug: { paddingHorizontal: p.space.xs },
  wide: { paddingHorizontal: p.space.m },
});
