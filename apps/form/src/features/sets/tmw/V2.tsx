// 2. Standard. The person says how long they have each day; the workouts fit themselves in. Like a calendar's "find a
// time": nobody moves a workout by hand unless they want to, and length is the first thing to give way.
import { useMemo, useState } from 'react';
import { Bar, Box, Btn, ClashNotes, Glide, Ico, Often, Page, Pick, Reveal, Shell, shorterText, T, Tap, Undo, useBig, useFrame, useTabs, useWeek, Words } from './kit';
import { ahead, apply, canRepeat, cap, change, dateText, DAYS_LEFT, dayName, diff, diffText, facts, fitWeek, get, isStrength, leftOut, minutes, missed, newClashes, onDay, onDayWord, PLAN, strengthOn, title, TODAY, WEEK, when, type Change, type Heard, type Plan } from './week';
import { css } from './tokens';

const TIMES = [45, 45, 45, 45, 45, 90, 45], CHOICES = [0, 20, 45, 60, 90], LONGEST = 95, SATURDAY = 5;
const word = (mins: number) => (mins ? `${mins} min` : 'No time');
/** What a walk leaves of a day's time. */
const roomFor = (plan: Plan, times: readonly number[]) => times.map((t, d) => t - onDay(plan, d).filter((i) => !isStrength(i) && i.status === 'planned').reduce((n, i) => n + minutes(i), 0));
type Draft = { times: readonly number[]; missed: boolean; own: readonly Change[] | null; says?: string };

