import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { Button, laneFor, p, Sheet, Txt, useLarge } from '../kit';
import { plural, setWords, weightWord } from '../model';
import { Tap, useBreath } from '../motion';
import { Lap } from './Lap';
import { lapHeight, Said } from './Rest';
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

/**
 * The end of a workout, on the same page as the rests: what was just done, the lap with every set on it, and saving.
 * It looks the same when stopping early, which is always fine. Nothing saves until the person says so.
 */
export function Review({ live, view, short, pick }: { live: Live; view: { width: number; height: number }; short: boolean; pick(): void }) {
  const large = useLarge();
  const breath = useBreath();
  const { entries, plan, next, saveFailed, flourish } = live;
  const count = entries.length;
  const last = slotsOf(plan)[Math.max(0, count - 1)];
  const width = Math.min(view.width - p.space.l * 2, 420);
  const early = !count ? ['Nothing logged yet', 'That’s fine. Your workout will be here when you want it.'] : ['Finish here?', 'Save what you did, or keep going.'];
  // Larger text needs more room than the lap has, so there it stands on the page.
  const tally = (
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={next ? `${count} of ${plan.total} sets done` : `That’s everything. All ${plan.total} sets done.`}>
      <Txt role={next && !large ? 'display' : 'title'}>{next ? `${count} of ${plan.total}` : 'That’s everything'}</Txt>
      <Txt role="detail">{next ? 'sets done' : `All ${plan.total} sets done`}</Txt>
    </View>
  );
  return (
    <View style={s.page}>
      <ScrollView testID="workout-review" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        {next ? <View><Txt role={short || large ? 'title' : 'display'}>{early[0]}</Txt><Txt color={p.theme.muted}>{early[1]}</Txt></View> : <Said live={live} short={short} play={flourish} />}
        {large && tally}
        {!(large && short) && <Lap width={width} height={lapHeight(view, short, large, 470, w.lap.end)} lane={laneFor(last.move)} share={count / Math.max(1, plan.total)} breath={breath} short={short}>
          {!large && tally}
        </Lap>}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        {saveFailed && (
          <View style={s.failed} accessibilityLiveRegion="assertive" testID="workout-save-failed">
            <View style={s.keep}><Icon name="info" size={22} color={p.theme.accent} /></View>
            <Txt role="detail" style={s.shrink}>{`That didn’t save just yet. ${count === 1 ? 'Your set is' : `Your ${count} sets are`} still here.`}</Txt>
          </View>
        )}
        {count > 0
          ? <Button label={saveFailed ? 'Try again' : 'Save and finish'} icon={saveFailed ? 'rotate-cw' : undefined} onPress={live.finish} disabled={!live.canSave} testID="workout-save" />
          : <Button label="Keep going" onPress={live.resume} testID="review-resume" />}
        <View style={s.quiet}>
          {count === 0 && <Button kind="plain" label="Leave it for later" onPress={live.leave} testID="review-leave" />}
          {count > 0 && !!next && <Button kind="plain" label="Keep going" onPress={live.resume} testID="review-resume" style={s.snug} />}
          {live.canAdd && <Button kind="plain" label="Do one more set" onPress={live.oneMore} testID="review-more" style={s.snug} />}
          {count > 0 && <Button kind="plain" label="Go back to a set" onPress={pick} testID="review-back" style={s.snug} />}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  body: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.ml, justifyContent: 'space-evenly', paddingVertical: p.space.s },
  bodyShort: { gap: p.space.sm, paddingVertical: p.space.xs },
  group: { gap: p.space.s },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  set: { minHeight: p.size.button, justifyContent: 'center', borderRadius: p.radius.l, paddingHorizontal: p.space.ml, paddingVertical: p.space.s, backgroundColor: p.theme.soft },
  failed: { flexDirection: 'row', alignItems: 'center', gap: p.space.sm, paddingBottom: p.space.s },
  dock: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.s },
  dockShort: { paddingTop: p.space.xs, paddingBottom: p.space.xs },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: p.space.xs, paddingTop: p.space.xs },
  snug: { paddingHorizontal: p.space.xs },
});
