// One entry in the gallery: a workout's artwork or a snack's fruit, which opens to show what it was made of.
import { StyleSheet, View } from 'react-native';
import { useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, exerciseOf, grouped, monthOf, plural, shortDate, weekdayOf, dateOf, type Entry } from '../t3t4-core/model';
import { flowerOf } from './flowers';
import { Fruit, OpenFlower, Posy, seedOf } from './HistoryArt';
import { Icon, Lay, Paper, Press, Txt } from './kit';
import { useBringIntoView } from './PlanReveal';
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
  const facts = `${entry.minutes} minutes${entry.kg ? `, ${grouped(entry.kg)} kg` : snack ? '' : ', bodyweight'}`;
  const spoken = `${shortDate(entry.ms)}. ${entry.title}. ${facts}`;
  const lean = { transform: [{ rotate: `${((seed % 5) - 2) * 1.1}deg` }] };
  if (!open) {
    return (
      <Press onPress={onToggle} expanded={false} label={spoken} hint="Opens the details" tip={0.6}>
        <View style={[s.row, snack && s.small, !snack && index % 2 === 1 && s.inset]}>
          <View style={[snack ? s.fruit : undefined, lean]}>{snack ? <Fruit entry={entry} size={40} /> : <Posy entry={entry} seed={seed} size={86} />}</View>
          <View style={s.words}>
            <Txt role={snack ? 'strong' : 'heading'}>{entry.title}</Txt>
            <Txt role="note">{shortDate(entry.ms)}{snack ? `, ${entry.minutes} minutes` : ''}</Txt>
            {snack ? null : <Txt role="noteStrong">{facts}</Txt>}
          </View>
        </View>
      </Press>
    );
  }
  const areas = AREAS.filter((area) => entry.byArea[area] > 0);
  const art = snack ? 120 : Math.min(210, width * 0.52);
  return (
    <Paper color={c.paper} seed={seed} r={34} wander={5} style={s.open}>
      <Press onPress={onToggle} expanded label={`${spoken}. Close`} tip={0.4}>
        <View style={[s.opened, fontScale > 1.4 && s.stacked]}>
          <Lay turn={7} style={s.art}>{snack ? <Fruit entry={entry} size={art} /> : <Posy entry={entry} seed={seed} size={art} />}</Lay>
          <View style={s.words}>
            <Txt role="aside" color={c.soft}>{weekdayOf(entry.ms)}, {monthOf(entry.ms).slice(0, 3)} {dateOf(entry.ms)}</Txt>
            <Txt role="number">{entry.minutes}<Txt role="noteStrong"> min</Txt></Txt>
            {entry.kg ? <Txt role="number">{grouped(entry.kg)}<Txt role="noteStrong"> kg</Txt></Txt> : <Txt role="noteStrong">Bodyweight</Txt>}
            <Txt role="note">{plural(entry.sets, 'set')}</Txt>
          </View>
          <View style={s.shut}><Icon name="chevron-up" size={24} color={c.soft} /></View>
        </View>
      </Press>
      <Txt role="heading" accessibilityRole="header">{entry.title}</Txt>
      <View style={s.made}>
        {entry.exerciseIds.map((id) => <View key={id} style={s.part}>{snack ? null : <OpenFlower index={flowerOf(id)} size={30} />}<Txt role="body">{exerciseOf(id).name}</Txt></View>)}
      </View>
      {areas.length > 1 ? <Txt role="note">{areas.map((area) => `${AREA_LABEL[area]} ${grouped(entry.byArea[area])} kg`).join(',  ')}</Txt> : null}
    </Paper>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingVertical: sp[4] },
  small: { paddingVertical: sp[2], paddingLeft: sp[24], paddingRight: sp[8] },
  inset: { paddingLeft: sp[14] },
  fruit: { width: sp[48], alignItems: 'center' },
  words: { flex: 1 },
  open: { paddingHorizontal: sp[16], paddingTop: sp[10], paddingBottom: sp[18], gap: sp[8], marginVertical: sp[6] },
  opened: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  art: { marginLeft: -sp[20], marginTop: -sp[18] },
  shut: { position: 'absolute', right: 0, top: sp[4] },
  made: { gap: sp[4] },
  part: { flexDirection: 'row', alignItems: 'center', gap: sp[10] },
});
