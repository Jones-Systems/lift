// 5. Refined: start from the real movement, slide through it, and mark the moment where it gets hard. Only that part is
// practiced, and the mark travels toward the end.
import { useState } from 'react';
import { amount, goodDays, MOVEMENTS, MOVE_IDS, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, I, More, Review, Rise, Soft, Stage, T, Tap, Title, Undo, useEnv, useRoomy, type TabId, type VersionProps } from './kit';
import { CanDo, Days, dayWords, keptLine, Practice, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';
import { Scrub } from './scrub';

/** The movement in parts: up to where each goes, what to call it, and the step that practices it. */
const PARTS: Readonly<Record<MoveId, readonly (readonly [until: number, name: string, step: number])[]>> = {
  floor: [[0.2, 'Leaning out of sitting', 3], [0.45, 'Rolling up onto one knee', 3], [0.68, 'Leaving the floor from one knee', 1], [0.86, 'Rising over the front foot', 2], [1, 'Standing up', 0]],
  squat: [[0.35, 'The first bit down', 0], [0.6, 'Chair height', 0], [0.8, 'Below a chair', 1], [0.94, 'Near the bottom', 2], [1, 'Staying at the bottom', 3]],
  push: [[0.3, 'The top', 0], [0.6, 'Halfway down', 1], [0.88, 'Near the floor', 2], [1, 'The floor, and back up', 3]],
  hang: [[0.2, 'Holding on, toes on the step', 1], [0.5, 'Letting your arms take over', 2], [0.85, 'Feet leaving the step', 3], [1, 'Staying there', 3]],
};
const partAt = (move: MoveId, at: number) => PARTS[move].find(([until]) => at <= until) ?? PARTS[move][PARTS[move].length - 1];
const upper = (words: string) => words[0].toUpperCase() + words.slice(1);
type V = 'home' | 'pick' | 'check' | 'mark' | 'go' | 'real' | 'can';
type S = { view: V; tab: TabId | null; move: MoveId | null; why: number; at: number | null; before: number | null; days: number[]; gap: boolean; kept: string | null };
const base: S = { view: 'home', tab: 'today', move: 'floor', why: 0, at: 0.6, before: 0.34, days: [2, 5], gap: false, kept: null };
const NONE = { at: null, before: null } as const;
const STARTS: Record<string, Partial<S>> = {
  today: {}, start: { move: null, ...NONE }, choose: { view: 'pick', move: null, ...NONE }, check: { view: 'check', ...NONE }, mark: { view: 'mark', ...NONE }, home: { tab: null }, practice: { view: 'go' },
  again: { view: 'mark' }, gap: { tab: null, gap: true }, real: { view: 'real' }, can: { view: 'can' }, later: { kept: MOVEMENTS.floor.after[0] },
};

export default function V5({ start }: VersionProps) {
  const { look, short } = useEnv(), roomy = useRoomy(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, [slide, setSlide] = useState(s.at ?? 0.15);
  const home = (patch: Partial<S> = {}) => keep.set({ view: 'home', tab: null, ...patch });
  if (s.view === 'pick') return (
    <Stage onBack={() => keep.set({ view: 'home', tab: 'today' })} back="Today"><Title>I want to be able to</Title>
      <Box mt={10}>{MOVE_IDS.map((id) => (
        <Tap key={id} label={MOVEMENTS[id].name} onPress={() => keep.set({ move: id, view: 'check', why: 0, days: goodDays(id) })}><Box row al="center" g={16} min={short ? 88 : 112}><Box flex={1}><T s={24} f="display">{MOVEMENTS[id].can.replace(/your/g, 'my')}</T></Box><Still pose={MOVEMENTS[id].real} at={id === 'floor' ? 0 : 1} height={id === 'push' ? 62 : 96} /></Box></Tap>
      ))}</Box></Stage>
  );
  if (s.view === 'check' && m) return (
    <Stage onBack={() => keep.set({ view: 'pick' })}><Title>{m.check.ask}</Title><Box mt={8}><T>{m.check.how}</T></Box><Person pose={m.check.pose} height={short ? 170 : 250} label={m.check.ask} />
      <Box mt={10} g={8}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => { if (i === 2) keep.set({ view: 'home', tab: 'today', move: null }); else { setSlide(0.1); keep.set({ view: 'mark' }); } }} /><Review move={m.id} /></Box></Stage>
  );
  if (s.view === 'mark' && m && s.move) {
    const name = partAt(s.move, slide)[1], was = s.at;
    const put = () => {
      if (was === null) { keep.set({ view: 'home', tab: null, at: slide, before: null }); return; }
      keep.change({ view: 'home', tab: null, before: was, at: slide, gap: false }, slide > was + 0.02 ? 'Your mark moved further along' : slide < was - 0.02 ? 'Your mark is earlier today, so practice is gentler' : 'Same place as before');
    };
    return (
      <Stage scroll={false} onBack={() => (was === null ? keep.set({ view: 'check' }) : home())} foot={<Box g={4}><Btn label="It gets hard here" onPress={put} /><Btn kind="text" label="None of it is hard" onPress={() => keep.set({ view: 'real' })} /></Box>}>
        <Box flex={1} ju="space-between">
          <Box g={6}><Title>{was === null ? 'Where does it get hard?' : 'And where is it hard now?'}</Title><Soft>Slide through it and stop where you’d want your hands, or a rest.</Soft></Box>
          <Person pose={m.real} at={slide} height={roomy ? (short ? 120 : 150) : short ? 200 : 330} label={`${m.name}: ${name}`} />
          <Box g={2}><T s={22} f="display" center live>{name}</T><Scrub value={slide} onChange={setSlide} label="Through the movement" words={name} marks={was === null ? [] : [was]} /><Box row ju="space-between"><Soft s={16}>Start</Soft><Soft s={16}>{s.move === 'floor' ? 'Standing' : 'All the way'}</Soft></Box></Box>
        </Box>
      </Stage>
    );
  }
  if (s.view === 'go' && s.move && m && s.at !== null) {
    const [, name, i] = partAt(s.move, s.at);
    return <Practice move={s.move} step={m.steps[i]} share={s.gap ? 0.5 : 1} note={`For the part you marked: ${name.toLowerCase()}.`} onLeave={() => home()} onDone={() => keep.change({ view: 'home', tab: null, gap: false }, 'Practiced. Move your mark whenever it feels different')} />;
  }
  if (s.view === 'real' && s.move) return <RealTry move={s.move} lead="Then try all of it" onDid={() => keep.set({ view: 'can' })} onNearly={() => { setSlide(0.86); keep.set({ view: 'mark' }); }} onNot={() => home()} />;
  if (s.view === 'can' && s.move) return <CanDo move={s.move} onPick={(kept) => keep.set({ kept, view: 'home', tab: 'today' })} />;
  if (s.tab) {
    const open = () => (s.kept ? keep.set({ view: 'pick', kept: null, move: null, ...NONE }) : home());
    return (
      <Elsewhere tab={s.tab} onGo={(tab) => keep.set({ tab })} entry={s.tab !== 'today' ? undefined : !m || s.at === null ? (
        <Box g={10}><T s={24} f="display">Is there one thing you’d like to be able to do?</T><Btn small label="Yes, let me choose" onPress={() => keep.set({ view: 'pick' })} /></Box>
      ) : (
        <Tap label={`${m.name}. Open`} onPress={open}><Box row al="center" g={14}><Box flex={1} g={2}><T s={24} f="display">{s.kept ? `You can ${m.can}` : m.short}</T><Soft>{s.kept ? `${keptLine(s.kept)} Tap to choose something new.` : `Four minutes ${dayWords(s.days)}`}</Soft></Box><Still pose={m.real} at={s.move === 'floor' ? 0 : 1} height={s.move === 'push' ? 62 : 92} /></Box></Tap>
      )} />
    );
  }
  if (!m || !s.move || s.at === null) return <Stage foot={<Btn label="Choose something" onPress={() => keep.set({ view: 'pick' })} />}><Title>Nothing marked yet</Title></Stage>;
  const [, name, i] = partAt(s.move, s.at), x = m.steps[i];
  return (
    <Stage id="home" onBack={() => keep.set({ tab: 'today' })} back="Today" foot={<Btn label="Practice this part" onPress={() => keep.set({ view: 'go' })} />}>
      <Title>{m.name}</Title><Box mt={6}><Person pose={m.real} at={s.at} height={short ? 160 : 260} label={`Where it gets hard: ${name}`} /></Box>
      <Tap label={`Your mark: ${name}. Move it`} onPress={() => { setSlide(s.at ?? 0.5); keep.set({ view: 'mark' }); }}><Mark at={s.at} before={s.before} /></Tap>
      <Undo said={keep.said} onUndo={keep.undo} />
      {s.gap ? <Rise><Box my={8}><T>You’ve been away nine days. Do half as much today. If your mark feels wrong, move it.</T></Box></Rise> : null}
      <Box g={4} mt={6}><T s={23} f="display">{name}</T><T>{`${x.how} ${upper(amount(x, s.gap ? 0.5 : 1))}.`}</T><Soft>{`${x.help}.`}</Soft></Box>
      <Box mt={6}>
        <Btn kind="text" left label="Move my mark" onPress={() => { setSlide(s.at ?? 0.5); keep.set({ view: 'mark' }); }} />
        <More label={`Practice ${dayWords(s.days)}`}><Days move={s.move} on={s.days} onChange={(days) => keep.set({ days })} /></More>
        <More label="Why I’m doing this"><Choices of={m.whys.map((w, j) => [j, w] as const)} at={s.why} onPick={(why) => keep.set({ why })} /></More>
        <Btn kind="text" left label="Try all of it" onPress={() => keep.set({ view: 'real' })} />
      </Box>
    </Stage>
  );
}
/** What is easy, up to the mark. Where the mark was before stays on the line as a small ring. */
function Mark({ at, before }: { at: number; before: number | null }) {
  const { look } = useEnv();
  return (
    <Box style={{ height: 40, justifyContent: 'center' }}>
      <Box h={8} r={4} bg={look.deep}><Box h={8} r={4} w={`${at * 100}%`} bg={look.accent} /></Box>
      {before !== null ? <Box style={{ position: 'absolute', left: `${before * 100}%`, width: 14, height: 14, marginLeft: -7, borderRadius: 7, borderWidth: 3, borderColor: look.accent, backgroundColor: look.paper }} /> : null}
      <Box al="center" ju="center" style={{ position: 'absolute', left: `${at * 100}%`, marginLeft: -15, width: 30, height: 30, borderRadius: 15, backgroundColor: look.accent }}><I name="chevrons-left-right" size={16} c={look.onAccent} /></Box>
    </Box>
  );
}