export default function V2({ state }: { state: string | null }) {
  const { look } = useFrame(), big = useBig(), go = useTabs('plan');
  const late = TIMES.map((t, d) => (d === TODAY ? 0 : t)), [saved, setSaved] = useState<{ times: readonly number[]; past: (readonly number[])[] }>(() => (state === 'changed' ? { times: late, past: [TIMES] } : { times: TIMES, past: [] }));
  const [begin] = useState(() => (state === 'changed' ? apply(PLAN, fitWeek(PLAN, roomFor(PLAN, late), false)) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Lower body is now tomorrow. Full body is now on Saturday.', ids: [], day: get(begin, 'lower-0').day! } : null, begin ? PLAN : undefined), { plan } = week;
  const [open, setOpen] = useState<number | null>(state === 'open' || state === 'choose' ? TODAY : null), [every, setEvery] = useState(state === 'every');
  const [draft, setDraft] = useState<Draft | null>(() => (state === 'choose' || state === 'every' ? { times: late, missed: false, own: null } : state === 'missed' ? { times: TIMES, missed: true, own: null } : state === 'squeeze' ? { times: [45, 45, 0, 0, 45, 0, 0], missed: false, own: null }
    : state === 'clash' ? { times: TIMES, missed: false, own: [{ do: 'move', id: 'lower-0', to: 3 }], says: 'Lower body moves to tomorrow.' } : null));

  const times = draft?.times ?? saved.times, gone = missed(plan);
  const changes = useMemo<Change[]>(() => {
    if (!draft) return []; if (draft.own) return [...draft.own];
    const walk = draft.times[SATURDAY] === 0 && onDay(plan, SATURDAY).some((i) => !isStrength(i)) ? [{ do: 'leave', id: 'walk-0' } as Change] : [];
    return [...fitWeek(plan, roomFor(plan, draft.times), draft.missed), ...walk];
  }, [draft, plan]);
  const shown = useMemo(() => apply(plan, changes), [plan, changes]), did = diff(plan, shown), told = did.filter((d) => d.kind !== 'longer'), repeats = canRepeat(changes) && !draft?.missed;
  const setTime = (day: number, mins: number) => { const next = times.map((t, d) => (d === day ? mins : t)); setDraft({ times: next, missed: draft?.missed ?? false, own: null }); };
  const own = (list: Change[], says?: string) => { setDraft({ times, missed: false, own: list, says }); setOpen(null); };
  const keep = () => {
    const first = did.find((d) => d.item.day !== null)?.item.day ?? did[0]?.before.day ?? TODAY;
    week.make(changes, { text: did.length ? `${did.map((d) => (d.kind === 'moved' ? `${title(d.item)} is now ${onDayWord(d.item.day!)}` : d.kind === 'back' ? `${title(d.item)} is back` : d.kind === 'left' ? `${title(d.before)} is left out` : d.kind === 'joined' ? `${title(d.before)} went into another workout` : `${title(d.item)} is about ${minutes(d.item)} minutes`)).slice(0, 2).join('. ')}.` : 'Your time is saved. The workouts already fit.', ids: [], day: first >= WEEK ? 6 : Math.max(first, TODAY) }, every && repeats);
    setSaved({ times, past: [...saved.past, saved.times] }); setDraft(null); setOpen(null); setEvery(false);
  };
  const undo = { ...week, undo: () => { week.undo(); setSaved((s) => ({ times: s.past[s.past.length - 1] ?? TIMES, past: s.past.slice(0, -1) })); } };
  const onAsk = (heard: Heard) => { go.setTab('plan'); if (heard === 'missed') setDraft({ times, missed: true, own: null }); else setOpen(TODAY); };
  const f = facts(shown), before = facts(plan);

  const page = (
    <Page testID="v2-plan" foot={draft ? (
      <Reveal>
        <Box gap={10}>
          <Box testID="v2-result" live gap={2}>{told.length ? told.slice(0, 3).map((d) => <T key={d.item.id} r="small">{isStrength(d.before) ? diffText(d) : 'The walk is left out.'}</T>) : <T r="small">Everything still fits. Nothing has to move.</T>}
            {f.end !== before.end ? <T r="small" c="soft">{`The plan now ends on ${dateText(f.end)}.`}</T> : null}</Box>
          {repeats ? <Often every={every} onChange={setEvery} /> : null}
          <Box row gap={10}><Btn f={1} tone="quiet" label="Put back" testID="v2-back" onPress={() => { setDraft(null); setEvery(false); }} /><Btn f={1.4} label="Keep this" testID="v2-keep" onPress={keep} /></Box>
        </Box>
      </Reveal>
    ) : undefined}>
      <T r="title">Your time this week</T>
      <T c="soft">{plan.backOn ? `Paused. You start again ${onDayWord(plan.backOn)}.` : 'Say how long you have. The workouts fit themselves in.'}</T>
      {!plan.backOn && !draft ? <Box row wrap gap={8} mt={12}><Pick role="button" on={false} label="20 minutes a day" testID="v2-short" onPress={() => setDraft({ times: TIMES.map(() => 20), missed: false, own: null })} /><Pick role="button" on={false} label="Nothing until Monday" testID="v2-pause" onPress={() => own([{ do: 'pause', weeks: 1 }])} /></Box> : null}
      <Box mt={14} gap={4}>
        {DAYS_LEFT.map((day) => {
          const here = onDay(shown, day), it = here.find(isStrength), walk = here.find((i) => !isStrength(i)), time = times[day], was = it ? get(plan, it.id) : null, isOpen = open === day, others = ahead(plan).filter((i) => i.day! < WEEK && i.day !== day), planned = strengthOn(plan, day);
          const used = (it ? minutes(it) : 0) + (walk ? Math.min(minutes(walk), time || minutes(walk)) : 0), name = it ? `${title(it)}${walk ? ' and walk' : ''}` : walk ? 'Walk' : 'Nothing planned', said = !used ? word(time) : used > time ? `${used} min` : `${used} of ${word(time)}`;
          const fresh = !!draft && (it !== undefined && (was!.day !== it.day || was!.status !== it.status || leftOut(it.parts).length !== leftOut(was!.parts).length));
          return (
            <Glide key={day}>
              <Box rad={look.radius} bg={isOpen ? look.faint : undefined} mx={-12} px={12} pb={isOpen ? 14 : 0}>
                <Tap testID={`v2-day-${day}`} open={isOpen} onPress={() => setOpen(isOpen ? null : day)} label={`${cap(when(day))}, ${word(time)}. ${here.length ? here.map((i) => `${title(i)}, about ${minutes(i)} minutes`).join(', ') : 'Nothing planned'}`} minH={66} py={8} gap={8} middle>
                  <Box row={!big} spread gap={10} mid={!big}>
                    <T r="strong" style={css.dayMin} c={day === TODAY ? 'accent' : 'soft'}>{day === TODAY ? 'Today' : dayName(day).slice(0, 3)}</T>
                    <T r={it ? 'strong' : 'body'} flex={!big} c={here.length ? 'ink' : 'gone'}>{name}</T>
                    <Box row mid gap={4}><T r="small" c="soft">{said}</T><Ico name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} c="soft" /></Box>
                  </Box>
                  <Box h={12} rad={6} bg={look.faint} style={isOpen ? { backgroundColor: look.panel } : null}>
                    <Box style={{ position: 'absolute', left: 0, right: 0 }}><Bar h={12} share={time / LONGEST} color={look.mist} /></Box>
                    <Box style={{ position: 'absolute', left: 0, right: 0 }}><Bar h={12} share={used / LONGEST} color={it ? (fresh ? look.accent : look.ink) : look.gone} /></Box>
                  </Box>
                </Tap>
                {it && leftOut(it.parts).length ? <Box pb={6}><T r="small" c="soft">{shorterText(it)}</T></Box> : null}
                {isOpen ? (
                  <Reveal>
                    <T r="small" c="soft">{`How long do you have ${onDayWord(day)}?`}</T>
                    <Box row wrap={big} gap={6} mt={8}>{CHOICES.map((m) => <Tap key={m} testID={`v2-time-${m}`} role="radio" on={time === m} label={word(m)} onPress={() => setTime(day, m)} f={big ? undefined : 1} px={big ? 14 : 0} mid middle rad={look.small} bg={time === m ? look.ink : look.mist}><T r="smallStrong" c={time === m ? 'onAccent' : 'ink'}>{m ? String(m) : 'None'}</T></Tap>)}</Box>
                    {planned && !draft ? <Box row wrap gap={4} mt={6}>{others.slice(0, 1).map((o) => <Words key={o.id} testID="v2-trade" label={`Trade days with ${title(o).toLowerCase()}`} onPress={() => own([{ do: 'trade', a: day, b: o.day! }])} />)}<Words testID="v2-leave" label="Leave it out" c="soft" onPress={() => own([{ do: 'leave', id: planned.id }])} /></Box> : null}
                  </Reveal>
                ) : null}
                {week.note && !draft && week.note.day === day ? <Box pb={8}><Undo week={undo} /></Box> : null}
              </Box>
            </Glide>
          );
        })}
      </Box>
      {draft ? <Box mt={10} gap={8}><ClashNotes clashes={newClashes(plan, shown)} /></Box> : null}
      {gone && !draft ? <Box mt={10}><T c="soft">Monday’s upper body wasn’t done.</T><Box row gap={14}><Words testID="v2-missed" label="Fit it in" onPress={() => { setOpen(null); setDraft({ times, missed: true, own: null }); }} /><Words testID="v2-let" label="Let it go" c="soft" onPress={() => week.put(change(plan, { do: 'leave', id: gone.id }), { text: 'Monday’s upper body is let go.', ids: [], day: TODAY })} /></Box></Box> : null}
    </Page>
  );
  return <Shell go={go} week={undo} pages={{ plan: page }} onAsk={onAsk} />;
}
