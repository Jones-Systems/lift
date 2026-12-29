// 10. Clinical: one board for the week. Lifting stands above the line and cardio hangs below it, day by day, so what sits next to
// what is visible at once. The app plans, points out two hard leg days in a row, and moves things with Undo. Learned from
// resource planners, where the clash is drawn before anyone has to look for it.
import { useState } from 'react';
import { View } from 'react-native';
import { BOARD, boardTotals, clashes, clock, DAYS, mins, TALK, TALKS, useUndo, worth, type Block, type Talk } from './cardio';
import { Box, Btn, Elsewhere, I, Level, Rise, Stage, st, StopLine, T, Tabs, Tap, Undone, useEnv, useWalk, type TabId, type VersionProps } from './kit';
import { sp } from './tokens';

const PX = 2.6;
type Moves = 'move' | null;

function Board({ blocks, today, on, pair, onPick, onDay, live }: { blocks: readonly Block[]; today: number; on: string | null; pair: readonly string[]; onPick: (id: string) => void; onDay: ((day: number) => void) | null; live?: { id: string; share: number } }) {
  const { look, short } = useEnv(), up = short ? 76 : 120, down = short ? 76 : 120, k = short ? 1.6 : PX;
  const bar = (b: Block) => {
    const lift = b.lane === 'lift', sel = on === b.id, hot = pair.includes(b.id), high = Math.max(sp.s44, b.minutes * k), share = live?.id === b.id ? live.share : b.done ? 1 : 0;
    return (
      <Tap key={b.id} role="radio" on={sel} label={`${DAYS[b.day]}: ${b.title}, ${mins(b.minutes)}${b.done ? ', done' : ''}`} onPress={() => onPick(b.id)} style={{ height: high, borderRadius: sp.s12, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: lift ? look.quiet2 : look.quiet, borderWidth: sel ? sp.s2 : 0, borderColor: look.ink, outlineStyle: 'solid', outlineWidth: hot ? sp.s2 : 0, outlineOffset: sp.s2, outlineColor: look.accent }}>
        <View style={{ height: `${share * 100}%`, backgroundColor: lift ? look.ink : look.accent }} />
        <View style={[st.abs, { left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }]}>{lift ? <I name="dumbbell" size={20} c={share > 0.5 ? look.paper : look.ink} /> : live?.id === b.id ? null : <Level talk={b.talk} size={18} c={share > 0.5 ? look.paper : look.accent} />}</View>
      </Tap>
    );
  };
  return (
    <Box row g={4}>
      {DAYS.map((d, day) => {
        const lifts = blocks.filter((b) => b.day === day && b.lane === 'lift'), moves = blocks.filter((b) => b.day === day && b.lane === 'move'), label = <View style={{ height: sp.s32, borderRadius: sp.s16, alignItems: 'center', justifyContent: 'center', backgroundColor: onDay ? look.quiet2 : day === today ? look.accent : undefined }}><T s={16} f="strong" c={!onDay && day === today ? look.onAccent : look.ink} lh={1.2} cap={1.1}>{d.slice(0, 3)}</T></View>;
        return (
          <Box key={d} flex={1} g={6}>
            <Box h={up} ju="flex-end" g={3}>{lifts.map(bar)}</Box>
            {onDay ? <Tap label={`Move to ${d}`} onPress={() => onDay(day)}>{label}</Tap> : label}
            <Box minH={down} g={3}>{moves.map(bar)}</Box>
          </Box>
        );
      })}
    </Box>
  );
}

