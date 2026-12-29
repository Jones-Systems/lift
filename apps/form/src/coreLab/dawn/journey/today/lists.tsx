import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import type { Move, Plan } from '../../../contract';
import { unbroken } from '../../../kit';
import { useStudioFontScale } from '../../../typeScale';
import { countOf, snacksFor, targetsOf, type Ahead, type SnackIdea } from '../model';
import { Fill, Rise, Tap } from '../motion';
import { useDawn } from '../state';
import { Still } from '../Turnable';
import { d, Txt, useGround, useGutter } from '../ui';
import { face } from '../tokens';
import { shortDate, shortDay } from './days';
import { t } from './tokens';

const inPlan = (move: Move) => {
  const reps = targetsOf(move).map(set => set.reps);
  return `${countOf(move.sets, 'set')} of ${Math.min(...reps) === Math.max(...reps) ? reps[0] : `${Math.min(...reps)} to ${Math.max(...reps)}`}`;
};

/** A sideways row that starts at the page's edge and runs off the screen. */
function Sideways({ children }: { children: ReactNode }) {
  const gutter = useGutter();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.still, { marginHorizontal: -gutter }]}
      contentContainerStyle={[s.sideways, { paddingHorizontal: gutter }]}>{children}</ScrollView>
  );
}

/** Today's exercises side by side. A picture opens how it goes and every set. */
export function Exercises({ plan, width, open }: { plan: Plan; /** Room between the page's margins. */ width: number; open(move: Move): void }) {
  const ground = useGround();
  const scale = Math.min(useStudioFontScale(), 1.6);
  const count = plan.moves.length;
  // Three share the width. With more, the last one is cut off on purpose, so it is clear that the row goes on.
  const each = Math.min(t.exercise.most * scale, Math.max(t.exercise.width * scale, count <= 3 ? (width - d.gap.md * (count - 1)) / count : 0));
  const fits = each * count + d.gap.md * (count - 1) <= width + 1;
  const cell = fits ? each : Math.min(each, (width - d.gap.md * 2) / 2.5 * scale);
  return (
    <Sideways>
      {plan.moves.map((move, i) => (
        <Rise key={move.id} index={i} from="side">
          <Tap accessibilityLabel={`${move.name}, ${inPlan(move)} reps`} accessibilityHint="Shows how it goes" onPress={() => open(move)} style={[s.tile, { width: cell }]}>
            <View style={[s.picture, { backgroundColor: ground.panel, height: t.exercise.picture }]}><Still move={move} size={cell} height={t.exercise.picture - d.gap.md} /></View>
            <View>
              <Txt role="small" style={s.name}>{move.name}</Txt>
              <Txt role="small" tone="muted">{inPlan(move)}</Txt>
            </View>
          </Tap>
        </Rise>
      ))}
    </Sideways>
  );
}

/** The next workouts under their dates. Two on the same day share one date. A row opens what is in it, and editing waits inside. */
export function ComingUp({ items, open }: { items: readonly Ahead[]; open(item: Ahead): void }) {
  const ground = useGround();
  // Dates and the gaps under them stay one column at every text size.
  const width = t.row.date * Math.max(1, useStudioFontScale());
  const today = new Date(useDawn().now).toDateString();
  const same = (item: Ahead, other?: Ahead) => item.date.toDateString() === other?.date.toDateString();
  return items.map((item, i) => (
    <Rise key={item.key} index={i}>
      <Tap accessibilityLabel={`${item.date.toDateString() === today ? 'Today' : shortDate(item.date)}${item.moved ? ', moved from today' : ''}, ${item.plan.name}, ${item.plan.minutes} min`}
        accessibilityHint="Shows what is in it" onPress={() => open(item)} style={s.row}>
        <View style={{ width }}>
          {!same(item, items[i - 1]) && <Txt role="small" tone="muted">{item.date.toDateString() === today ? 'Today' : shortDay(item.date)}</Txt>}
          {!same(item, items[i - 1]) && <Txt role="title" figures>{item.date.getDate()}</Txt>}
        </View>
        <View style={s.words}>
          <Txt role="strong">{item.plan.name}</Txt>
          <Txt role="small" tone="muted">{`${item.plan.minutes} min · ${countOf(item.plan.moves.length, 'exercise')}${item.moved ? ' · moved here' : ''}`}</Txt>
        </View>
        <Icon name="chevron-right" size={d.icon.row} color={ground.muted} />
      </Tap>
    </Rise>
  ));
}

