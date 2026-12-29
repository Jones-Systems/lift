// 8. Clinical. The view is the spacing: which days are hard for legs, chest and back, and how much rest lies between them. A
// workout is nudged a day at a time and the numbers answer at once, the way shift planners show the gaps between shifts.
import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { Box, Btn, ClashNotes, Glide, Often, Page, Pick, Reveal, Shell, shorterText, T, Undo, useBig, useFrame, useTabs, useWeek } from './kit';
import { ahead, apply, canRepeat, dateText, dayShort, facts, gaps, get, leastRest, minutes, missed, newClashes, PLAN, strengthOn, title, TODAY, WEEK, type Area, type Change, type Heard, type Item, type Plan } from './week';
import { css, S } from './tokens';

const AREAS: { id: Area; name: string }[] = [{ id: 'legs', name: 'Legs' }, { id: 'chest', name: 'Chest' }, { id: 'back', name: 'Back' }], SPAN = 14, MARK = 26;
type Extra = 'trade' | 'join' | 'short' | 'leave' | 'lighter' | 'pause';

/** The free day that leaves the most rest on both sides, nearest first. */
function mostRest(plan: Plan, id: string): number {
  const score = (d: number) => {
    const next = apply(plan, [{ do: 'move', id, to: d }]), least = AREAS.map((a) => leastRest(next, a.id)).filter((x): x is number => x !== null);
    return Math.min(2, ...least) * 100 + least.reduce((n, x) => n + Math.min(x, 3), 0) - Math.abs(d - (get(plan, id).day ?? TODAY)) * 2;
  };
  return Array.from({ length: 9 }, (_, i) => TODAY + i).filter((d) => !strengthOn(plan, d) || get(plan, id).day === d).sort((a, b) => score(b) - score(a))[0];
}

/** Two weeks across, one lane for each area. A mark is a hard day; the number between two marks is the days of rest. */
function Board({ plan, id }: { plan: Plan; id: string }) {
  const { look, small } = useFrame(), big = useBig(), NAMES = big ? undefined : S.laneName, LANE = small ? S.shortLane : S.lane, [wide, setWide] = useState(0), col = wide / SPAN, mark = Math.min(MARK, col);
  return (
    <Box rad={look.radius} bg={look.panel} py={small ? 10 : 14} px={12}>
      <Box row pl={NAMES}>{Array.from({ length: SPAN }, (_, d) => <Box key={d} f={1} mid><T r="mark" c={d === TODAY ? 'accent' : d < TODAY ? 'gone' : 'soft'}>{dayShort(d).slice(0, 1)}</T></Box>)}</Box>
      {AREAS.map((a) => {
        const marks = gaps(plan, a.id);
        return (
          <Box key={a.id} row={!big} mid={!big} minH={LANE} label={`${a.name}: ${marks.map((m) => `${dayShort(m.day)}, ${dateText(m.day)}${m.rest === null ? '' : `, after ${dayCount(m.rest)} of rest`}`).join('; ') || 'no hard days'}`}>
            <Box w={NAMES}><T r="smallStrong">{a.name}</T></Box>
            <Box f={big ? undefined : 1} h={LANE} onWidth={setWide}>
              <Box style={[css.lane, { top: LANE / 2 - 1 }]} bg={look.mist} />
              <Box style={[css.column, { left: TODAY * col, width: col }]} rad={7} bg={look.pale} />
              {wide ? marks.filter((m) => m.rest !== null && m.rest > 0).map((m) => <Box key={`rest-${m.id}`} mid style={{ position: 'absolute', left: (m.day - m.rest!) * col, width: m.rest! * col, top: (LANE - 20) / 2 }}><T r="mark" c="soft" style={[css.onLane, { backgroundColor: look.panel }]}>{String(m.rest)}</T></Box>) : null}
              {wide ? marks.map((m) => <Glide key={m.id} style={{ position: 'absolute', left: m.day * col + (col - mark) / 2, top: (LANE - MARK) / 2, width: mark, height: MARK, backgroundColor: m.id === id ? look.accent : look.ink, ...css.mark }}>{null}</Glide>) : null}
            </Box>
          </Box>
        );
      })}
      <Box row spread mt={4} pl={NAMES}><T r="mark" c="soft">{dateText(0)}</T><T r="mark" c="soft">days of rest</T><T r="mark" c="soft">{dateText(SPAN - 1)}</T></Box>
    </Box>
  );
}

