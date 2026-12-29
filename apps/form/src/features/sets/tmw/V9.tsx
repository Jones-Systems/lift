// 9. Clinical. Squeezing, done in the open. Pick the workouts, the minutes and the day; every set is ranked, and a line shows
// where the time runs out. The pattern is a cut line under a ranked list, as teams use to plan what fits.
import { useMemo, useState } from 'react';
import { Box, Btn, ClashNotes, Glide, Ico, Often, Page, Pick, Reveal, Shell, T, Tap, TopBar, Undo, useBig, useFrame, useGrow, useTabs, useWeek, Words } from './kit';
import { ahead, apply, bestDay, canRepeat, cap, change, count, dateText, DAYS_LEFT, dayName, dayShort, facts, fitTo, get, mergeParts, minutes, minutesOf, missed, newClashes, onDay, onDayWord, PLAN, setsIn, strengthOn, title, TODAY, WEEK, when, type Change, type Heard, type Item, type Part, type Plan } from './week';
import { css, S } from './tokens';

const STEP = 5, LEAST = 15;
type Build = { ids: readonly string[]; mins: number; day: number; /** What happens to a workout already on that day. */ clash: 'trade' | 'both'; /** Where the sets that don't fit go. */ rest: number | null };
const whole = (plan: Plan, ids: readonly string[]): Part[] => ids.map((id) => get(plan, id).parts).reduce<Part[]>((all, parts) => (all.length ? mergeParts(all, parts) : [...parts].sort((a, b) => a.rank - b.rank)), []);

function changesFor(plan: Plan, b: Build): Change[] {
  if (!b.ids.length) return [];
  const [first, ...more] = b.ids, it = get(plan, first), there = strengthOn(plan, b.day), full = minutesOf(whole(plan, b.ids)), out: Change[] = [];
  if (there && !b.ids.includes(there.id)) out.push(b.clash === 'trade' && it.status === 'planned' ? { do: 'trade', a: it.day!, b: b.day } : { do: 'move', id: first, to: b.day });
  else if (it.day !== b.day || it.status === 'missed') out.push({ do: 'move', id: first, to: b.day });
  for (const id of more) out.push({ do: 'join', id, into: first, day: b.day, mins: b.mins });
  if (!more.length && b.mins < full) out.push({ do: 'short', id: first, mins: b.mins });
  return out;
}

/** The sets of one movement: filled ones are in, open ones are out. */
function Sets({ part }: { part: Part }) {
  const { look } = useFrame();
  return <Box row gap={5}>{Array.from({ length: part.most }, (_, i) => <Box key={i} w={16} h={16} rad={5} bg={i < part.sets ? look.accent : undefined} line={i < part.sets ? undefined : look.gone} />)}</Box>;
}

