// Plan: the week, then the chosen day's workout as its score written out. An exercise opens in place and the rest of the
// page glides aside. "Edit workout" turns the same page into an editor, with Save and Cancel always in reach.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { plural, TODAY_ID, WEEK, type PlannedMove } from '../session/catalog';
import { moveSets } from '../session/model';
import { RevealScroll } from '../session/reveal';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import type { ScreenProps } from './index';
import { Align, Glide } from './motion';
import { QuietDay, WayBack } from './plan-days';
import { Flow } from './plan-flow';
import { MoveRow } from './plan-row';
import { PLAN as P, ROOMY } from './plan.tokens';
import { Upcoming } from './plan-upcoming';
import { WeekLine } from './today-week';
import { C, G } from './tokens';
import { Button, Txt } from './ui';

/** Names that stay with an exercise while it moves up and down, even when it appears twice. */
export const moveKeys = (moves: readonly PlannedMove[]) => moves.map((move, index) => `${move.exercise}-${moves.slice(0, index).filter((other) => other.exercise === move.exercise).length}`);

export function PlanScreen({ state, act }: ScreenProps) {
  const { height, reduceMotion, compact, fontScale } = useStage();
  const { editing } = state;
  const day = WEEK.find((item) => item.id === state.day) ?? WEEK[2];
  const today = editing !== null || day.id === TODAY_ID;
  const workout = editing ?? (today ? state.plan : day.workout);
  const keys = moveKeys(workout?.moves ?? []);
  const open = state.openMove !== null && keys[state.openMove] ? state.openMove : null;

  const scroll = useRef<ScrollView | null>(null);
  const list = useRef<View | null>(null);
  const title = useRef<View | null>(null);
  const rows = useRef(new Map<string, View | null>());
  const offset = useRef(0);
  const [mark, setMark] = useState<number | null>(null);
  const openKey = open === null ? null : keys[open];

  // The red dot rests by the day's name and glides to the exercise you open. A row opened low on the page rises.
  useEffect(() => {
    const target = openKey === null ? title.current : rows.current.get(openKey);
    if (!target || !list.current) return;
    target.measureLayout(list.current, (_x, y) => {
      setMark(y);
      if (openKey !== null && y - offset.current > height * P.risePast) scroll.current?.scrollTo({ y: Math.max(0, y - G.m16), animated: !reduceMotion });
    });
  }, [openKey, open, state.day, editing, height, reduceMotion, fontScale]);

  const facts = workout ? `${editing ? 'About ' : ''}${workout.minutes} minutes, ${plural(moveSets(workout), 'set')}` : '';
  const under = editing ? facts : today ? `${facts}. ${workout?.why}` : day.kind === 'done' ? `Done. ${day.long.split(',')[0]} took you 31 minutes.` : `${day.long}. ${facts}.`;
  return (
    <View style={s.fill}>
      <RevealScroll scrollRef={scroll} onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }} contentContainerStyle={s.page}>
        <View ref={list}>
          {editing ? null : <WeekLine selected={state.day} onSelect={(id) => act({ type: 'day', id })} doneToday={state.doneToday !== null} />}
          {workout ? (
            <>
              <View ref={title} style={[s.title, editing !== null && s.titleEditing]}>
                <Align key={`${day.id}-${editing ? 'edit' : 'read'}`} x={P.slide} style={s.titleText}>
                  <Txt as={compact ? 'heading' : 'title'} accessibilityRole="header">{editing ? 'Edit workout' : workout.title}</Txt>
                  <Txt color={C.quiet}>{under}</Txt>
                </Align>
                {today && !editing ? <Button testID="t06-edit" small tone="quiet" icon="pencil" label="Edit workout" onPress={() => act({ type: 'edit' })} style={s.edit} /> : null}
              </View>
              <View style={s.rows}>
                {workout.moves.map((move, index) => (
                  <MoveRow key={`${editing || today ? 'today' : day.id}-${keys[index]}`} hold={(node) => { rows.current.set(keys[index], node); }} move={move} index={index} count={workout.moves.length}
                    open={open === index} editing={editing !== null} canSwap={today} act={act} roomy={fontScale > ROOMY} />
                ))}
              </View>
              {editing ? <Flow style={s.after}><Button testID="t06-add" tone="quiet" icon="plus" label="Add an exercise" onPress={() => act({ type: 'ask-add' })} /></Flow> : null}
              {day.kind === 'done' && !today ? <Flow style={s.after}><WayBack state={state} act={act} date="2026-10-05" /></Flow> : null}
            </>
          ) : <QuietDay key={day.id} day={day} state={state} act={act} />}
          {editing ? null : <Flow><Upcoming /></Flow>}
          {workout && mark !== null && !editing ? <Glide x={P.markLeft} y={mark + P.markDrop} style={s.mark}><Dot size={P.mark} color={C.red} enter /></Glide> : null}
        </View>
      </RevealScroll>
      {editing ? (
        <View style={s.footer}>
          <Button testID="t06-edit-cancel" tone="quiet" label="Cancel" onPress={() => act({ type: 'edit-cancel' })} />
          <View style={s.save}><Button testID="t06-edit-save" label="Save" icon="check" onPress={() => act({ type: 'edit-save' })} /></View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingTop: G.m1, paddingBottom: G.m10 },
  title: { paddingHorizontal: G.gutter, marginTop: G.m4, gap: G.m3 },
  titleEditing: { marginTop: G.m2 },
  titleText: { gap: G.m1 },
  edit: { alignSelf: 'flex-start' },
  rows: { marginTop: G.m5, gap: P.rowGap },
  after: { paddingHorizontal: G.gutter, marginTop: G.m8, alignItems: 'flex-start' },
  mark: { position: 'absolute', left: 0, top: 0 },
  footer: { flexDirection: 'row', gap: G.m3, paddingHorizontal: G.gutter, paddingTop: G.m2, paddingBottom: G.m2, backgroundColor: C.white },
  save: { flex: 1 },
});