const lengthOf = (idea: SnackIdea) => countOf(idea.seconds / 60, 'minute');

/** Exercise snacks side by side, each a minute or two. */
export function SnackStrip({ open }: { open(id: string): void }) {
  const { profile } = useDawn();
  const ground = useGround();
  const scale = Math.min(useStudioFontScale(), 1.6);
  return (
    <Sideways>
      {snacksFor(profile).map((idea, i) => (
        <Rise key={idea.id} index={i} from="side">
          <Tap accessibilityLabel={`${unbroken(idea.name)}, ${lengthOf(idea)}`} onPress={() => open(idea.id)} style={[s.tile, { width: t.snack.width * scale }]}>
            <View style={[s.picture, { backgroundColor: ground.panel, height: t.snack.picture }]}><Still move={idea} size={t.snack.width * scale} height={t.snack.picture - d.gap.md} /></View>
            <View>
              <Txt role="strong">{unbroken(idea.name)}</Txt>
              <Txt role="small" tone="muted">{lengthOf(idea)}</Txt>
            </View>
          </Tap>
        </Rise>
      ))}
    </Sideways>
  );
}

/** The same exercises as a list, with how each one goes. */
export function SnackList({ open }: { open(id: string): void }) {
  const { profile } = useDawn();
  const ground = useGround();
  return snacksFor(profile).map((idea, i) => (
    <Rise key={idea.id} index={i}>
      <Tap accessibilityLabel={`${idea.name}, ${lengthOf(idea)}. ${idea.cue}`} onPress={() => open(idea.id)} style={s.row}>
        <View style={[s.picture, s.listed, { backgroundColor: ground.panel }]}><Still move={idea} size={t.snack.listed} /></View>
        <View style={s.words}>
          <Txt role="strong">{unbroken(idea.name)}</Txt>
          <Txt role="small" tone="muted">{lengthOf(idea)}</Txt>
          <Txt>{idea.cue}</Txt>
        </View>
        <Icon name="chevron-right" size={d.icon.row} color={ground.muted} />
      </Tap>
    </Rise>
  ));
}

/** How the person's group is doing, as one line and a bar. */
export function GroupLine({ title, update, open }: { title: string; update: string; open(): void }) {
  const ground = useGround();
  const plain = title.trim().toLowerCase() === 'groups';
  const [, up, all] = /(\d+) of (\d+)/.exec(update) ?? [];
  return (
    <Tap accessibilityLabel={plain ? `Groups. ${update}` : `Groups. ${title} · ${update}`} onPress={open} testID="dawn-groups" style={s.group}>
      <View style={s.line}>
        <View style={[s.words, s.beside]}>
          <Txt role="strong">{title}</Txt>
          <Txt role="small" tone="muted">{unbroken(update)}</Txt>
        </View>
        <Icon name="chevron-right" size={d.icon.row} color={ground.muted} />
      </View>
      {!!Number(all) && <Fill share={Number(up) / Number(all)} height={t.row.bar} color={ground.mark} back={ground.track} />}
    </Tap>
  );
}

const s = StyleSheet.create({
  // A sideways row is only as tall as what it holds.
  still: { flexGrow: 0 },
  sideways: { gap: d.gap.md },
  tile: { gap: d.gap.sm },
  picture: { alignItems: 'center', justifyContent: 'center', borderRadius: d.round.md, overflow: 'hidden' },
  listed: { width: t.snack.listed, height: t.snack.listed },
  name: { fontFamily: face.strong },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg, minHeight: d.touch + d.gap.lg, paddingVertical: d.gap.sm },
  words: { flex: 1, gap: d.gap.hair },
  beside: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.md, justifyContent: 'space-between' },
  group: { gap: d.gap.sm, minHeight: d.touch, justifyContent: 'center', paddingVertical: d.gap.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
});
