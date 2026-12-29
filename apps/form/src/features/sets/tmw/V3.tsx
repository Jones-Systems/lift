// 3. Standard. The plan is a running order, and days follow from it. A workout that didn't happen is simply still next. The
// one question is what happens to everything behind it: wait, catch up, or leave it out. Like a "play next" queue.
import { useMemo, useState } from 'react';
import { Box, Btn, ClashNotes, Glide, Ico, Often, Page, Pick, Reveal, Shell, shorterText, Strip, T, Tap, Undo, useBig, useFrame, useTabs, useWeek } from './kit';
import { ahead, apply, bestDay, canRepeat, dateNumber, dateText, dayName, dayShort, facts, get, lastDay, minutes, missed, newClashes, PLAN, title, TODAY, wait, WEEK, when, type Change, type Heard, type Item, type Plan } from './week';

type How = 'wait' | 'catch' | 'out' | 'sooner' | 'later' | 'join' | number;
type Draft = { id: string; how: How };
const SHOWN = 6;

function changesFor(plan: Plan, { id, how }: Draft): Change[] {
  const all = ahead(plan), it = get(plan, id), at = all.findIndex((i) => i.id === id), next = at < 0 ? all[0] : all[at + 1], prev = all[at - 1];
  if (typeof how === 'number') return [{ do: 'move', id, to: how }];
  switch (how) {
    case 'wait': return wait(plan, id);
    case 'catch': return [{ do: 'move', id, to: it.status === 'missed' ? bestDay(plan, id) : it.day! + 1 }];
    case 'out': return [{ do: 'leave', id }];
    case 'sooner': return prev ? [{ do: 'trade', a: prev.day!, b: it.day! }] : [];
    case 'later': return next ? [{ do: 'trade', a: it.day!, b: next.day! }] : [];
    case 'join': return next ? [{ do: 'join', id, into: next.id, day: next.day!, mins: 45 }] : [];
  }
}
function effect(plan: Plan, after: Plan, { id, how }: Draft): string {
  const it = get(plan, id), end = lastDay(after) === lastDay(plan) ? `The plan still ends on ${dateText(lastDay(plan))}.` : `The plan ends on ${dateText(lastDay(after))} instead of ${dateText(lastDay(plan))}.`, now = facts(after), was = facts(plan);
  if (typeof how === 'number') return `Only ${title(it).toLowerCase()} changes day. ${end}`;
  switch (how) {
    case 'wait': return `Nothing is lost. Each workout takes the next one’s day, so your training days stay the same. ${end}`;
    case 'catch': return `Nothing is lost, and nothing else moves. You have ${now.rest === was.rest ? `the same ${now.rest} days` : now.rest === 1 ? '1 day' : `${now.rest} days`} without a workout this week. ${end}`;
    case 'out': return `${title(it)} is left out this time. Nothing else moves. ${end}`;
    case 'join': { const both = after.items.find((i) => i.workouts.length > 1 && i.status === 'planned' && i.workouts.includes(it.workouts[0])); return both ? `${title(both)} in one. ${shorterText(both)}` : end; }
    default: return `The two change places. Your training days stay the same. ${end}`;
  }
}

