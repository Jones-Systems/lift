// 10. Clinical. Two columns: the usual week and this one. A change is simply a difference between them, and each difference can
// be put back on its own or become the usual. The app suggests a repair as one more difference, like tracked changes in a
// shared document.
import { useMemo, useState } from 'react';
import { Box, Btn, ClashNotes, Glide, Ico, Page, Pick, Reveal, Shell, shorterText, T, Tap, Undo, useBig, useFrame, useGrow, useTabs, useWeek, Words } from './kit';
import { ahead, apply, bestDay, cap, change, count, dateText, dayName, dayShort, facts, get, isStrength, leftOut, makeUsual, minutes, missed, newClashes, onDay, PLAN, repair, restore, shortTitle, strengthOn, THIS_WEEK, title, TODAY, WEEK, weekday, type Change, type Heard, type Item, type Plan, type WorkoutId } from './week';

type Option = { id: string; label: string; changes: Change[]; note: string };
const USUAL_IDS = ['upper', 'lower', 'full'] as const;

/** What differs from the usual week, in the words a list can use. */
function differences(plan: Plan, week: number): { item: Item; text: string; asUsual: Change[] | null }[] {
  return plan.items.filter((i) => isStrength(i) && Math.floor(i.home / WEEK) === week).flatMap((i) => {
    const id = i.id.split('-')[0] as WorkoutId, usual = plan.usual[id];
    if (i.status === 'left') return [{ item: i, text: `${title(i)}: ${dayShort(usual)} to left out`, asUsual: null }];
    if (i.status === 'joined') return [];
    if (i.workouts.length > 1) return [{ item: i, text: `${title(i)} in one, ${dayShort(i.day!)}`, asUsual: null }];
    if (i.status === 'planned' && i.day !== null && (weekday(i.day) !== usual || Math.floor(i.day / WEEK) !== week)) return [{ item: i, text: `${title(i)}: ${dayShort(usual)} to ${dayShort(i.day)}${i.day >= (week + 1) * WEEK ? `, ${dateText(i.day)}` : ''}`, asUsual: i.day < (week + 1) * WEEK ? [{ do: 'move', id: i.id, to: i.day }] : null }];
    if (i.status === 'planned' && leftOut(i.parts).length) return [{ item: i, text: `${title(i)}: shorter, ${minutes(i)} min`, asUsual: null }];
    return [];
  });
}

