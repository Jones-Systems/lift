// 1. Standard. Say what happened, then choose between whole weeks that already work. The person never has to place a
// workout: like a missed connection, the app offers a few complete new journeys and says what each one costs.
import { useMemo, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { Box, Btn, ClashNotes, HURT, Ico, Often, Page, PartList, Pick, SayBox, Shell, T, Tap, TopBar, Undo, useGrow, useFrame, useTabs, useWeek, Words } from './kit';
import { ahead, apply, canRepeat, cap, dateText, DAYS_LEFT, dayShort, diff, facts, get, hear, isStrength, lastDay, leftOutText, minutes, missed, newClashes, onDay, onDayWord, PLAN, repair, strengthOn, title, TODAY, WEEK, weekOf, when, type Change, type Heard, type Plan } from './week';
import { css } from './tokens';

type Fix = { name: string; gives: string; changes: Change[]; done: string };
const REASONS: { id: Exclude<Heard, null | 'swap'>; label: string; note: string }[] = [
  { id: 'late', label: 'Today got full', note: 'A late meeting, a long day' }, { id: 'night', label: 'I slept badly', note: 'Something gentler, or tomorrow' },
  { id: 'away', label: 'Visitors, or I’m away', note: 'The next few days are taken' }, { id: 'missed', label: 'Monday didn’t happen', note: 'Upper body is still waiting' },
];

function fixesFor(why: Heard, plan: Plan): Fix[] {
  const it = strengthOn(plan, TODAY) ?? ahead(plan)[0], next = ahead(plan).find((i) => i.id !== it?.id && weekOf(i.day!) === 0), gone = missed(plan); if (!it) return [];
  const name = title(it), end = (c: Change[]) => { const day = lastDay(apply(plan, c)); return day === lastDay(plan) ? '' : ` The plan ends on ${dateText(day)}, not ${dateText(lastDay(plan))}.`; };
  const together = (day: number, mins: number): Fix[] => { if (!next) return []; const c: Change[] = [{ do: 'join', id: it.id, into: next.id, day, mins }], after = get(apply(plan, c), next.id); return [{ name: `Both ${onDayWord(day)}`, gives: `One workout of about ${minutes(after)} minutes. Left out: ${leftOutText(after.parts)}.`, changes: c, done: `${title(after)} are one workout ${onDayWord(day)}.` }]; };
  const letGo: Fix = { name: 'Let today go', gives: `${name} is left out. Everything else stays where it is.`, changes: [{ do: 'leave', id: it.id }], done: `${name} is left out this week.` };
  const tomorrow = ((): Fix => {
    const c = repair(plan, it.id, TODAY + 1);
    return { name: 'Tomorrow instead', gives: c.length > 1 ? `Nothing is left out. ${title(next!)} waits a day too, so there is still a day between.` : 'Nothing is left out. You rest today instead of tomorrow.', changes: c, done: `${name} moved to tomorrow${c.length > 1 ? `, ${title(next!).toLowerCase()} to ${when(next!.day! + 1)}` : ''}.` };
  })();
  if (why === 'missed' && gone) {
    const own = repair(plan, gone.id), day = own[0].do === 'move' ? own[0].to : TODAY + 1, into = next ?? it, c: Change[] = [{ do: 'join', id: gone.id, into: into.id, day: into.day!, mins: 45 }], both = get(apply(plan, c), into.id);
    return [
      { name: `${cap(when(day))}, on its own`, gives: own.length > 1 ? `Nothing is left out. ${title(into)} waits a day, so there is a day between.` : 'Nothing is left out. You have one free day less.', changes: own, done: `${title(gone)} is back, ${onDayWord(day)}.` },
      { name: `With ${title(into).toLowerCase()}`, gives: `One workout ${onDayWord(into.day!)}, about ${minutes(both)} minutes. Left out: ${leftOutText(both.parts)}.`, changes: c, done: `${title(both)} are one workout ${onDayWord(into.day!)}.` },
      { name: 'Let it go', gives: 'Monday’s workout is left out. Next Monday is as planned.', changes: [{ do: 'leave', id: gone.id }], done: `${title(gone)} is left out this week.` },
    ];
  }
  if (why === 'night') { const c: Change[] = [{ do: 'short', id: it.id, mins: 20 }], short = get(apply(plan, c), it.id); return [{ name: 'A shorter one today', gives: `About ${minutes(short)} minutes instead of ${minutes(it)}. Left out: ${leftOutText(short.parts)}.`, changes: c, done: `${name} today is about ${minutes(short)} minutes.` }, tomorrow, letGo]; }
  if (why === 'away') { const wait: Change[] = [{ do: 'pause', weeks: 1 }]; return [...together(6, 45), { name: 'A week later', gives: `Everything waits a week, Monday’s workout too.${end(wait)}`, changes: wait, done: `Paused. You start again ${onDayWord(apply(plan, wait).backOn!)}.` }, { name: 'A lighter week', gives: 'Same days, one set less of each movement.', changes: [{ do: 'lighter', week: 0 }], done: 'This week is lighter: one set less of each movement.' }]; }
  return [tomorrow, ...together(next?.day ?? 4, 45), letGo];
}

/** The days still to come, and any later day the change reaches. What changed is marked where it is. */
function Days({ plan, before, note }: { plan: Plan; before: Plan; note?: (day: number) => React.ReactNode }) {
  const { look, small } = useFrame(), grow = useGrow(), changes = diff(before, plan), later = [...new Set(changes.map((d) => d.item.day).filter((d): d is number => d !== null && d >= WEEK && d < WEEK * 2))].sort((a, b) => a - b);
  return (
    <Box gap={1}>
      {[...DAYS_LEFT, ...later].map((day) => {
        const here = onDay(plan, day), had = onDay(before, day), touched = here.some((i) => changes.some((c) => c.item.id === i.id)) || had.some((i) => isStrength(i) && get(plan, i.id).day !== day), strength = here.find(isStrength), was = strength ? get(before, strength.id) : null;
        return (
          <Box key={day}>
            <Box row mid gap={10} minH={small ? 42 : 54} px={10} mx={-10} rad={look.small} bg={touched && strength ? look.pale : undefined}>
              <Box w={(day >= WEEK ? 62 : 44) * grow}><T r="smallStrong" c={day === TODAY ? 'accent' : 'soft'}>{day >= WEEK ? dateText(day) : dayShort(day)}</T></Box>
              <T r={strength ? 'strong' : 'body'} c={here.length ? 'ink' : 'gone'} flex numberOfLines={grow > 1 ? undefined : 1}>{here.length ? here.map(title).join(', ') : 'Rest'}</T>
              {touched ? <T r="small" c="soft">{!strength ? 'freed up' : was && was.day !== day ? `was ${dayShort(was.day ?? 0)}` : `${minutes(strength)} min`}</T> : strength ? <T r="small" c="soft">{`${minutes(strength)} min`}</T> : null}
            </Box>
            {note?.(day)}
          </Box>
        );
      })}
    </Box>
  );
}

export default function V1({ state }: { state: string | null }) {
  const { look, size, top, bottom } = useFrame(), go = useTabs('today');
  const [start] = useState(() => { if (state !== 'changed') return null; const f = fixesFor('late', PLAN)[0]; return { plan: apply(PLAN, f.changes), note: { text: f.done, ids: [], day: 3 } }; });
  const week = useWeek(start?.plan ?? PLAN, start?.note ?? null, start ? PLAN : undefined), { plan } = week;
  const [at, setAt] = useState<'home' | 'why' | 'weeks' | 'hurt'>(state === 'why' ? 'why' : ['choose', 'missed', 'squeeze', 'clash', 'every'].includes(state ?? '') ? 'weeks' : state === 'hurt' ? 'hurt' : 'home');
  const [why, setWhy] = useState<Heard>(state === 'missed' ? 'missed' : 'late'), [page, setPage] = useState(state === 'squeeze' ? 1 : state === 'clash' ? 3 : 0), [every, setEvery] = useState(state === 'every'), [own, setOwn] = useState<{ day: number; how: 'trade' | 'both' }>({ day: 3, how: 'trade' });
  const pager = useRef<ScrollView | null>(null), wide = size.width - look.gutter * 2 - 20, step = wide + 12;

  const fixes = useMemo(() => fixesFor(why, plan), [why, plan]), it = why === 'missed' && missed(plan) ? missed(plan)! : strengthOn(plan, TODAY) ?? ahead(plan)[0], there = strengthOn(plan, own.day);
  const ownFix: Fix | null = !it ? null : there && it.status === 'planned' && own.how === 'trade'
    ? { name: '', gives: `${title(it)} and ${title(there)} trade days.`, changes: [{ do: 'trade', a: it.day!, b: own.day }], done: `${title(it)} and ${title(there).toLowerCase()} traded days.` }
    : { name: '', gives: '', changes: [{ do: 'move', id: it.id, to: own.day }], done: `${title(it)} moved to ${when(own.day)}.` };
  const options = [...fixes, ...(ownFix ? [ownFix] : [])], chosen = options[Math.min(page, options.length - 1)], repeats = !!chosen && canRepeat(chosen.changes);
  const open = (heard: Heard) => { go.setTab('today'); setWhy(heard === 'swap' ? 'late' : heard); setPage(heard === 'swap' ? 3 : 0); setEvery(false); setAt(heard ? (heard === 'hurt' ? 'hurt' : 'weeks') : 'why'); };
  const turn = (n: number) => { setPage(n); pager.current?.scrollTo({ x: n * step, animated: true }); };
  const use = () => { if (!chosen) return; week.make(chosen.changes, { text: chosen.done + (every && repeats ? ' Every week from now on.' : ''), ids: diff(plan, apply(plan, chosen.changes)).map((d) => d.item.id), day: diff(plan, apply(plan, chosen.changes)).find((d) => d.item.day !== null)?.item.day ?? TODAY }, every && repeats); setAt('home'); };

  const today = strengthOn(plan, TODAY), left = missed(plan), f = facts(plan);
  const home = (
    <Page testID="v1-home">
      <T r="small" c="soft">{today ? `Today, about ${minutes(today)} minutes` : plan.backOn ? 'Paused' : 'Today'}</T>
      <T r="title">{today ? title(today) : plan.backOn ? `Back ${onDayWord(plan.backOn)}` : 'A free day'}</T>
      {today ? <Box mt={10}><PartList item={today} /></Box> : null}
      <Box mt={12} mb={18} row wrap gap={10}><Btn small tone="quiet" label="Something came up" testID="came-up" onPress={() => open(null)} /></Box>
      <Box row spread mid mb={4}><T r="lead">Rest of the week</T><T r="small" c="soft">{f.workouts === 1 ? '1 workout' : `${f.workouts} workouts`}</T></Box>
      <Days plan={plan} before={week.steps ? PLAN : plan} note={(day) => (week.note && day === week.note.day ? <Box my={6}><Undo week={week} /></Box> : null)} />
      {week.note && (week.note.day ?? 0) >= WEEK * 2 ? <Box my={6}><Undo week={week} /></Box> : null}
      {left ? <Box row wrap mid gap={6} mt={12}><T c="soft">Monday’s upper body wasn’t done.</T><Words label="Find it a place" testID="monday" onPress={() => open('missed')} /></Box> : null}
    </Page>
  );

  const whyPage = (
    <Page testID="v1-why" head={<TopBar onBack={() => setAt('home')} />} foot={<SayBox placeholder="Or say it your way" onSend={(text) => open(hear(text) ?? 'late')} />}>
      <T r="title">What happened?</T><T c="soft">You get a few weeks that work, and choose one.</T>
      <Box mt={16} gap={4}>
        {REASONS.filter((r) => r.id !== 'missed' || left).map((r) => <Tap key={r.id} testID={`why-${r.id}`} label={`${r.label}. ${r.note}`} onPress={() => open(r.id)} row mid gap={12} minH={64} px={16} mx={-6} rad={look.radius} bg={look.faint}><Box f={1} py={8}><T r="lead">{r.label}</T><T r="small" c="soft">{r.note}</T></Box><Ico name="chevron-right" c="soft" /></Tap>)}
        <Box mt={6}><Words c="soft" label="Something hurts" testID="why-hurt" onPress={() => setAt('hurt')} /></Box>
      </Box>
    </Page>
  );

  const weeks = (
    <Box f={1} bg={look.mist} pt={top} testID="v1-weeks">
      <TopBar onBack={() => setAt('why')} label={options.length ? `${Math.min(page, options.length - 1) + 1} of ${options.length}` : undefined} />
      <Box px={look.gutter} mb={10}><T r="title">{why === 'missed' ? 'A place for Monday' : 'Three ways round it'}</T></Box>
      <ScrollView ref={pager} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" contentOffset={{ x: page * step, y: 0 }} contentContainerStyle={[css.cards, { paddingHorizontal: look.gutter }]} style={{ flex: 1 }} scrollEventThrottle={32}
        onLayout={() => { if (page) pager.current?.scrollTo({ x: page * step, animated: false }); }}
        onScroll={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / step); if (n !== page && n >= 0 && n < options.length) setPage(n); }}>
        {options.map((o, n) => {
          const after = apply(plan, o.changes), mine = o === ownFix;
          return (
            <Box key={n} w={wide} rad={look.radius} bg={look.paper} clip>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={css.card}>
                <T r="head">{mine ? 'Or choose a day' : o.name}</T>
                {mine ? <><Box row wrap gap={6}>{[3, 4, 5, 6, 7].map((d) => <Pick key={d} testID={`own-${d}`} label={d >= WEEK ? `Mon ${dateText(d).slice(4)}` : dayShort(d)} on={own.day === d} onPress={() => setOwn({ ...own, day: d })} />)}</Box>{there && it?.status === 'planned' ? <Box row wrap gap={6}><Pick label="Trade days" on={own.how === 'trade'} onPress={() => setOwn({ ...own, how: 'trade' })} /><Pick label="Both that day" testID="own-both" on={own.how === 'both'} onPress={() => setOwn({ ...own, how: 'both' })} /></Box> : null}</> : null}
                {o.gives ? <T c="soft">{o.gives}</T> : null}
                <Days plan={after} before={plan} />
                <ClashNotes clashes={newClashes(plan, after)} />
              </ScrollView>
            </Box>
          );
        })}
      </ScrollView>
      <Box row middle gap={2} py={2}>{options.map((o, n) => <Tap key={n} label={`Week ${n + 1}, ${o.name || 'choose a day'}`} on={n === page} onPress={() => turn(n)} mid middle><Box w={n === page ? 22 : 8} h={8} rad={4} bg={n === page ? look.ink : look.gone} /></Tap>)}</Box>
      <Box px={look.gutter} pb={bottom} gap={8}>
        {repeats ? <Often every={every} onChange={setEvery} bg={look.faint} /> : <Box minH={52} middle><T r="small" c="soft" center>This one only happens once.</T></Box>}
        <Btn label="Use this week" testID="use" onPress={use} />
      </Box>
    </Box>
  );
  const hurt = <Page head={<TopBar onBack={() => setAt('why')} />} foot={<><Btn label="Leave today out" onPress={() => { const i = strengthOn(plan, TODAY); if (i) week.make([{ do: 'leave', id: i.id }], { text: `${title(i)} is left out today.`, ids: [i.id], day: TODAY }); setAt('home'); }} /><Btn tone="quiet" label="Back to my week" onPress={() => setAt('home')} /></>}><T r="title">Something hurts</T><Box mt={10}><T>{HURT}</T></Box></Page>;
  return <Shell go={go} week={week} pages={{ today: home }} onAsk={open} cover={at === 'why' ? whyPage : at === 'weeks' ? weeks : at === 'hurt' ? hurt : undefined} />;
}
