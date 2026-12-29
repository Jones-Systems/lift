// 5. Refined. The change is one sentence, and any part of it can be changed by tapping it. Below it, the rest of the week is
// told in plain prose before anything is decided. The pattern is a form written as a sentence, as automation apps use.
import { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Box, Btn, ClashNotes, Page, Pick, Reveal, Shell, T, TopBar, Undo, useFrame, useTabs, useWeek, Words } from './kit';
import { ahead, apply, bestDay, canRepeat, cap, dateText, diff, facts, get, lastDay, leftOutText, minutes, missed, newClashes, onDay, onDayWord, PLAN, strengthOn, title, TODAY, WEEK, when, type Change, type Heard, type Plan } from './week';

type Verb = 'move' | 'trade' | 'join' | 'short' | 'leave' | 'lighter' | 'pause';
const VERBS: { id: Verb; word: string; label: string }[] = [{ id: 'move', word: 'Move', label: 'Move' }, { id: 'trade', word: 'Trade', label: 'Trade two days' }, { id: 'join', word: 'Join', label: 'Join two into one' }, { id: 'short', word: 'Shorten', label: 'Shorten' }, { id: 'leave', word: 'Leave out', label: 'Leave out' }, { id: 'lighter', word: 'Make', label: 'Make the week lighter' }, { id: 'pause', word: 'Pause', label: 'Pause everything' }];
type Say = { verb: Verb; id: string; other: string; day: number; mins: number; weeks: number; every: boolean };
type Slot = 'verb' | 'id' | 'other' | 'day' | 'mins' | 'weeks' | 'every' | 'joinday';

const changesOf = (plan: Plan, s: Say): Change[] => {
  const a = get(plan, s.id), b = get(plan, s.other);
  switch (s.verb) {
    case 'move': return a.day === s.day && a.status === 'planned' ? [] : [{ do: 'move', id: s.id, to: s.day }];
    case 'trade': return a.status === 'missed' ? [{ do: 'move', id: a.id, to: b.day! }] : [{ do: 'trade', a: a.day!, b: b.day! }];
    case 'join': return [{ do: 'join', id: s.id, into: s.other, day: b.day!, mins: s.mins }];
    case 'short': return [{ do: 'short', id: s.id, mins: s.mins }];
    case 'leave': return [{ do: 'leave', id: s.id }];
    case 'lighter': return [{ do: 'lighter', week: 0 }];
    case 'pause': return [{ do: 'pause', weeks: s.weeks }];
  }
};
/** The days to come as one or two sentences. */
function told(plan: Plan): string {
  const from = plan.backOn ?? TODAY, days = Array.from({ length: 9 }, (_, i) => from + i), here = days.flatMap((d) => onDay(plan, d).filter((i) => i.status === 'planned').map((i) => `${title(i).toLowerCase()} ${onDayWord(d)}`)), some = here.slice(0, 4);
  return some.length ? `${cap(some.slice(0, 1).join(''))}. Then ${some.slice(1, 3).join(', and ')}${some[3] ? `. After that, ${some[3]}` : ''}.` : 'Nothing is planned.';
}