export default function V10({ state }: { state: string | null }) {
  const { look } = useFrame(), big = useBig(), grow = useGrow(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'changed' || state === 'every' ? apply(PLAN, [{ do: 'move', id: 'lower-0', to: 3 }, { do: 'move', id: 'full-0', to: 5 }]) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Saved. This week differs in two places.', ids: ['lower-0'] } : null, begin ? PLAN : undefined), { plan } = week;
  const [open, setOpen] = useState<number | null>(state === 'choose' || state === 'clash' || state === 'squeeze' ? TODAY : null), [picked, setPicked] = useState<string | null>(state === 'clash' ? 'to-3' : state === 'squeeze' ? 'join' : state === 'missed' ? 'suggest' : null), [asked, setAsked] = useState(true), [which, setWhich] = useState(0);
  const gone = missed(plan), at = which * WEEK, days = THIS_WEEK.map((d) => d + at), opened = open === null ? undefined : open < TODAY ? gone : strengthOn(plan, open);

  const options = useMemo<Option[]>(() => {
    const it = opened; if (!it) return [];
    const other = ahead(plan).find((i) => i.id !== it.id && Math.floor(i.day! / WEEK) === Math.floor(it.day! / WEEK) && i.day! >= TODAY), name = title(it), base = Math.floor(it.day! / WEEK) * WEEK;
    const free = THIS_WEEK.map((d) => d + base).filter((d) => d >= TODAY && d !== it.day && !strengthOn(plan, d));
    return [
      ...free.map((d): Option => ({ id: `to-${d}`, label: dayShort(d), changes: [{ do: 'move', id: it.id, to: d }], note: `${name} is now on ${dayName(d)}.` })),
      ...(other && it.status === 'planned' ? [{ id: 'trade', label: `Trade with ${dayShort(other.day!)}`, changes: [{ do: 'trade', a: it.day!, b: other.day! } as Change], note: `${name} and ${title(other).toLowerCase()} traded days.` }] : []),
      ...(other ? [{ id: 'join', label: `Into ${dayShort(other.day!)}`, changes: [{ do: 'join', id: it.id, into: other.id, day: other.day!, mins: 45 } as Change], note: `Two workouts are one on ${dayName(other.day!)}.` }] : []),
      ...(it.status === 'planned' ? [{ id: 'short', label: '20 min', changes: [{ do: 'short', id: it.id, mins: 20 } as Change], note: `${name} is shorter.` }] : []),
      { id: 'leave', label: 'Leave out', changes: [{ do: 'leave', id: it.id }], note: `${name} is left out.` },
    ];
  }, [opened, plan]);
  const fix = gone ? repair(plan, gone.id) : [], back = gone ? bestDay(plan, gone.id) : 0, suggestion: Option | null = gone && asked ? { id: 'suggest', label: '', changes: fix, note: `Upper body is back, on ${dayName(back)}.` } : null;
  const chosen = picked === 'suggest' ? suggestion : options.find((o) => o.id === picked) ?? null, after = useMemo(() => (chosen ? apply(plan, chosen.changes) : plan), [plan, chosen]), f = facts(after), was = facts(plan), diffs = differences(after, which);
  const joined = chosen?.id === 'join' ? after.items.find((i) => i.workouts.length > 1 && i.status === 'planned') : chosen?.id === 'short' ? get(after, opened!.id) : undefined;
  const save = () => { if (!chosen) return; const id = chosen.changes[0].do === 'join' ? chosen.changes[0].into : 'id' in chosen.changes[0] ? chosen.changes[0].id : opened?.id ?? ''; week.make(chosen.changes, { text: chosen.note, ids: [id] }); setPicked(null); setOpen(null); };
  const moves = diffs.flatMap((d) => d.asUsual ?? []), usualNow = () => week.put(makeUsual(plan, moves), { text: 'This is the usual week from now on.', ids: [] });

  const cell = (text: string, kind: 'usual' | 'same' | 'new' | 'gone' | 'rest', extra?: string) => <Box f={1} px={kind === 'new' || kind === 'gone' ? 10 : 0} py={6} rad={look.small} bg={kind === 'new' ? look.pale : kind === 'gone' ? look.mist : undefined} middle><T r={kind === 'rest' ? 'small' : 'smallStrong'} c={kind === 'usual' ? 'soft' : kind === 'gone' || kind === 'rest' ? 'gone' : 'ink'} strike={kind === 'gone'}>{text}</T>{extra ? <T r="mark" c="soft">{extra}</T> : null}</Box>;
  const row = (d: number) => {
    const usual = USUAL_IDS.find((w) => plan.usual[w] === weekday(d)), here = onDay(after, d), it = here.find(isStrength), notDone = after.items.find((i) => i.day === d && i.status === 'missed'), usualText = usual ? { upper: 'Upper body', lower: 'Lower body', full: 'Full body' }[usual] : weekday(d) === 5 || (weekday(d) === 1 && which === 0) ? 'Walk' : 'Rest';
    const same = it ? it.workouts.length === 1 && it.workouts[0] === usual && !leftOut(it.parts).length : !usual, can = d < TODAY ? !!gone && gone.day === d : !!strengthOn(plan, d), isOpen = open === d, isNew = !!it && !same;
    return (
      <Glide key={d}>
        <Box rad={look.radius} bg={isOpen ? look.faint : undefined} mx={-10} px={10} pb={isOpen ? 12 : 0}>
          <Tap testID={`v10-day-${d}`} off={!can} open={can ? isOpen : undefined} onPress={() => { setOpen(isOpen ? null : d); setPicked(null); }} label={`${dayName(d)}. Usually ${usualText}. This week ${it ? title(it) : notDone ? `${title(notDone)}, not done` : here.length ? 'Walk' : usual ? 'nothing' : 'rest'}`} row mid gap={10} minH={50}>
            <Box w={40 * grow}><T r="smallStrong" c={d === TODAY ? 'accent' : 'soft'}>{dayShort(d)}</T></Box>
            {cell(usualText, usual ? 'usual' : 'rest')}
            {it ? cell(it.workouts.length > 1 ? shortTitle(it) : title(it), isNew ? 'new' : 'same', isNew ? `${minutes(it)} min${here.length > 1 ? ', and a walk' : ''}` : here.length > 1 ? 'and a walk' : undefined) : notDone ? cell(title(notDone), 'rest', 'not done') : usual ? cell(title({ ...PLAN.items[0], workouts: [usual] }), 'gone') : cell(here.length ? 'Walk' : 'Rest', here.length ? 'same' : 'rest')}
            <Box w={18}>{can ? <Ico name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} c="soft" /> : null}</Box>
          </Tap>
          {isOpen && options.length ? <Reveal><T r="small" c="soft">{`${title(opened!)} this week`}</T><Box row wrap gap={7} mt={6}>{options.map((o) => <Pick key={o.id} testID={`v10-${o.id}`} label={o.label} on={picked === o.id} onPress={() => setPicked(picked === o.id ? null : o.id)} />)}</Box></Reveal> : null}
        </Box>
      </Glide>
    );
  };
  const page = (
    <Page testID="v10-plan" foot={chosen ? (
      <Reveal>
        <Box gap={8}>
          <Box row gap={18} testID="v10-numbers" live>{([['workouts', was.workouts, f.workouts], ['minutes', was.minutes, f.minutes], ['free days', was.rest, f.rest]] as const).map(([name, a, b]) => <Box key={name}><T r="figure">{a === b ? String(b) : `${a} → ${b}`}</T><T r="small" c="soft">{name}</T></Box>)}</Box>
          {joined ? <T r="small">{shorterText(joined)}</T> : null}<ClashNotes clashes={newClashes(plan, after)} />
          <Box row gap={10}><Btn f={1} tone="quiet" label="Put back" testID="v10-back" onPress={() => setPicked(null)} /><Btn f={1.4} label="Save this week" testID="v10-keep" onPress={save} /></Box>
        </Box>
      </Reveal>
    ) : undefined}>
      <T r="title">{plan.backOn ? `Paused until ${dateText(plan.backOn)}` : diffs.length ? `${cap(count(diffs.length, 'difference'))}` : 'Your usual week'}</T>
      <Box row gap={8} mt={10}>{[0, 1].map((w) => <Pick key={w} testID={`v10-week-${w}`} label={w ? 'Next week' : 'This week'} on={which === w} onPress={() => { setWhich(w); setOpen(null); setPicked(null); }} />)}</Box>
      <Box row gap={10} mt={14} mb={2}><Box w={40 * grow} /><Box f={1}><T r="small" c="soft">Usual</T></Box><Box f={1}><T r="small" c="soft">{which ? 'Next week' : 'This week'}</T></Box><Box w={18} /></Box>
      {days.map(row)}
      {week.note && !chosen ? <Box mt={10}><Undo week={week} /></Box> : null}
      {suggestion && which === 0 ? (
        <Box mt={12} p={14} gap={8} rad={look.radius} bg={look.panel} testID="v10-suggestion"><T r="small">{fix.length > 1 ? `Monday’s upper body wasn’t done. It fits on ${dayName(back)} if the next workout waits a day.` : `Monday’s upper body wasn’t done. ${dayName(back)} is free.`}</T><Box row wrap gap={8}><Pick role="button" testID="v10-suggest" label="Show me" on={picked === 'suggest'} onPress={() => { setOpen(null); setPicked(picked === 'suggest' ? null : 'suggest'); }} /><Pick role="button" testID="v10-no" label="Leave it out" on={false} onPress={() => { setPicked(null); week.make([{ do: 'leave', id: gone!.id }], { text: 'Monday’s upper body is left out.', ids: [gone!.id] }); }} /><Pick role="button" label="Not now" on={false} onPress={() => { setPicked(null); setAsked(false); }} /></Box></Box>
      ) : null}
      {diffs.length && !chosen ? (
        <Box mt={16} gap={4} testID="v10-diffs"><T r="lead">What differs</T>
          {diffs.map((d) => <Box key={d.item.id} row={!big} mid={!big} gap={8} minH={48}><T r="small" flex={!big}>{d.text}</T><Box row gap={6}><Words testID={`v10-restore-${d.item.id}`} label="Put back" onPress={() => week.put(restore(plan, d.item.id), { text: `${title({ ...d.item, workouts: [d.item.id.split('-')[0] as WorkoutId] })} is back as usual.`, ids: [d.item.id] })} /></Box></Box>)}
          {which === 0 && moves.length && moves.length === diffs.length ? <Btn small tone="quiet" testID="v10-usual" label="Do this every week" onPress={usualNow} /> : null}
        </Box>
      ) : null}
      {!chosen && which === 0 ? <Box row wrap gap={8} mt={14}>{plan.backOn ? <Pick role="button" testID="v10-return" label="Come back today" on={false} onPress={() => week.put(PLAN, { text: 'Your usual week is back.', ids: [] })} /> : <>{plan.lighter.length ? null : <Pick role="button" testID="v10-lighter" label="Lighter this week" on={false} onPress={() => week.put(change(plan, { do: 'lighter', week: 0 }), { text: 'One set less of each movement this week.', ids: [] })} />}<Pick role="button" testID="v10-pause" label="Pause a week" on={false} onPress={() => week.put(change(plan, { do: 'pause', weeks: 1 }), { text: 'Paused for a week.', ids: [] })} /></>}</Box> : null}
    </Page>
  );
  const onAsk = (heard: Heard) => { go.setTab('plan'); setWhich(0); if (heard === 'missed' && gone) { setAsked(true); setPicked('suggest'); setOpen(null); return; } const first = ahead(plan)[0]; setOpen(first.day!); setPicked(heard === 'swap' ? 'trade' : heard === 'night' ? 'short' : null); };
  return <Shell go={go} week={week} pages={{ plan: page }} onAsk={onAsk} />;
}