export default function V9({ state }: { state: string | null }) {
  const { look, small } = useFrame(), big = useBig(), grow = useGrow(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'changed' ? apply(PLAN, [{ do: 'join', id: 'full-0', into: 'lower-0', day: 4, mins: 45 }]) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Two workouts are one on Friday, about 45 minutes.', ids: ['lower-0'], day: 4 } : null, begin ? PLAN : undefined), { plan } = week;
  const both: Build = { ids: ['lower-0', 'full-0'], mins: 45, day: 4, clash: 'trade', rest: null };
  const [build, setBuild] = useState<Build | null>(['squeeze', 'every'].includes(state ?? '') ? both : state === 'choose' ? { ids: ['lower-0'], mins: 30, day: TODAY, clash: 'trade', rest: null } : state === 'missed' ? { ids: ['upper-0'], mins: 35, day: bestDay(PLAN, 'upper-0'), clash: 'both', rest: null } : state === 'clash' ? { ids: ['lower-0'], mins: 40, day: 3, clash: 'trade', rest: null } : null), [every, setEvery] = useState(state === 'every');

  const choices = [...(missed(plan) ? [missed(plan)!] : []), ...ahead(plan).filter((i) => i.day! < WEEK)], all = build ? whole(plan, build.ids) : [], full = all.length ? minutesOf(all) : 0;
  const cut = build ? (build.mins >= full ? all : fitTo(all, build.mins)) : [], kept = cut.filter((p) => p.sets), out = cut.filter((p) => p.sets < p.most);
  const changes = useMemo(() => (build ? changesFor(plan, build) : []), [build, plan]), after = useMemo(() => apply(plan, changes), [plan, changes]), there = build ? strengthOn(plan, build.day) : undefined, taken = !!there && !!build && !build.ids.includes(there.id);
  const set = (more: Partial<Build>) => build && setBuild({ ...build, ...more });
  const start = (ids: readonly string[], more: Partial<Build> = {}) => { const parts = whole(plan, ids), it = get(plan, ids[0]); setBuild({ ids, mins: minutesOf(parts), day: it.status === 'missed' ? bestDay(plan, it.id) : it.day!, clash: 'trade', rest: null, ...more }); setEvery(false); };
  const toggle = (id: string) => { if (!build) return; const ids = build.ids.includes(id) ? build.ids.filter((x) => x !== id) : [...build.ids, id]; if (!ids.length) return; const sorted = choices.filter((c) => ids.includes(c.id)).map((c) => c.id), most = minutesOf(whole(plan, sorted)); setBuild({ ...build, ids: sorted, mins: ids.length > 1 ? Math.min(45, most) : most, day: ids.length > 1 ? Math.max(...sorted.map((x) => get(plan, x).day!).filter((d) => d >= TODAY), TODAY) : build.day }); };
  const save = () => {
    if (!build) return; const name = build.ids.length > 1 ? count(build.ids.length, 'workout') : title(get(plan, build.ids[0]));
    week.make(changes, { text: `${build.ids.length > 1 ? `${name.replace('2', 'Two').replace('3', 'Three')} are one ${onDayWord(build.day)}` : `${name} is ${onDayWord(build.day)}`}, about ${minutesOf(cut)} minutes.${every && canRepeat(changes) ? ' Every week.' : ''}`, ids: [build.ids[0]], day: build.day }, every); setBuild(null);
  };
  const leave = () => { if (!build) return; week.make(build.ids.map((id): Change => ({ do: 'leave', id })), { text: `${build.ids.map((id) => title(get(plan, id))).join(' and ')} left out this week.`, ids: [], day: TODAY }); setBuild(null); };
  const frees = build ? build.ids.map((id) => get(plan, id)).filter((i) => i.status === 'planned' && i.day !== build.day && !strengthOn(after, i.day!)).map((i) => i.day!) : [];

  const cover = build ? (
    <Page testID="v9-build" head={<TopBar onBack={() => setBuild(null)} right={<Tap testID="v9-leave" label="Leave it out this week" onPress={leave} mid middle><T r="smallStrong" c="soft">Skip</T></Tap>} />} foot={<>{canRepeat(changes) && !build.ids.includes('upper-0') ? <Often every={every} onChange={setEvery} /> : null}<Btn testID="v9-save" off={!changes.length} label={`Save for ${build.day === TODAY ? 'today' : build.day === TODAY + 1 ? 'tomorrow' : dayName(build.day)}`} onPress={save} /></>}>
      <Box row={!big} gap={8}>{choices.map((i) => <Pick key={i.id} f={big ? undefined : 1} role="checkbox" testID={`v9-pick-${i.id}`} label={title(i)} note={i.status === 'missed' ? 'Not done' : i.day === TODAY ? 'Today' : dayName(i.day!)} on={build.ids.includes(i.id)} onPress={() => toggle(i.id)} />)}</Box>
      <Box row mid spread mt={small ? 8 : 14}>
        <Tap testID="v9-less" label="5 minutes less" off={build.mins <= LEAST} onPress={() => set({ mins: Math.max(LEAST, Math.min(build.mins, full) - STEP) })} w={56} h={56} rad={18} bg={look.mist} mid middle><Ico name="minus" size={24} /></Tap>
        <Box mid live testID="v9-minutes"><Box row end gap={6}><T r="number">{String(Math.min(build.mins, full))}</T><Box pb={7}><T c="soft">minutes</T></Box></Box><T r="small" c="soft">{build.mins >= full ? 'everything fits' : `all of it takes about ${full}`}</T></Box>
        <Tap testID="v9-more" label="5 minutes more" off={build.mins >= full} onPress={() => set({ mins: Math.min(full, build.mins + STEP) })} w={56} h={56} rad={18} bg={look.mist} mid middle style={build.mins >= full ? css.faded : null}><Ico name="plus" size={24} /></Tap>
      </Box>
      <Box row gap={6} mt={12}>{DAYS_LEFT.map((d) => <Pick key={d} f={1} testID={`v9-day-${d}`} label={dayShort(d)} on={build.day === d} onPress={() => set({ day: d })} />)}</Box>
      {taken ? <Reveal><Box mt={10} gap={8}><T r="small">{`${title(there!)} is already ${onDayWord(build.day)}.`}</T><Box row wrap gap={8}>{get(plan, build.ids[0]).status === 'planned' && build.ids.length === 1 ? <Pick testID="v9-trade" label="Trade days" on={build.clash === 'trade'} onPress={() => set({ clash: 'trade' })} /> : null}<Pick testID="v9-both" label="Do both" on={build.clash === 'both' || get(plan, build.ids[0]).status !== 'planned' || build.ids.length > 1} onPress={() => set({ clash: 'both' })} /><Pick role="button" label="Make them one" on={false} onPress={() => toggle(there!.id)} /></Box></Box></Reveal> : null}
      <Box mt={14} testID="v9-list">
        {kept.map((p) => <Glide key={p.key}><Box row mid gap={12} minH={36} label={`${p.name}, ${p.sets} of ${p.most} sets`}><T r="strong" flex>{p.name}</T><T r="small" c="soft">{`${p.reps}`}</T><Sets part={p} /></Box></Glide>)}
        <Glide><Box row mid gap={10} my={6} testID="v9-line"><Box f={1} h={2} rad={1} bg={look.ink} /><T r="smallStrong">{out.length ? `${build.mins} minutes` : 'Nothing left out'}</T><Box f={1} h={2} rad={1} bg={look.ink} /></Box></Glide>
        {out.map((p) => <Glide key={`out-${p.key}`}><Box row mid gap={12} minH={34}><T r="small" c="soft" flex>{p.name}</T><T r="small" c="soft">{p.sets ? `${count(p.most - p.sets, 'set')} left out` : 'left out'}</T></Box></Glide>)}
      </Box>
      <Box mt={8} gap={10} live>
        {frees.length ? <T r="small" c="soft">{`${cap(frees.map((d) => (d === TODAY ? 'today' : dayName(d))).join(' and '))} becomes free. ${facts(after).end === facts(plan).end ? `The plan still ends on ${dateText(facts(plan).end)}.` : ''}`}</T> : null}
        <ClashNotes clashes={newClashes(plan, after)} />
      </Box>
    </Page>
  ) : undefined;

  const today = strengthOn(plan, TODAY), f = facts(plan);
  const line = (d: number) => {
    const here = onDay(plan, d), it: Item | undefined = strengthOn(plan, d);
    return (
      <Box key={d}>
        <Tap testID={`v9-row-${d}`} off={!it} label={`${dayName(d)}, ${it ? `${title(it)}, about ${minutes(it)} minutes, ${setsIn(it.parts)} sets. Fit it differently` : here.length ? 'Walk' : 'free'}`} onPress={() => it && start([it.id])} row mid gap={12} minH={it ? 66 : 44} px={12} mx={-12} rad={look.small} bg={d === TODAY && it ? look.panel : undefined}>
          <Box w={48 * grow}><T r="smallStrong" c={d === TODAY ? 'accent' : 'soft'}>{d === TODAY ? 'Today' : dayShort(d)}</T></Box>
          <Box f={1} gap={5}><T r={it ? 'strong' : 'small'} c={here.length ? 'ink' : 'gone'}>{it ? title(it) : here.length ? 'Walk' : 'Free'}</T>{it && !big ? <Box row gap={3}>{Array.from({ length: setsIn(it.parts) }, (_, i) => <Box key={i} w={9} h={9} rad={3} bg={look.accent} />)}</Box> : null}</Box>
          {it ? <Box mid><T r="figure">{String(minutes(it))}</T><T r="mark" c="soft">min</T></Box> : null}
        </Tap>
        {week.note?.day === d ? <Box my={6}><Undo week={week} /></Box> : null}
      </Box>
    );
  };
  const home = (
    <Page testID="v9-home" foot={plan.backOn ? <Btn label="Come back today" testID="v9-return" onPress={() => week.put(PLAN, { text: 'Your week is back as it was.', ids: [], day: TODAY })} /> : choices.length > 1 ? <Btn testID="v9-start" label="Make two into one" onPress={() => start(ahead(plan).filter((i) => i.day! < WEEK).length > 1 ? ahead(plan).filter((i) => i.day! < WEEK).slice(0, 2).map((i) => i.id) : choices.slice(0, 2).map((i) => i.id), { mins: 45, day: choices[choices.length - 1].day! < TODAY ? TODAY : choices[choices.length - 1].day! })} /> : undefined}>
      <T r="title">{plan.backOn ? `Paused until ${dateText(plan.backOn)}` : 'This week'}</T>
      <Box row={!big} gap={big ? S.totalGap : 24} mt={8} mb={12}>{[[f.workouts, 'workouts left'], [f.minutes, 'minutes'], [f.sets, 'sets']].map(([n, word]) => <Box key={word} row={big} mid={big} gap={big ? S.listGap : undefined}><T r="head" style={{ fontVariant: ['tabular-nums'] }}>{String(n)}</T><T r="small" c="soft">{word}</T></Box>)}</Box>
      {DAYS_LEFT.map(line)}
      {missed(plan) ? <Box mt={8}><T r="small" c="soft">Monday’s upper body wasn’t done.</T><Box row gap={14}><Words testID="v9-missed" label="Fit it in" onPress={() => start([missed(plan)!.id])} /><Words c="soft" testID="v9-let" label="Let it go" onPress={() => week.put(change(plan, { do: 'leave', id: missed(plan)!.id }), { text: 'Monday’s upper body is let go.', ids: [], day: TODAY })} /></Box></Box> : null}
      {!plan.backOn && today ? <Box row wrap gap={8} mt={8}><Pick role="button" testID="v9-20" label="Only 20 minutes today" on={false} onPress={() => start([today.id], { mins: 20 })} />{plan.lighter.length ? null : <Pick role="button" testID="v9-lighter" label="Lighter week" on={false} onPress={() => week.make([{ do: 'lighter', week: 0 }], { text: 'One set less of each movement this week.', ids: [], day: TODAY })} />}<Pick role="button" testID="v9-pause" label="Pause a week" on={false} onPress={() => week.make([{ do: 'pause', weeks: 1 }], { text: `Nothing until ${when(WEEK)}.`, ids: [], day: TODAY })} /></Box> : null}
    </Page>
  );
  const onAsk = (heard: Heard) => { go.setTab('plan'); const gone = missed(plan), first = ahead(plan)[0]; if (heard === 'missed' && gone) start([gone.id]); else if (heard === 'night') start([first.id], { mins: 20 }); else if (heard === 'swap') start([first.id], { day: ahead(plan)[1].day! }); else start([first.id], { day: first.day! + 1 }); };
  return <Shell go={go} week={week} pages={{ plan: home }} cover={cover} onAsk={onAsk} />;
}
