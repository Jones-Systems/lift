// 6. Refined. The question is how much, not when. Less or more, held until a day the person sees, and then the usual week
// comes back by itself, the way a thermostat holds a setting. A pause is one of the answers and has an easy way back.
import { useMemo, useState } from 'react';
import { Box, Btn, ClashNotes, Glide, Ico, Often, Page, Pick, Reveal, Shell, T, Tap, Undo, useBig, useFrame, useTabs, useWeek, Words } from './kit';
import { ahead, apply, cap, change, count, dateText, DAYS_LEFT, dayName, facts, get, isStrength, lastDay, leftOutText, minutes, missed, newClashes, onDay, onDayWord, PLAN, repair, strengthOn, title, TODAY, WEEK, WEEKS, type Change, type Heard, type Plan } from './week';

type Level = 'pause' | 'one' | 'lighter' | 'usual' | 'more';
const NAMES: Record<Level, string> = { pause: 'A pause', one: 'One workout', lighter: 'Lighter', usual: 'As planned', more: 'Monday’s too' };

function changesFor(plan: Plan, level: Level, weeks: number, every: boolean): Change[] {
  const [a, b] = ahead(plan).filter((i) => i.day! < WEEK), gone = missed(plan);
  switch (level) {
    case 'pause': return [{ do: 'pause', weeks }];
    case 'one': return a && b ? [{ do: 'join', id: a.id, into: b.id, day: b.day!, mins: 45 }] : [];
    case 'lighter': return Array.from({ length: every ? WEEKS : 1 }, (_, week): Change => ({ do: 'lighter', week }));
    case 'more': return gone ? repair(plan, gone.id) : [];
    default: return [];
  }
}

