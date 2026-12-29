// 5. The month on top. The calendar is the screen and the chosen day opens beneath it. To change a day, pick the workout
// up and tap where it goes. New here: "I'm away", which swaps that day for a workout without equipment.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { clock, dayName, fullName, TODAY } from './data';
import { Btn, Chip, Enter, Fill, IconBtn, k, Leave, LengthChips, LogBtn, LogSteps, Month, Note, Row, SetsAcross, T, useEnv, useSnack, useWork, WeekRow } from './kit';
import { list, useLead } from './lead';
import { c, gutter, r } from './look';
import { Felt, Figure, MoveLine, Screen, Scroll, useFinish } from './parts';
import { useToday } from './state';

const drawer = { flex: 1, backgroundColor: c.quiet, borderTopLeftRadius: r.big, borderTopRightRadius: r.big, overflow: 'hidden' } as const;
export function V5() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Cal />; }

function Cal() {
  const { s, act, day, moves } = useToday(), { short, scale } = useEnv(), open = s.view === 'preview', lead = useLead(open), [moving, setMoving] = useState(false), workout = lead.kind === 'workout' || lead.kind === 'later';
  useEffect(() => { if (!workout) setMoving(false); }, [workout]);
  const pick = (date: number) => { if (!moving) { act({ type: 'select', date }); return; } setMoving(false); if (date !== day.date) act({ type: 'move', from: day.date, to: date }); };
  return (
    <Screen>
      <Row style={{ paddingHorizontal: gutter, minHeight: 44, justifyContent: 'space-between' }}>{moving ? <><T strong v="lead" live style={k.shrink}>Tap the new day</T><Btn testID="lt3-cancel-move" tone="text" onPress={() => setMoving(false)}>Keep it here</Btn></> : <><T strong v="lead">October</T>{day.date !== TODAY ? <Btn testID="lt3-today" tone="text" onPress={() => act({ type: 'select', date: TODAY })}>Go to today</Btn> : null}</>}</Row>
      {open ? <WeekRow style={{ paddingHorizontal: 10, paddingBottom: 8 }} /> : <Month from={short ? 5 : 1} high={short ? 44 : 52} onPick={pick} style={{ paddingHorizontal: 10, paddingBottom: 10 }} />}
      <Enter key={open ? 'open' : 'closed'} y={open ? 120 : 0} style={drawer}>
        <Scroll inside={{ padding: 20, paddingBottom: 8, gap: 6 }}>
          <Row style={{ alignItems: 'flex-start' }}><View style={k.fill}><T soft v="small">{day.date === TODAY || day.date === TODAY + 1 || day.date === TODAY - 1 ? dayName(day.date) : `${fullName(day.date)} ${day.date}`}</T><T v={open || !short ? 'title' : 'head'} display header>{lead.title}</T></View>{open ? <IconBtn testID="lt3-shrink" tone="white" icon="chevron-down" label="Show the month" onPress={() => act({ type: 'back' })} /> : null}</Row>
          <T soft>{lead.line}</T><Note at={['day', 'time', 'length', 'body']} />
          {open && workout ? <View style={{ gap: 14, paddingTop: 6 }}><View>{moves.map((m) => <MoveLine key={m.id} m={m} length={day.length} />)}</View><LengthChips panel /></View> : null}
          {workout && !open && !short ? <T>{list(moves)}</T> : null}
          {workout && !moving ? <Row gap={8} wrap style={{ paddingTop: 4 }}><Chip testID="lt3-move" onPress={() => { act({ type: 'back' }); setMoving(true); }} style={{ backgroundColor: c.paper }}>Move it</Chip><Chip testID="lt3-away" on={day.away} label="I’m away: use no equipment" onPress={() => act({ type: 'away' })} style={day.away ? undefined : { backgroundColor: c.paper }}>I’m away</Chip>{scale < 1.3 || open ? <Chip testID="lt3-rest" onPress={() => act({ type: 'rest-day' })} style={{ backgroundColor: c.paper }}>Rest</Chip> : null}</Row> : null}
          {!workout ? <Row wrap gap={22}>{lead.others.filter((o) => o.id !== 'snack').map((o) => <Btn key={o.id} testID={`lt3-${o.id}`} tone="text" onPress={o.run}>{o.label}</Btn>)}</Row> : null}
        </Scroll>
        <Row gap={8} style={{ paddingHorizontal: 16, paddingBottom: 10 }}>{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run} style={k.fill}>{lead.main.label}</Btn> : null}{day.date === TODAY && lead.main?.id !== 'snack' ? <Btn testID="lt3-snack" tone="white" label="Start a 4-minute snack" onPress={() => act({ type: 'snack' })} style={lead.main ? undefined : k.fill}>{lead.main ? 'Snack' : '4-minute snack'}</Btn> : null}</Row>
      </Enter>
    </Screen>
  );
}
function Work() {
  const w = useWork(), { top, bottom, short, big } = useEnv(), [all, setAll] = useState(false); if (!w) return null; const { x, m, act } = w;
  return (
    <Screen flush style={{ paddingBottom: 0 }}>
      <View style={{ flex: 1, paddingTop: top }}>
        <Row style={{ paddingHorizontal: 14 }} gap={8}><Leave /><Fill><T soft center>{clock(x.seconds)}</T></Fill><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
        {all ? <Scroll inside={{ paddingHorizontal: gutter }}>{x.moves.map((o, i) => <Btn key={o.id} testID={`lt3-go-${o.id}`} tone="text" onPress={() => { act({ type: 'go', move: i }); setAll(false); }} style={{ justifyContent: 'flex-start' }}>{`${o.name}, ${x.logged.filter((l) => l.move === i).length} of ${o.sets[x.length]}`}</Btn>)}</Scroll>
          : <><View style={{ paddingHorizontal: gutter }}><T v="title" display header center>{m.name}</T><T v="lead" center>{m.cue}</T><T soft center>{w.aim}</T></View><Figure move={m.id} style={k.fill} /></>}
      </View>
      <View style={{ ...drawer, flex: undefined, padding: 18, paddingTop: 10, paddingBottom: bottom, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}><T strong v="lead" live style={k.shrink}>{w.line}</T><Btn testID="lt3-list" tone="text" onPress={() => setAll(!all)}>{all ? 'Hide the list' : `Movement ${x.move + 1} of ${x.moves.length}`}</Btn></Row>{short || big ? null : <SetsAcross panel />}<Row gap={12} style={{ backgroundColor: c.paper, borderRadius: r.full, padding: 5 }}><LogSteps only="reps" /></Row><Row gap={12} style={{ backgroundColor: c.paper, borderRadius: r.full, padding: 5 }}><LogSteps only="kg" /></Row><LogBtn /><Note at="set" keep />
      </View>
    </Screen>
  );
}
function Snack() {
  const n = useSnack(), { bottom } = useEnv(); if (!n) return null;
  return <Screen style={{ paddingBottom: 0 }}><Row style={{ paddingHorizontal: 14 }}><IconBtn testID="lt3-snack-stop" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /><Fill><T center soft>{`${n.part + 1} of ${n.total}`}</T></Fill><View style={{ width: 48 }} /></Row><Figure move={n.move.id} style={{ flex: 1 }} />
    <View style={{ ...drawer, flex: undefined, padding: 20, paddingBottom: bottom, gap: 6 }}><T v="title" display header center>{n.move.name}</T><T v="lead" center>{n.move.cue}</T><T v="title" center>{clock(n.left)}</T><Row style={{ marginTop: 6 }}><Btn testID="lt3-snack-pause" tone="white" style={k.fill} onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn><Btn testID="lt3-snack-next" style={k.fill} onPress={n.next}>{n.last ? 'Finish' : 'Next'}</Btn></Row></View></Screen>;
}
function Finish() {
  const f = useFinish(), { bottom, short } = useEnv();
  return <Screen style={{ paddingBottom: 0 }}><Month from={short ? 5 : 1} high={short ? 44 : 52} onPick={f.close} style={{ paddingHorizontal: 10, paddingVertical: 10 }} /><Enter y={80} style={drawer}><Scroll inside={{ padding: 20, gap: 8 }}><T v="title" display header>{f.title}</T><T v="lead">{f.line}</T>{f.sets ? <Felt panel /> : null}<T soft>{f.next}</T></Scroll><View style={{ paddingHorizontal: 16, paddingBottom: bottom }}><Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></View></Enter></Screen>;
}
