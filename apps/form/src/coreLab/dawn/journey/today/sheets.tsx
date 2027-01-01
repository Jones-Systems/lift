import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useAppActive } from '../../../../features/training/useAppActive';
import type { Move, Plan } from '../../../contract';
import { sameDay } from '../../../demoStore';
import { areaOf, countOf, loadText, moveLabel, targetsOf, type DayMark, type Slot } from '../model';
import { Rise } from '../motion';
import { minutesOf, minutesText } from '../progress/data';
import { useDawn } from '../state';
import { BodyCredit, Still, Turnable } from '../Turnable';
import { Button, Card, d, Sheet, Txt, useGround, useLarge } from '../ui';
import { longDate, shortDate, type Coming } from './days';
import { Part } from './Part';
import { spentText } from './spent';
import { t } from './tokens';

/** One exercise: the person doing it, the cue to keep in mind, and every set. */
export function MoveSheet({ move, close, edit }: { move: Move; close(): void; edit(): void }) {
  const { profile, cues } = useDawn();
  const active = useAppActive();
  const large = useLarge();
  const short = useWindowDimensions().height < t.live.tall;
  const main = cues[move.id] ?? move.cue;
  const others = (move.cues ?? []).filter(cue => cue !== main);
  return (
    <Sheet title={move.name} detail={areaOf(move)} close={close} testID="dawn-move"
      footer={<Button kind="soft" label="Edit workout" icon="pencil" onPress={edit} />}>
      <View style={{ height: short ? t.sheet.personShort : t.sheet.person }}>
        <Turnable move={move} playing={active} label={`${move.name} demonstration`} style={s.fill} />
      </View>
      <Txt role="title">{main}</Txt>
      <View style={s.sets}>
        {targetsOf(move).map((set, i) => (
          <Card key={i} style={[s.set, large && s.whole]}>
            <View accessible accessibilityLabel={`Set ${i + 1}, ${countOf(set.reps, 'rep')}, ${loadText(set.kg, profile.unit)}`}>
              <Txt role="small" tone="muted">{`Set ${i + 1}`}</Txt>
              <Txt role="strong">{countOf(set.reps, 'rep')}</Txt>
              <Txt role="small" tone="muted">{loadText(set.kg, profile.unit)}</Txt>
            </View>
          </Card>
        ))}
      </View>
      {!!others.length && <View style={s.cues}><Txt role="strong">Also helpful</Txt>{others.map(cue => <Txt key={cue}>{cue}</Txt>)}</View>}
      <BodyCredit />
    </Sheet>
  );
}

/** What a day's workouts hold. Reading them changes nothing. A day can carry two when one was moved there. */
export function WorkoutSheet({ items, close, edit }: { items: readonly Coming[]; close(): void; edit(slot: Slot): void }) {
  const [{ plan, date, slot }] = items;
  const facts = (each: Plan) => `${each.minutes} min · ${countOf(each.total, 'set')}`;
  const single = items.length === 1;
  return (
    <Sheet title={single ? plan.name : longDate(date)} detail={single ? `${shortDate(date)} · ${facts(plan)}` : `${items.length} workouts`} close={close} testID="dawn-ahead"
      footer={single && <Button label="Edit workout" icon="pencil" onPress={() => edit(slot)} />}>
      {single ? <Inside plan={plan} /> : items.map(item => (
        <View key={item.slot} style={s.part}>
          <View><Txt role="title" header>{item.plan.name}</Txt><Txt role="small" tone="muted">{`${facts(item.plan)}${item.moved ? ' · moved here' : ''}`}</Txt></View>
          <Inside plan={item.plan} />
          <Button kind="soft" label={`Edit ${item.plan.name}`} icon="pencil" onPress={() => edit(item.slot)} />
        </View>
      ))}
      <BodyCredit />
    </Sheet>
  );
}

function Inside({ plan }: { plan: Plan }) {
  const { profile } = useDawn();
  return plan.moves.map((move, i) => (
    <Rise key={move.id} index={i}><Line picture={<Picture move={move} />} title={move.name} detail={moveLabel(move, profile.unit)} /></Rise>
  ));
}

function Picture({ move }: { move: Parameters<typeof Still>[0]['move'] }) {
  const ground = useGround();
  return <View style={[s.picture, { backgroundColor: ground.panel }]}><Still move={move} size={t.row.picture} /></View>;
}

function Line({ picture, title, detail }: { picture: ReactNode; title: string; detail: string }) {
  return (
    <View style={s.row}>
      {picture}
      <View style={s.words}><Txt role="strong">{title}</Txt><Txt role="small" tone="muted">{detail}</Txt></View>
    </View>
  );
}

/** A day that has passed, or a rest day. */
export function DaySheet({ day, close }: { day: DayMark; close(): void }) {
  const { history, snacks, go } = useDawn();
  const at = day.date.getTime();
  const workouts = history.filter(item => item.savedAt && sameDay(item.savedAt, at));
  const breaks = snacks.filter(item => sameDay(item.at, at));
  const [first] = workouts;
  return (
    <Sheet title={longDate(day.date)} close={close} testID="dawn-day"
      footer={first ? <Button label="See this workout" onPress={() => go.history(first.id)} /> : undefined}>
      {workouts.map(item => (
        <Line key={item.id} picture={<View style={s.tick}><Part share={item.entries.length / Math.max(1, item.plan.total)} size={d.gap.wide} /></View>} title={item.plan.name}
          detail={`${item.entries.length < item.plan.total ? `${item.entries.length} of ` : ''}${countOf(item.plan.total, 'set')} in ${minutesText(minutesOf(item.seconds))}`} />
      ))}
      {breaks.map(item => (
        <Line key={item.id} picture={<Picture move={{ movement: item.movement, name: item.name }} />} title={item.name}
          detail={`Exercise snack · ${spentText(item.seconds).toLowerCase()}`} />
      ))}
      {!workouts.length && !breaks.length && <Txt role="lead">Nothing planned here. Rest is part of getting stronger.</Txt>}
      {!!breaks.length && <BodyCredit />}
    </Sheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  cues: { gap: d.gap.xs },
  /** With larger words each set has a line of its own. */
  whole: { flexBasis: '100%' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.xs + d.gap.hair },
  set: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: t.sheet.least, paddingVertical: d.gap.md, paddingHorizontal: d.gap.sm },
  part: { gap: d.gap.md, marginBottom: d.gap.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg },
  picture: { width: t.row.picture, height: t.row.picture, borderRadius: d.round.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tick: { width: t.row.picture, height: t.row.picture, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: d.gap.hair },
});