export default function V3({ state }: { state: string | null }) {
  const { look } = useFrame(), big = useBig(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'changed' ? apply(PLAN, wait(PLAN, 'lower-0')) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Everything waits for its next training day.', ids: ['lower-0'] } : null, begin ? PLAN : undefined), { plan } = week;
  const [draft, setDraft] = useState<Draft | null>(state === 'choose' || state === 'every' ? { id: 'lower-0', how: 'wait' } : state === 'missed' ? { id: 'upper-0', how: 'wait' } : state === 'squeeze' ? { id: 'lower-0', how: 'join' } : state === 'clash' ? { id: 'lower-0', how: 'catch' } : null), [every, setEvery] = useState(false);
  const changes = useMemo(() => (draft ? changesFor(plan, draft) : []), [draft, plan]), shown = useMemo(() => apply(plan, changes), [plan, changes]);
  const gone = missed(plan), order = ahead(shown), waiting = gone && get(shown, gone.id).status === 'missed' ? gone : null, chosen = draft ? get(plan, draft.id) : null, chosenAt = chosen ? ahead(plan).findIndex((i) => i.id === chosen.id) : -1;
  const row = (it: Item, n: number, prev?: Item) => {
    const was = get(plan, it.id), moved = !!draft && (was.day !== it.day || was.status !== it.status), first = n === 0, mine = draft?.id === it.id || (!!draft && it.workouts.length > was.workouts.length), rest = prev ? it.day! - prev.day! - 1 : 0;
    return (
      <Glide key={it.id}>
        {prev ? <Box pl={60} h={rest === 0 ? 8 : 24} middle>{rest > 0 ? <T r="mark" c="gone">{rest === 1 ? 'a day off' : `${rest} days off`}</T> : null}</Box> : null}
        <Tap testID={`v3-${it.id}`} open={mine} label={`${title(it)}, ${when(it.day!)}, about ${minutes(it)} minutes. ${mine ? '' : 'Change'}`} onPress={() => setDraft(mine ? null : { id: it.id, how: it.day === TODAY ? 'wait' : 'later' })} row mid gap={8} minH={first ? 84 : 60} px={14} mx={-14} rad={look.radius} bg={mine ? look.pale : first ? look.mist : undefined}>
          <Box w={big ? 60 : 52} mid><T r="mark" c={it.day === TODAY ? 'accent' : 'soft'}>{it.day === TODAY ? 'Today' : dayShort(it.day!)}</T><T r={first ? 'head' : 'figure'}>{dateNumber(it.day!)}</T></Box>
          <Box f={1}><T r={first ? 'head' : 'strong'}>{title(it)}</T><T r="small" c="soft">{moved ? (was.status === 'missed' ? 'was Monday' : was.day === it.day ? `about ${minutes(it)} min` : `was ${was.day! >= WEEK ? dateText(was.day!) : dayName(was.day!)}`) : `about ${minutes(it)} min`}</T></Box>
          {moved ? null : <T r="small" c="accent">{first && it.day === TODAY ? 'Not today' : ''}</T>}<Ico name={mine ? 'chevron-up' : 'chevron-down'} c="soft" size={18} />
        </Tap>
        {week.note?.ids[0] === it.id && !draft ? <Box mt={8}><Undo week={week} /></Box> : null}
      </Glide>
    );
  };
  const main: [How, string][] = chosen?.status === 'missed' ? [['wait', 'Do it next'], ['catch', 'Fit it in'], ['out', 'Let it go']] : [['wait', 'All wait'], ['catch', 'Catch up'], ['out', 'Leave out']];
  const keep = () => {
    if (!draft || !chosen) return; const name = title(chosen), how = draft.how;
    const text = how === 'wait' ? (chosen.status === 'missed' ? `${name} is next, and the others wait their turn.` : 'Everything waits for its next training day.') : how === 'out' ? `${name} is left out.` : how === 'join' ? 'Two workouts are now one.' : how === 'catch' || typeof how === 'number' ? `${name} is now ${when(get(shown, chosen.id).day!)}. The rest stays.` : 'The two changed places.';
    const anchor = how === 'out' || how === 'join' ? ahead(shown)[0] : get(shown, chosen.id);
    week.make(changes, { text: text + (every && canRepeat(changes) && how !== 'wait' ? ' Every week from now on.' : ''), ids: [anchor?.id ?? ''] }, every && how !== 'wait'); setDraft(null); setEvery(false);
  };
  const hidden = week.note && !draft && !order.slice(0, SHOWN).some((i) => i.id === week.note!.ids[0]);
  const page = (
    <Page testID="v3-plan" foot={draft && chosen ? (
      <Reveal id={draft.id}>
        <Box gap={10}>
          <Strip testID="v3-ways">{main.map(([how, label]) => <Pick key={how} testID={`v3-how-${how}`} label={label} on={draft.how === how} onPress={() => setDraft({ ...draft, how })} />)}
            {chosen.status !== 'missed' ? <>{chosenAt > 0 ? <Pick testID="v3-how-sooner" label="Sooner" on={draft.how === 'sooner'} onPress={() => setDraft({ ...draft, how: 'sooner' })} /> : null}<Pick testID="v3-how-later" label="After next" on={draft.how === 'later'} onPress={() => setDraft({ ...draft, how: 'later' })} /><Pick testID="v3-how-join" label="With next" on={draft.how === 'join'} onPress={() => setDraft({ ...draft, how: 'join' })} /></> : null}</Strip>
          <Box testID="v3-effect" live><T r="small">{effect(plan, shown, draft)}</T></Box>
          <ClashNotes clashes={newClashes(plan, shown)} />
          {canRepeat(changes) && draft.how !== 'wait' && chosen.status !== 'missed' ? <Often every={every} onChange={setEvery} once="Just this time" /> : null}
          <Box row gap={10}><Btn f={1} tone="quiet" label="Put back" onPress={() => setDraft(null)} /><Btn f={1.4} testID="v3-keep" label="Keep this" onPress={keep} /></Box>
        </Box>
      </Reveal>
    ) : undefined}>
      <T r="title">What comes next</T>
      <T c="soft">{`${ahead(shown).length} workouts to go, the last on ${dateText(lastDay(shown))}.`}</T>
      <Box mt={14}>
        {hidden ? <Box mb={10}><Undo week={week} /></Box> : null}
        {waiting ? (
          <Glide><Tap testID="v3-waiting" onPress={() => setDraft({ id: waiting.id, how: 'wait' })} label="Upper body is still waiting, was Monday. Choose what to do" row mid gap={8} minH={60} px={14} mx={-14} mb={8} rad={look.radius} bg={draft?.id === waiting.id ? look.pale : look.faint}><Box w={big ? 60 : 52} mid><Ico name="clock-3" c="soft" size={22} /></Box><Box f={1}><T r="strong">{title(waiting)}</T><T r="small" c="soft">Still waiting, was Monday</T></Box><Ico name="chevron-down" c="soft" size={18} /></Tap></Glide>
        ) : null}
        {order.slice(0, SHOWN).map((it, n) => row(it, n, order[n - 1]))}
      </Box>
      <Box mt={16}><T r="small" c="soft">{`Then ${order.length - SHOWN} more. Walks stay on Saturdays.`}</T></Box>
    </Page>
  );
  const onAsk = (heard: Heard) => { go.setTab('plan'); setDraft(heard === 'missed' && gone ? { id: gone.id, how: 'wait' } : { id: ahead(plan)[0].id, how: heard === 'swap' ? 'later' : 'wait' }); };
  return <Shell go={go} week={week} pages={{ plan: page }} onAsk={onAsk} />;
}