export default function V5({ state }: { state: string | null }) {
  const { look } = useFrame(), go = useTabs('plan');
  const [begin] = useState(() => (state === 'changed' ? apply(PLAN, [{ do: 'move', id: 'lower-0', to: 3 }, { do: 'move', id: 'full-0', to: 5 }]) : null)), week = useWeek(begin ?? PLAN, begin ? { text: 'Lower body moved to tomorrow, full body to Saturday.', ids: ['lower-0'] } : null, begin ? PLAN : undefined), { plan } = week;
  const base: Say = { verb: 'move', id: 'lower-0', other: 'full-0', day: 3, mins: 45, weeks: 1, every: false };
  const [say, setSay] = useState<Say | null>(() => (state === 'choose' || state === 'clash' ? base : state === 'squeeze' ? { ...base, verb: 'join' } : state === 'missed' ? { ...base, id: 'upper-0', day: bestDay(PLAN, 'upper-0') } : state === 'every' ? { ...base, verb: 'trade', every: true } : state === 'pause' ? { ...base, verb: 'pause' } : null));
  const [slot, setSlot] = useState<Slot | null>(state === 'choose' ? 'day' : null), [giveRoom, setGiveRoom] = useState(false);

  const near = ahead(plan).filter((i) => i.day! < WEEK * 2 - 2), gone = missed(plan), about = [...(gone ? [gone] : []), ...near];
  const changes = useMemo<Change[]>(() => {
    if (!say) return []; const list = changesOf(plan, say), rough = newClashes(plan, apply(plan, list), WEEK)[0];
    return giveRoom && say.verb === 'move' && rough && !rough.sameDay && rough.b.id !== say.id ? [...list, { do: 'move', id: rough.b.id, to: rough.b.day! + 1 }] : list;
  }, [plan, say, giveRoom]);
  const after = useMemo(() => apply(plan, changes), [plan, changes]), did = diff(plan, after), clash = newClashes(plan, after), can = canRepeat(changes), rough = say ? newClashes(plan, apply(plan, changesOf(plan, say)), WEEK)[0] : undefined;
  const start = (more: Partial<Say>, at: Slot | null = null) => { const id = more.id ?? near[0]?.id, it = get(plan, id); const other = near.find((i) => i.id !== id) ?? near[0]; setSay({ ...base, id, other: other.id, day: it.status === 'missed' ? bestDay(plan, id) : it.day! + 1, ...more }); setSlot(at); setGiveRoom(false); };
  const set = (more: Partial<Say>) => { if (!say) return; const next = { ...say, ...more }; if (next.id === next.other) next.other = near.find((i) => i.id !== next.id)!.id; if (more.id && next.verb === 'move') next.day = get(plan, more.id).status === 'missed' ? bestDay(plan, more.id) : get(plan, more.id).day! + 1; if (more.verb === 'short') next.mins = 20; if (more.verb === 'join') next.mins = 45; setSay(next); setSlot(null); setGiveRoom(false); };

  const Word = ({ at, children }: { at: Slot; children: string }) => <Text testID={`v5-${at}`} accessibilityRole="button" accessibilityLabel={`${children}. Change`} onPress={() => setSlot(slot === at ? null : at)} style={{ color: look.accent, textDecorationLine: 'underline', textDecorationStyle: slot === at ? 'solid' : 'dotted', textDecorationColor: slot === at ? look.accent : look.gone, backgroundColor: slot === at ? look.pale : undefined }}>{children}</Text>;
  const name = (id: string) => title(get(plan, id)).toLowerCase(), often = say?.every ? 'every week' : 'just this once';
  const sentence = say ? (
    <T r="say" testID="v5-sentence">
      <Word at="verb">{VERBS.find((v) => v.id === say.verb)!.word}</Word>{' '}
      {say.verb === 'move' ? <><Word at="id">{name(say.id)}</Word>{` from ${get(plan, say.id).status === 'missed' ? 'Monday' : when(get(plan, say.id).day!)} to `}<Word at="day">{when(say.day)}</Word></>
        : say.verb === 'trade' ? <><Word at="id">{name(say.id)}</Word> with <Word at="other">{name(say.other)}</Word></>
          : say.verb === 'join' ? <><Word at="id">{name(say.id)}</Word> and <Word at="other">{name(say.other)}</Word>{` ${onDayWord(get(plan, say.other).day!)}, in `}<Word at="mins">{`${say.mins} minutes`}</Word></>
            : say.verb === 'short' ? <><Word at="id">{name(say.id)}</Word> to about <Word at="mins">{`${say.mins} minutes`}</Word></>
              : say.verb === 'leave' ? <Word at="id">{name(say.id)}</Word>
                : say.verb === 'lighter' ? 'this week lighter' : <>everything for <Word at="weeks">{say.weeks === 1 ? 'a week' : 'two weeks'}</Word></>}
      {can ? <>, <Word at="every">{often}</Word>.</> : '.'}
    </T>
  ) : null;
  const picks = !say || !slot ? null : slot === 'verb' ? VERBS.map((v) => <Pick key={v.id} testID={`v5-verb-${v.id}`} label={v.label} on={say.verb === v.id} onPress={() => set({ verb: v.id })} />)
    : slot === 'id' || slot === 'other' ? about.filter((i) => (slot === 'id' ? say.verb === 'move' || say.verb === 'join' || say.verb === 'leave' || i.status !== 'missed' : i.id !== say.id && i.status !== 'missed')).slice(0, 5).map((i) => <Pick key={i.id} testID={`v5-pick-${i.id}`} label={title(i)} note={i.status === 'missed' ? 'Monday, not done' : when(i.day!)} on={say[slot] === i.id} onPress={() => set({ [slot]: i.id })} />)
      : slot === 'day' ? [2, 3, 4, 5, 6, 7, 8].filter((d) => d !== get(plan, say.id).day).map((d) => <Pick key={d} testID={`v5-day-${d}`} label={cap(when(d))} note={strengthOn(plan, d) ? title(strengthOn(plan, d)!) : 'free'} on={say.day === d} onPress={() => set({ day: d })} />)
        : slot === 'mins' ? (say.verb === 'short' ? [15, 20, 25, 30] : [30, 45, 60]).map((m) => <Pick key={m} label={`${m} minutes`} on={say.mins === m} onPress={() => set({ mins: m })} />)
          : slot === 'weeks' ? [1, 2].map((w) => <Pick key={w} label={w === 1 ? 'A week' : 'Two weeks'} on={say.weeks === w} onPress={() => set({ weeks: w })} />)
            : [false, true].map((v) => <Pick key={String(v)} testID={v ? 'v5-every-week' : 'v5-once'} label={v ? 'Every week' : 'Just this once'} on={say.every === v} onPress={() => set({ every: v })} />);
  const cost = (): string => {
    if (!say) return ''; const it = after.items.find((i) => i.id === (say.verb === 'join' ? say.other : say.id))!, f = facts(after), was = facts(plan);
    const end = lastDay(after) !== lastDay(plan) ? ` The plan ends on ${dateText(lastDay(after))} instead of ${dateText(lastDay(plan))}.` : '';
    if (say.verb === 'join' || say.verb === 'short') return `That is one workout of about ${minutes(it)} minutes. ${leftOutText(it.parts) ? `It leaves out ${leftOutText(it.parts)}.` : 'Nothing is left out.'}`;
    if (say.verb === 'leave') return 'That is one workout less. Nothing else moves, and nothing has to be made up.';
    if (say.verb === 'lighter') return `The same days, with one set less of each movement: about ${f.minutes} minutes instead of ${was.minutes}. Next week is as usual.`;
    if (say.verb === 'pause') return `Nothing is lost.${end} You can come back sooner whenever you like.`;
    return `Nothing is left out.${end}`;
  };
  const keep = () => { if (!say) return; const line = did.filter((d) => d.item.day === null || d.item.day < WEEK * 2).slice(0, 2).map((d) => (d.kind === 'left' ? `${title(d.before)} is left out` : d.kind === 'joined' ? `${title(d.before)} joined ${name(say.other)}` : d.kind === 'moved' || d.kind === 'back' ? `${title(d.item)} is now ${onDayWord(d.item.day!)}` : `${title(d.item)} is about ${minutes(d.item)} minutes`)); week.make(changes, { text: say.verb === 'pause' ? `Paused until ${dateText(after.backOn!)}.` : say.verb === 'lighter' ? 'This week is lighter.' : `${line.join('. ')}.${say.every && can ? ' Every week from now on.' : ''}`, ids: did.map((d) => d.item.id) }, say.every && can); setSay(null); };

  const cover = say ? (
    <Page testID="v5-sentence-page" head={<TopBar onBack={() => setSay(null)} />} foot={<Btn testID="v5-keep" label="Make this change" off={!changes.length} onPress={keep} />}>
      <Box mt={6}>{sentence}</Box>
      {picks ? <Reveal id={`${slot}`}><Box row wrap gap={8} mt={14} testID="v5-picks">{picks}</Box></Reveal> : <Box mt={8}><T r="small" c="soft">Tap any underlined words to change them.</T></Box>}
      <Box mt={24} gap={12} live testID="v5-told">
        <T r="lead">Then your days are</T><T>{told(after)}</T><T c="soft">{cost()}</T>
        <ClashNotes clashes={clash} />
        {rough && !giveRoom && say.verb === 'move' && !rough.sameDay && rough.b.id !== say.id ? <Words testID="v5-room" label={`Give ${title(rough.b).toLowerCase()} a day more`} onPress={() => setGiveRoom(true)} /> : giveRoom ? <Words testID="v5-noroom" label="Leave the other one where it was" onPress={() => setGiveRoom(false)} /> : null}
      </Box>
    </Page>
  ) : undefined;

  const lines = [...Array.from({ length: 5 }, (_, i) => TODAY + i), 7, 9];
  const home = (
    <Page testID="v5-home" foot={!plan.backOn ? <Btn tone="quiet" testID="v5-change" label="Change something" onPress={() => start({})} /> : <Btn testID="v5-return" label="Come back today" onPress={() => week.put(PLAN, { text: 'Welcome back. Your usual week is in place again.', ids: ['lower-0'] })} />}>
      <T r="title">Your week</T>
      {plan.backOn ? <Box mt={14} gap={10}><T r="head">{`You are on a pause until ${when(plan.backOn)}.`}</T><T c="soft">{`${told(plan)} There is nothing to do until then.`}</T><Undo week={week} /></Box> : (
        <Box mt={14} gap={14}>
          {lines.map((d) => {
            const here = onDay(plan, d), it = strengthOn(plan, d), first = d === TODAY; if (!here.length && !first && d !== 3) return null; if (!it && d >= WEEK) return null;
            return (
              <Box key={d}>
                <Text accessibilityRole={it ? 'button' : undefined} accessibilityLabel={it ? `${cap(when(d))}, ${title(it)}. Change` : undefined} testID={`v5-line-${d}`} onPress={it ? () => start({ id: it.id }) : undefined}>
                  <T r={first ? 'head' : 'lead'} c={first ? 'ink' : 'soft'}>{`${cap(when(d))} `}</T><T r={first ? 'head' : 'lead'} style={it ? { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: look.gone } : null}>{it ? title(it).toLowerCase() : here.length ? 'a walk' : 'nothing planned'}</T><T c="soft">{it ? `, about ${minutes(it)} minutes` : ''}</T>
                </Text>
                {week.note && it && week.note.ids[0] === it.id ? <Box mt={8}><Undo week={week} /></Box> : null}
              </Box>
            );
          })}
          {week.note && !lines.some((d) => strengthOn(plan, d)?.id === week.note!.ids[0]) ? <Undo week={week} /> : null}
          {gone ? <Box pt={8}><T c="soft">Monday’s upper body wasn’t done, and that is fine.</T><Box row gap={14}><Words testID="v5-monday" label="Bring it back" onPress={() => start({ id: gone.id })} /><Words testID="v5-let" label="Let it go" c="soft" onPress={() => week.make([{ do: 'leave', id: gone.id }], { text: 'Monday’s upper body is let go.', ids: [] })} /></Box></Box> : null}
        </Box>
      )}
    </Page>
  );
  const onAsk = (heard: Heard) => { go.setTab('plan'); if (heard === 'missed' && gone) start({ id: gone.id }); else if (heard === 'swap') start({ verb: 'trade' }); else if (heard === 'night') start({ verb: 'short', mins: 20 }); else if (heard === 'away') start({ verb: 'pause' }); else start({}); };
  return <Shell go={go} week={week} pages={{ plan: home }} cover={cover} onAsk={onAsk} />;
}
