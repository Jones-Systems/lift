// One entry in the gallery: a workout's picture or a snack's cutting, which opens to show exactly what was done.
import { StyleSheet, View } from 'react-native';
import { useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, exerciseOf, grouped, itemSummary, plural, shortDate, type Entry } from '../t3t4-core/model';
import { flowerOf, openSets } from './flowers';
import { itemsOf, OpenFlower, Picture, seedOf, Sprig } from './HistoryArt';
import { Icon, Lay, Paper, Press, Txt } from './kit';
import { useBringIntoView } from './PlanReveal';
import { whole } from './TodayDay';
import { c, sp } from './tokens';

/** The entry, brought into view when it opens or when another screen asked for it. */
export function HistoryItem(props: ItemProps) {
  const node = useBringIntoView(props.open);
  return <View ref={node}><Item {...props} /></View>;
}
type ItemProps = { entry: Entry; index: number; open: boolean; onToggle: () => void };
function Item({ entry, index, open, onToggle }: ItemProps) {
  const { width, fontScale } = useRoom();
  const seed = seedOf(entry.id);
  const snack = entry.kind === 'snack';
  const minutes = plural(entry.minutes, 'minute');
  const facts = `${minutes}${entry.kg ? `, ${grouped(entry.kg)} kg` : snack ? '' : ', bodyweight'}`;
  const spoken = `${shortDate(entry.ms)}. ${snack ? 'Exercise snack: ' : ''}${entry.title}. ${facts}`;
  if (!open) {
    return (
      <Press onPress={onToggle} expanded={false} label={spoken} hint="Opens the details" tip={0.6}>
        <View style={[s.row, snack && s.small, !snack && index % 2 === 1 && s.inset]}>
          <View style={snack ? s.glass : undefined}>{snack ? <Sprig entry={entry} size={56} /> : <Picture entry={entry} width={80} />}</View>
          <View style={s.words}>
            <Txt role={snack ? 'strong' : 'heading'}>{whole(entry.title)}</Txt>
            <Txt role="note">{snack ? `Exercise snack, ${minutes}\n${shortDate(entry.ms)}` : shortDate(entry.ms)}</Txt>
            {snack ? null : <Txt role="noteStrong">{facts}</Txt>}
          </View>
        </View>
      </Press>
    );
  }
  const areas = AREAS.filter((area) => entry.byArea[area] > 0);
  const art = snack ? 120 : Math.min(200, width * 0.48);
  return (
    <Paper color={c.paper} seed={seed} r={34} wander={5} style={s.open}>
      <Press onPress={onToggle} expanded label={`${spoken}. Close`} tip={0.4}>
        <View style={[s.opened, fontScale > 1.4 && s.stacked]}>
          <Lay style={s.art}>{snack ? <Sprig entry={entry} size={art} /> : <Picture entry={entry} width={art} />}</Lay>
          <View style={s.words}>
            <Txt role="aside" color={c.soft}>{shortDate(entry.ms)}</Txt>
            <Txt role="number">{entry.minutes}<Txt role="noteStrong"> min</Txt></Txt>
            {entry.kg ? <Txt role="number">{grouped(entry.kg)}<Txt role="noteStrong"> kg</Txt></Txt> : <Txt role="noteStrong">Bodyweight</Txt>}
            <Txt role="note">{plural(entry.sets, 'set')}</Txt>
          </View>
          <View style={s.shut}><Icon name="chevron-up" size={24} color={c.soft} /></View>
        </View>
      </Press>
      <View>
        {snack ? <Txt role="aside" color={c.soft}>Exercise snack</Txt> : null}
        <Txt role="heading" accessibilityRole="header">{whole(entry.title)}</Txt>
      </View>
      <View style={s.made}>
        {snack ? entry.exerciseIds.map((id) => <Txt key={id} role="body">{whole(exerciseOf(id).name)}</Txt>) : itemsOf(entry).map((item) => {
          const sum = itemSummary(item);
          const sets = openSets(item.sets.length);
          return (
            <View key={item.uid} style={s.part}>
              <OpenFlower index={flowerOf(item.exerciseId)} size={36} petals={sets.length * 2} open={sets.filter(Boolean).length * 2} />
              <View style={s.words}><Txt role="strong">{whole(exerciseOf(item.exerciseId).name)}</Txt><Txt role="note">{sum.sets}, {sum.reps}, {sum.load.toLowerCase()}</Txt></View>
            </View>
          );
        })}
      </View>
      {areas.length > 1 ? <Txt role="note">{areas.map((area) => `${AREA_LABEL[area]} ${grouped(entry.byArea[area])} kg`).join(',  ')}</Txt> : null}
    </Paper>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingVertical: sp[4] },
  small: { paddingVertical: sp[2], paddingLeft: sp[24], paddingRight: sp[8] },
  inset: { paddingLeft: sp[14] },
  glass: { width: sp[56], alignItems: 'center' },
  words: { flex: 1 },
  open: { paddingHorizontal: sp[16], paddingTop: sp[10], paddingBottom: sp[18], gap: sp[8], marginVertical: sp[6] },
  opened: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  art: { marginTop: sp[4] },
  shut: { position: 'absolute', right: 0, top: sp[4] },
  made: { gap: sp[8] },
  part: { flexDirection: 'row', alignItems: 'center', gap: sp[10] },
});