export default function V6({ state }: { state: string | null }) {
  const { look, small } = useFrame(), big = useBig(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'later' ? { plan: apply(PLAN, [{ do: 'pause', weeks: 1 }]), level: 'pause' as Level } : state === 'changed' ? { plan: apply(PLAN, [{ do: 'lighter', week: 0 }]), level: 'lighter' as Level } : null));
  const week = useWeek(begin?.plan ?? PLAN, begin ? { text: begin.level === 'pause' ? 'Paused for a week.' : 'Lighter until Sunday.', ids: [] } : null, begin ? PLAN : undefined), { plan } = week;
  const [held, setHeld] = useState<{ level: Level; every: boolean; past: Level[] }>({ level: begin?.level ?? 'usual', every: false, past: begin ? ['usual'] : [] }), [level, setLevel] = useState<Level>(state === 'choose' ? 'lighter' : state === 'squeeze' ? 'one' : state === 'missed' ? 'more' : state === 'pause' ? 'pause' : 'usual');
  const [weeks, setWeeks] = useState(1), [every, setEvery] = useState(state === 'every'), [open, setOpen] = useState<number | null>(state === 'clash' ? TODAY : null), [own, setOwn] = useState<{ changes: Change[]; text: string } | null>(state === 'clash' ? { changes: [{ do: 'move', id: 'lower-0', to: 3 }], text: 'Lower body moved to tomorrow.' } : null);
  const LEVELS: Level[] = missed(plan) ? ['pause', 'one', 'lighter', 'usual', 'more'] : ['pause', 'one', 'lighter', 'usual'], at = LEVELS.indexOf(level);
  const changes = useMemo(() => own?.changes ?? changesFor(plan, level, weeks, every), [own, plan, level, weeks, every]), after = useMemo(() => apply(plan, changes, own ? every : level === 'one' && every), [plan, changes, own, every, level]), now = facts(plan), then = facts(after);
  const step = (by: number) => { const next = LEVELS[at + by]; if (!next) return; setOwn(null); setOpen(null); setEvery(false); setLevel(next); };
  const joined = after.items.find((i) => i.workouts.length > 1 && i.status === 'planned'), added = level === 'more' && missed(plan) ? get(after, missed(plan)!.id) : null;
  const saying: Record<Level, string> = {
    pause: `Nothing until ${dayName(after.backOn ?? 7)}, ${dateText(after.backOn ?? 7)}. Everything waits for you, Monday’s workout too. The plan ends on ${dateText(lastDay(after))} instead of ${dateText(lastDay(plan))}.`,
    one: joined ? `The main movements of both workouts, about ${minutes(joined)} minutes. Left out: ${leftOutText(joined.parts)}.` : 'There is one workout left this week as it is.',
    lighter: `The same days, one set less of each movement. About ${then.minutes} minutes this week instead of ${now.minutes}.`,
    usual: `${cap(count(now.workouts, 'workout'))} left, about ${now.minutes} minutes in all.`,
    more: added ? `Monday’s upper body comes back ${onDayWord(added.day!)}, about ${minutes(added)} minutes.${changes.length > 1 ? ' Full body waits a day, so there is a day between.' : ''}` : '',
  };
  const until: Record<Level, string> = { pause: `Until ${dateText((after.backOn ?? 7) - 1)}, then it starts again by itself.`, one: 'Until Sunday, then your usual week comes back by itself.', lighter: 'Until Sunday, then your usual week comes back by itself.', usual: '', more: 'Next week is as usual.' };
  const keep = () => {
    if (own) { week.make(own.changes, { text: own.text + (every ? ' Every week from now on.' : ''), ids: [] }, every); setHeld((h) => ({ ...h, past: [...h.past, h.level] })); }
    else { week.make(changes, { text: level === 'pause' ? `Paused for ${weeks === 1 ? 'a week' : 'two weeks'}.` : level === 'more' ? 'Monday’s workout is back in the week.' : every ? `${NAMES[level]}, every week from now on.` : level === 'one' ? 'One workout until Sunday.' : 'Lighter until Sunday.', ids: [] }, level === 'one' && every); setHeld((h) => ({ level: level === 'more' ? 'usual' : level, every, past: [...h.past, h.level] })); }
    setOwn(null); setOpen(null); setEvery(false); setLevel('usual');
  };
  const back = { ...week, undo: () => { week.undo(); setLevel('usual'); setHeld((h) => ({ level: h.past[h.past.length - 1] ?? 'usual', every: false, past: h.past.slice(0, -1) })); } };
  const usualAgain = () => { week.put(PLAN, { text: 'Your usual week is back.', ids: [] }); setHeld((h) => ({ level: 'usual', every: false, past: [...h.past, h.level] })); setLevel('usual'); };
  const isHeld = held.level !== 'usual', changed = level !== 'usual' || !!own;

  const days = (
    <Box mt={small ? 10 : 18}>
      {DAYS_LEFT.map((d) => {
        const here = onDay(after, d), it = here.find(isStrength), was = strengthOn(plan, d), moves = !!it && (!was || minutes(it) !== minutes(was) || was.id !== it.id), other = was ? ahead(plan).find((i) => i.id !== was.id && i.day! < WEEK) : undefined;
        return (
          <Glide key={d}>
            <Box rad={look.small} bg={open === d ? look.faint : undefined} mx={-10} px={10} pb={open === d ? 12 : 0}>
              <Tap testID={`v6-day-${d}`} off={!was} open={was ? open === d : undefined} label={`${dayName(d)}, ${here.length ? here.map(title).join(' and ') : 'rest'}`} onPress={() => { setOpen(open === d ? null : d); }} row mid gap={12} minH={46}>
                <Box w={big ? 116 : 96}><T c={d === TODAY ? 'accent' : 'soft'}>{d === TODAY ? 'Today' : big ? dayName(d).slice(0, 3) : dayName(d)}</T></Box><T r={it ? 'strong' : 'body'} flex c={here.length ? 'ink' : 'gone'}>{here.length ? here.map(title).join(', ') : 'Rest'}</T><T r="small" c={moves ? 'accent' : 'soft'}>{it ? `${minutes(it)} min` : ''}</T>{was ? <Ico name={open === d ? 'chevron-up' : 'chevron-down'} size={18} c="soft" /> : null}
              </Tap>
              {open === d && was ? (
                <Reveal>
                  <T r="small" c="soft">{`Move ${title(was).toLowerCase()} to`}</T>
                  <Box row wrap gap={8} mt={6}>
                    {[2, 3, 4, 5, 6, 7].filter((x) => x !== d && !strengthOn(plan, x)).map((x) => <Pick key={x} testID={`v6-to-${x}`} label={x === 7 ? 'Next Monday' : dayName(x)} on={own?.changes[0]?.do === 'move' && own.changes[0].to === x} onPress={() => { setLevel('usual'); setOwn({ changes: [{ do: 'move', id: was.id, to: x }], text: `${title(was)} is now ${onDayWord(x)}.` }); }} />)}
                    {other ? <Pick testID="v6-trade" label={`Trade with ${title(other).toLowerCase()}`} on={own?.changes[0]?.do === 'trade'} onPress={() => { setLevel('usual'); setOwn({ changes: [{ do: 'trade', a: d, b: other.day! }], text: `${title(was)} and ${title(other).toLowerCase()} traded days.` }); }} /> : null}
                    <Pick testID="v6-leave" label="Leave it out" on={own?.changes[0]?.do === 'leave'} onPress={() => { setLevel('usual'); setOwn({ changes: [{ do: 'leave', id: was.id }], text: `${title(was)} is left out this week.` }); }} />
                  </Box>
                </Reveal>
              ) : null}
            </Box>
          </Glide>
        );
      })}
    </Box>
  );
  const page = (
    <Page testID="v6-plan" foot={changed ? <Reveal><Box gap={10}>
      {own || level === 'lighter' || level === 'one' ? <Often every={every} onChange={setEvery} once="Until Sunday" always="Every week" /> : level === 'pause' ? <Box row gap={8}>{[1, 2].map((w) => <Pick key={w} f={1} testID={`v6-weeks-${w}`} label={w === 1 ? 'One week' : 'Two weeks'} on={weeks === w} onPress={() => setWeeks(w)} />)}</Box> : null}
      <Btn testID="v6-keep" label={own ? 'Make this change' : level === 'pause' ? 'Pause my plan' : level === 'more' ? 'Add it back' : 'Set it'} onPress={keep} /></Box></Reveal> : undefined}>
      <T r="small" c="soft">{isHeld && !changed ? (held.every ? 'Every week' : held.level === 'pause' ? 'Your plan is waiting' : 'Until Sunday, January 17') : 'How much this week?'}</T>
      {isHeld && !changed ? (
        <Box testID="v6-held">
          <T r="title">{held.level === 'pause' && plan.backOn ? 'Paused' : NAMES[held.level]}</T>
          <Box mt={8}><T c="soft">{held.level === 'pause' && plan.backOn ? `Back ${onDayWord(plan.backOn)}, with ${title(ahead(plan)[0]).toLowerCase()}. Nothing was lost, and there is nothing to catch up on.` : held.every ? 'This is your usual week now.' : 'Your usual week comes back by itself on Monday.'}</T></Box>
          <Box mt={14}><Undo week={back} /></Box>
          <Box mt={14} row wrap gap={10}><Btn small testID="v6-usual" tone="quiet" label={held.level === 'pause' ? 'Come back today' : 'Back to usual now'} onPress={usualAgain} />{held.level === 'pause' && ahead(plan).length ? <Btn small testID="v6-gentle" tone="quiet" label="Make the first week lighter" onPress={() => { const at0 = Math.floor(ahead(plan)[0].day! / WEEK); if (!plan.lighter.includes(at0)) { week.put(change(plan, { do: 'lighter', week: at0 }), { text: 'Your first week back has one set less of each movement.', ids: [] }); setHeld((h) => ({ ...h, past: [...h.past, h.level] })); } }} /> : null}</Box>
        </Box>
      ) : (
        <Box>
          <Box testID="v6-level" live><T r="title">{own ? 'A different day' : NAMES[level]}</T><Box mt={6} minH={own ? undefined : 76}><T c="soft">{own ? 'Nothing else moves unless you move it.' : saying[level]}</T></Box></Box>
          <Box row mid gap={14} mt={10}>
            <Btn f={1} tone="quiet" icon="minus" label="Less" testID="v6-less" off={at <= 0} onPress={() => step(-1)} />
            <Box row gap={7} label={`${NAMES[level]}, ${at + 1} of ${LEVELS.length}`}>{LEVELS.map((l, i) => <Box key={l} w={9} h={9} rad={5} bg={i <= at ? look.accent : look.line} />)}</Box>
            <Btn f={1} tone="quiet" icon="plus" label="More" testID="v6-more" off={at >= LEVELS.length - 1} onPress={() => step(1)} />
          </Box>
          {!own && until[level] ? <Box mt={10}><T r="small">{every ? 'From now on, until you change it.' : until[level]}</T></Box> : null}
          {week.note && !changed ? <Box mt={14}><Undo week={back} /></Box> : null}
        </Box>
      )}
      <Box mt={10}><ClashNotes clashes={newClashes(plan, after)} /></Box>
      {(plan.backOn && !changed) || (level === 'pause' && !own) ? <Box mt={18} gap={8}>{ahead(after).slice(0, 3).map((i) => <Box key={i.id} row gap={12} minH={36} mid><Box w={big ? 116 : 96}><T c="soft">{dateText(i.day!)}</T></Box><T r="strong" flex>{title(i)}</T><T r="small" c="soft">{`${minutes(i)} min`}</T></Box>)}<T r="small" c="soft">{after.items.some((i) => i.id === 'walk-0' && i.status === 'planned') ? 'Walks are fine during a pause, if you feel like one.' : ''}</T></Box> : days}
      {missed(plan) && !changed && !isHeld ? <Box mt={10}><T r="small" c="soft">Monday’s upper body wasn’t done. Choose More to bring it back, or leave it.</T><Words testID="v6-let" label="Let it go" c="soft" onPress={() => { week.make([{ do: 'leave', id: missed(plan)!.id }], { text: 'Monday’s upper body is let go.', ids: [] }); setHeld((h) => ({ ...h, past: [...h.past, h.level] })); }} /></Box> : null}
    </Page>
  );
  const onAsk = (heard: Heard) => { go.setTab('plan'); setOwn(null); if (heard === 'missed') setLevel('more'); else if (heard === 'late' || heard === 'swap') { setLevel('usual'); setOpen(TODAY); } else setLevel(heard === 'away' ? 'pause' : 'lighter'); };
  return <Shell go={go} week={back} pages={{ plan: page }} onAsk={onAsk} />;
}