export default function V10({ start }: VersionProps) {
  const { look, short } = useEnv(), [tab, setTab] = useState<TabId>('plan'), today = start === 'missed' ? 4 : start === 'later' ? 6 : 2;
  const book = useUndo<readonly Block[]>(() => (start === 'missed' ? BOARD.map((b) => (b.id === 'hills' ? { ...b, talk: 'talk', legs: false, title: 'Flat walk', done: true } : b)) : start === 'done' ? BOARD.map((b) => (b.id === 'hills' ? { ...b, talk: 'talk', legs: false, title: 'Flat walk', done: true } : b)) : start === 'later' ? BOARD.map((b) => ({ ...b, done: true, day: b.id === 'hills' ? 5 : b.id === 'ride' ? 2 : b.day })) : start === 'moving' ? BOARD.map((b) => (b.id === 'hills' ? { ...b, talk: 'talk', legs: false, title: 'Flat walk' } : b)) : BOARD));
  const [on, setOn] = useState<string | null>(start === 'missed' ? 'swim' : start === 'moving' || start === 'done' ? 'hills' : null), [mode, setMode] = useState<Moves>(null), [options, setOptions] = useState(start === 'clash'), [live, setLive] = useState(start === 'moving'), [run, setRun] = useState(true), [at, setAt] = useWalk(start === 'moving' ? 14 * 60 : 0, live && run, 40), [asked, setAsked] = useState(start === 'done'), [again, setAgain] = useState(start === 'later'), [copied, setCopied] = useState(false);
  const blocks = book.value, picked = blocks.find((b) => b.id === on) ?? null, clash = clashes(blocks)[0] ?? null, sum = boardTotals(blocks), missed = picked && picked.lane === 'move' && !picked.done && picked.day < today;
  if (tab !== 'plan') return <Elsewhere tab={tab} onGo={setTab} lead={{ title: today === 2 ? 'Today’s walk' : 'Upper body today', line: 'See it on the week’s board', to: 'plan' }} />;
  const edit = (id: string, patch: Partial<Block>, said: string) => { book.change((all) => all.map((b) => (b.id === id ? { ...b, ...patch } : b)), said, id); setMode(null); setOptions(false); };
  const swap = () => { book.change((all) => all.map((b) => (b.id === 'hills' ? { ...b, day: 5 } : b.id === 'ride' ? { ...b, day: 2 } : b)), 'Hill walk is on Saturday, the flat ride is today.', 'board'); setOptions(false); setOn(null); };

  const panel = live && picked ? (
    <Rise id="live" style={{ gap: sp.s10, paddingTop: sp.s12 }}>
      <Box row ju="space-between"><T s={20} f="strong">{picked.title}</T><T s={20}>{at < picked.minutes * 60 ? `${Math.ceil(picked.minutes - at / 60)} min left` : 'Past the plan'}</T></Box><T s={short ? 72 : 104} f="display" num lh={1}>{clock(at)}</T>
      <T s={20}>{TALK[picked.talk].counts === 2 ? 'Up hard, down easy.' : 'Slow enough to talk the whole way.'} It fills in on the board as you go.</T><T s={16} c={look.soft}>Sample, sped up</T>
    </Rise>
  ) : again ? (
    <Rise id="again" style={{ gap: sp.s12, paddingTop: sp.s12 }}>
      <T s={26} f="display">{copied ? 'Next week is set.' : 'Use this week again?'}</T>
      <T>{copied ? 'Same lifting days. The hill is on Saturday, away from heavy legs. Nothing starts by itself.' : 'You moved the hill walk away from leg day. That change comes along.'}</T>
      {copied ? <View style={st.row}><Btn kind="text" icon="undo-2" label="Undo" onPress={() => { book.undo(); setCopied(false); }} /></View> : <Box row g={8} wrap><Btn small label="Yes, copy it" onPress={() => { book.change((all) => all.map((b) => ({ ...b, done: false })), 'Copied.', 'again'); setCopied(true); }} /><Btn small kind="quiet" label="Ten minutes less a day" onPress={() => { book.change((all) => all.map((b) => ({ ...b, done: false, minutes: b.lane === 'move' ? Math.max(10, b.minutes - 10) : b.minutes })), 'Copied, ten minutes shorter.', 'again'); setCopied(true); }} /></Box>}
    </Rise>
  ) : options && clash ? (
    <Rise id="options" style={{ gap: sp.s8, paddingTop: sp.s12 }}>
      <T s={24} f="display">Two hard leg days in a row</T><T>{clash[0].title} on {DAYS[clash[0].day]}, then {clash[1].title.toLowerCase()} on {DAYS[clash[1].day]}. Tired legs make a steep path harder than it needs to be.</T>
      <Btn small label="Swap it with Saturday’s flat ride" onPress={swap} /><Btn small kind="quiet" label="Walk on the flat instead" onPress={() => edit('hills', { talk: 'talk', legs: false, title: 'Flat walk' }, 'Now a flat walk at talking pace.')} /><Btn small kind="text" label="Leave it, my legs are fine" onPress={() => edit('hills', { legs: false }, 'Left as planned.')} />
    </Rise>
  ) : picked ? (
    <Rise id={`${picked.id}${mode}${asked}`} style={{ gap: sp.s10, paddingTop: sp.s12 }}>
      <Box row g={12} al="center"><Box flex={1}><T s={26} f="display">{picked.title}</T><T c={look.soft}>{DAYS[picked.day]}, {mins(picked.minutes)}{picked.lane === 'move' ? `. ${TALK[picked.talk].short}` : ''}{picked.done ? '. Done' : ''}</T></Box><Tap label="Close" onPress={() => { setOn(null); setMode(null); setAsked(false); }} style={st.round}><I name="x" c={look.soft} /></Tap></Box>
      {mode === 'move' ? <T f="strong">Tap a day on the board.</T> : picked.lane === 'lift' ? <T>{picked.done ? 'Lifted. Anything steep or hard on the legs waits until Thursday.' : 'Upper body leaves your legs alone, so a ride or walk can sit next to it.'}</T>
        : missed ? <><T>It’s Friday and this didn’t happen. That’s fine. What now?</T><Box row g={8} wrap><Btn small label="Put it on Sunday" onPress={() => edit(picked.id, { day: 6 }, `${picked.title} is on Sunday.`)} /><Btn small kind="quiet" label="Make it a walk today" onPress={() => edit(picked.id, { day: 4, title: 'Flat walk', minutes: 20 }, 'A 20 minute walk, today.')} /><Btn small kind="quiet" label="Leave it out" onPress={() => { book.change((all) => all.filter((b) => b.id !== picked.id), `${picked.title} left out this week.`, 'board'); setOn(null); }} /></Box></>
          : picked.done ? <Box g={8}><T f="strong">{asked ? 'How did it feel?' : 'Felt different? Change it.'}</T><Box row g={6}>{TALKS.map((t: Talk) => <Tap key={t} role="radio" on={picked.talk === t} label={TALK[t].say} onPress={() => edit(picked.id, { talk: t, legs: t === 'words' }, `${TALK[t].short}. Counts as ${worth(picked.minutes, t)}.`)} style={{ flex: 1, borderRadius: look.radius, backgroundColor: picked.talk === t ? look.quiet2 : look.quiet, padding: sp.s12, minHeight: sp.s72 }}><Box g={6}><Level talk={t} size={22} /><T s={16} f="strong" lh={1.2}>{t === 'sing' ? 'Could sing' : t === 'talk' ? 'Could talk' : 'A few words'}</T></Box></Tap>)}</Box>{picked.talk === 'words' ? <T>Harder than planned, the day after heavy legs. Tomorrow’s swim stays; the rest of the week is easy on the legs.</T> : null}</Box>
            : <Box row g={8} wrap>{picked.day === today ? <Btn small icon="play" label="Start" onPress={() => { setAt(0); setLive(true); }} /> : null}<Btn small kind="quiet" label="Move" onPress={() => setMode('move')} /><Btn small kind="quiet" label="10 min less" disabled={picked.minutes <= 10} onPress={() => edit(picked.id, { minutes: picked.minutes - 10 }, `${picked.title}: ${mins(picked.minutes - 10)}.`)} /><Btn small kind="quiet" label="Take out" onPress={() => { book.change((all) => all.filter((b) => b.id !== picked.id), `${picked.title} taken out.`, 'board'); setOn(null); }} /></Box>}
    </Rise>
  ) : clash ? (
    <Rise id="clash" style={{ paddingTop: sp.s12 }}><Tap label="Two hard leg days in a row. See ways to fix it" onPress={() => setOptions(true)} style={{ backgroundColor: look.quiet, borderRadius: look.radius, padding: sp.s16 }}><Box row g={12} al="center"><I name="info" c={look.accent} /><Box flex={1}><T f="strong">Two hard leg days in a row</T><T s={16}>Heavy legs, then a hill walk. See ways around it.</T></Box><I name="chevron-right" c={look.soft} /></Box></Tap></Rise>
  ) : (
    <Rise id="clear" style={{ gap: sp.s4, paddingTop: sp.s12 }}><T s={24} f="display">Nothing gets in the way of anything.</T><T c={look.soft}>Tap any bar to start, move or change it.</T></Rise>
  );

  return (
    <Stage time={start === 'missed' ? '9:05' : start === 'later' ? '6:40' : '12:20'} tabs={live ? undefined : <Tabs at="plan" onGo={setTab} />} foot={live && picked ? (
      <Box g={8}><Box row g={8}><Btn grow kind="quiet" label={run ? 'Pause' : 'Carry on'} onPress={() => setRun(!run)} /><Btn grow label="Finish" onPress={() => { edit(picked.id, { done: true, minutes: Math.max(1, Math.round(at / 60)) }, `${picked.title} is done.`); setLive(false); setAsked(true); }} /></Box><StopLine /></Box>
    ) : undefined}>
      <Box g={short ? 8 : 14} pt={short ? 4 : 12}>
        {live ? null : <Box row al="flex-end" g={20} wrap>
          <Box><T s={40} f="display" num head label={`${sum.planned} minutes planned`}>{sum.planned}</T><T s={16} c={look.soft}>min planned</T></Box><Box><T s={40} f="display" num>{sum.done}</T><T s={16} c={look.soft}>of about 150 done</T></Box><Box><T s={40} f="display" num>{sum.lifts}</T><T s={16} c={look.soft}>lifting days</T></Box>
        </Box>}
        <Board blocks={blocks} today={today} on={on} pair={clash && !live ? [clash[0].id, clash[1].id] : []} onPick={(id) => { if (live) return; setAgain(false); setOptions(false); setMode(null); setAsked(false); setOn(on === id ? null : id); }} live={live && picked ? { id: picked.id, share: Math.min(1, at / 60 / picked.minutes) } : undefined}
          onDay={mode === 'move' && picked ? (day) => edit(picked.id, { day }, `${picked.title} moved to ${DAYS[day]}.`) : null} />
        {book.said && !live && !again ? <Undone said={book.said} onUndo={() => { book.undo(); setAsked(false); }} /> : null}
        {panel}
        {again || live || picked || options ? null : <T s={16} c={look.soft}>Lifting above the line, cardio below. Taller is longer. Hard minutes count twice, easy strolls aren’t in the 150.</T>}
      </Box>
    </Stage>
  );
}