export default function V8({ state }: { state: string | null }) {
  const { look, small } = useFrame(), big = useBig(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'changed' ? apply(PLAN, [{ do: 'move', id: 'lower-0', to: 6 }]) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Lower body is now on Sun, Jan 17.', ids: ['lower-0'] } : null, begin ? PLAN : undefined), { plan } = week;
  const [id, setId] = useState(state === 'missed' ? 'upper-0' : 'lower-0'), [to, setTo] = useState<number | null>(state === 'choose' ? 6 : state === 'clash' ? 3 : state === 'missed' ? mostRest(PLAN, 'upper-0') : null), [extra, setExtra] = useState<Extra | null>(state === 'squeeze' ? 'join' : state === 'every' ? 'trade' : null), [every, setEvery] = useState(state === 'every');
  const list = [...(missed(plan) ? [missed(plan)!] : []), ...ahead(plan).filter((i) => i.day! < SPAN + WEEK)].slice(0, 6), it: Item = list.find((i) => i.id === id) ?? list[0], next = ahead(plan).find((i) => i.id !== it.id && (it.status === 'missed' || i.day! > it.day!)), at = to ?? it.day!;
  const changes = useMemo<Change[]>(() => {
    switch (extra) {
      case 'trade': return next && it.status === 'planned' ? [{ do: 'trade', a: it.day!, b: next.day! }] : [];
      case 'join': return next ? [{ do: 'join', id: it.id, into: next.id, day: next.day!, mins: 45 }] : [];
      case 'short': return [{ do: 'short', id: it.id, mins: 20 }];
      case 'leave': return [{ do: 'leave', id: it.id }];
      case 'lighter': return [{ do: 'lighter', week: 0 }];
      case 'pause': return [{ do: 'pause', weeks: 1 }];
      default: return to !== null && (to !== it.day || it.status === 'missed') ? [{ do: 'move', id: it.id, to }] : [];
    }
  }, [extra, it, next, to]);
  const after = useMemo(() => apply(plan, changes), [plan, changes]), f = facts(after), was = facts(plan), draft = changes.length > 0;
  const clearDraft = () => { setTo(null); setExtra(null); setEvery(false); }, choose = (x: string) => { setId(x); clearDraft(); };
  const nudge = (by: number) => { setExtra(null); setTo(it.status === 'missed' && to === null ? TODAY : Math.max(TODAY, Math.min(SPAN - 1, at + by))); };
  const joined = extra === 'join' && next ? get(after, next.id) : extra === 'short' ? get(after, it.id) : null;
  const rows: { name: string; a: string; b: string }[] = [
    ...AREAS.map((a) => ({ name: `Least rest, ${a.name.toLowerCase()}`, a: dayCount(leastRest(plan, a.id)), b: dayCount(leastRest(after, a.id)) })).filter((r, i) => i === 0 || r.a !== r.b),
    { name: 'Workouts left this week', a: String(was.workouts), b: String(f.workouts) }, { name: 'Minutes left this week', a: String(was.minutes), b: String(f.minutes) }, { name: 'Plan ends', a: dateText(was.end), b: dateText(f.end) },
  ];
  const keep = () => {
    const now = get(after, it.id), text = extra === 'trade' ? 'The two traded days.' : extra === 'join' ? `Two workouts are one on ${dayShort(next!.day!)}, about ${minutes(joined!)} min.` : extra === 'short' ? `${title(it)} is about ${minutes(joined!)} min.` : extra === 'leave' ? `${title(it)} is left out.` : extra === 'lighter' ? 'One set less of each movement this week.' : extra === 'pause' ? `Paused until ${dateText(after.backOn!)}.` : `${title(it)} is now on ${dayShort(now.day!)}, ${dateText(now.day!)}.`;
    week.make(changes, { text: text + (every && canRepeat(changes) ? ' Every week.' : ''), ids: [it.id] }, every); clearDraft();
  };
  const extras: [Extra, string][] = [...(it.status === 'planned' && next ? [['trade', `Trade with ${dayShort(next.day!)}`] as [Extra, string]] : []), ...(next ? [['join', `Join with ${dayShort(next.day!)}`] as [Extra, string]] : []), ['short', '20 minutes'], ['leave', 'Leave out'], ['lighter', 'Lighter week'], ['pause', 'Pause a week']];
  const often = draft && canRepeat(changes) && it.status === 'planned' ? <Often every={every} onChange={setEvery} /> : null;
  const page = (
    <Page testID="v8-plan" foot={draft ? <Reveal><Box gap={10}>{small ? null : often}<Box row gap={10}><Btn f={1} tone="quiet" label="Put back" testID="v8-back" onPress={clearDraft} /><Btn f={1.4} label="Save" testID="v8-keep" onPress={keep} /></Box></Box></Reveal> : undefined}>
      <Box mb={10}><T r="title">Spacing</T>{small && !plan.backOn ? null : <T r="small" c="soft">{plan.backOn ? `Paused until ${dateText(plan.backOn)}` : 'Hard days and the rest between them'}</T>}</Box>
      <Board plan={after} id={extra === 'join' && next ? next.id : it.id} />
      {week.note && !draft ? <Box mt={10}><Undo week={week} /></Box> : null}
      <Box mx={-look.gutter} mt={12}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[css.side, { paddingHorizontal: look.gutter }]}>{list.map((i) => <Pick key={i.id} testID={`v8-pick-${i.id}`} label={title(i)} note={i.status === 'missed' ? 'Mon, not done' : i.day === TODAY ? 'Today' : `${dayShort(i.day!)}, ${dateText(i.day!)}`} on={i.id === it.id} onPress={() => choose(i.id)} />)}</ScrollView>
      </Box>
      <Box row={!big} gap={8} mt={10}><Btn f={big ? undefined : 1} tone="paper" icon="chevron-left" label="Day earlier" testID="v8-earlier" off={it.status === 'planned' && at <= TODAY} onPress={() => nudge(-1)} /><Btn f={big ? undefined : 1} tone="paper" icon="chevron-right" label="Day later" testID="v8-later" onPress={() => nudge(1)} /></Box>
      {draft ? <Box mt={10} gap={8}>{joined ? <T r="small">{shorterText(joined)}</T> : null}<ClashNotes clashes={newClashes(plan, after)} /></Box> : null}
      <Box mt={8} testID="v8-numbers" live>
        {rows.map((r) => <Box key={r.name} row mid minH={34} gap={8}><T r="small" flex c="soft">{r.name}</T>{r.a !== r.b ? <T r="small" c="gone">{`${r.a}  →`}</T> : null}<T r="smallStrong" c={r.a !== r.b ? 'accent' : 'ink'} style={{ fontVariant: ['tabular-nums'] }}>{r.b}</T></Box>)}
      </Box>
      {small && often ? <Box mt={8}>{often}</Box> : null}
      <Box row wrap gap={8} mt={10}><Pick role="button" testID="v8-best" label="Most rest" on={false} onPress={() => { setExtra(null); setTo(mostRest(plan, it.id)); }} />{extras.map(([x, label]) => <Pick key={x} testID={`v8-${x}`} label={label} on={extra === x} onPress={() => { setTo(null); setExtra(extra === x ? null : x); }} />)}</Box>
      <Box mt={12}><T r="small" c="soft">A mark is a day with three sets or more for that area. Rest is counted in whole days, from your plan only.</T></Box>
    </Page>
  );
  const onAsk = (heard: Heard) => {
    go.setTab('plan'); const gone = missed(plan); clearDraft();
    if (heard === 'missed' && gone) { setId(gone.id); setTo(mostRest(plan, gone.id)); return; }
    const first = ahead(plan)[0]; setId(first.id); if (heard === 'swap') setExtra('trade'); else if (heard === 'night') setExtra('short'); else if (heard === 'away') setExtra('pause'); else setTo(first.day! + 1);
  };
  return <Shell go={go} week={week} pages={{ plan: page }} onAsk={onAsk} />;
}
const dayCount = (n: number | null) => (n === null ? 'one hard day' : n === 1 ? '1 day' : `${n} days`);
