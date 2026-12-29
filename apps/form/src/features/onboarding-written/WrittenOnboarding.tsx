// "Written for you": the plan is a document that is written while the person answers. The upper part of the screen is the
// page; the deep part below is where they answer. Every answer becomes a sentence with its reason, earlier sentences stay
// above it, and any of the person's own words can be tapped to change them. Local preview: nothing is saved or sent.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ASK, askFor, partLabel, reasons, RED_FLAGS, rulesFor, sentence, STOPS, WELCOME, type Note } from './copy';
import { MovementPlate } from './figure/MovementPlate';
import { FIGURE_CREDIT, FIGURE_CREDIT_DETAIL } from './figure/movements';
import { FirstWorkout, NOT_STARTED, type Finished, type Progress } from './FirstWorkout';
import { useWrittenFonts } from './fonts';
import { css, ReadingProvider, useReading, Words } from './look';
import { answered, EMPTY, isQuestion, nextScreen, PART, PARTS, previousScreen, QUESTIONS, SAMPLE, SCREENS, screensFor, type Answers, type Question, type Screen } from './model';
import { Fact, Forward, IconTap, Line, Quiet, Sheet, SourceLink, SourceSheet } from './parts';
import { PlanDocument } from './PlanDocument';
import { Ask, Controls } from './Questions';
import { rememberSentences, Sentence, useGlide } from './Sentence';
import { SOURCES, type SourceId } from './sources';
import { dim, ease, size, sp, time } from './tokens';

export type Panel = { kind: 'source'; id: SourceId } | { kind: 'why'; q: Question } | { kind: 'urgent' } | { kind: 'figure' } | { kind: 'sofar' } | { kind: 'account'; returning?: boolean } | null;
export type Undo = Readonly<{ q: Question; was: Answers }> | null;

/** Words soften at the edges of the page instead of being cut by a line. */
const FADE = css({ maskImage: 'linear-gradient(transparent, #000 26px, #000 calc(100% - 34px), transparent)', WebkitMaskImage: 'linear-gradient(transparent, #000 26px, #000 calc(100% - 34px), transparent)' });
const isScreen = (s: string | undefined): s is Screen => (SCREENS as readonly string[]).includes(s ?? '');

export function WrittenOnboarding({ initialScreen }: { initialScreen?: string }) {
  const ready = useWrittenFonts(), start: Screen = isScreen(initialScreen) ? initialScreen : 'welcome';
  const [answers, setAnswers] = useState<Answers>(() => startingAnswers(start));
  if (!ready) return <View style={s.root} />;
  return (
    <ReadingProvider look={answers.look ?? 'standard'}>
      {initialScreen?.startsWith('plate:') ? <PlateCheck move={initialScreen.slice(6)} /> : <Flow start={start} answers={answers} setAnswers={setAnswers} />}
    </ReadingProvider>
  );
}

/** A screen opened directly shows the answers someone would have given on the way there. */
function startingAnswers(start: Screen): Answers {
  if (start === 'welcome') return EMPTY;
  const at = SCREENS.indexOf(start), a: { -readonly [K in keyof Answers]: Answers[K] } = { ...SAMPLE };
  const clear = (q: Question, patch: Partial<Answers>) => { if (SCREENS.indexOf(q) >= at) Object.assign(a, patch); };
  clear('want', { goals: [] }); clear('look', { look: null }); clear('start', { start: null }); clear('week', { days: [], minutes: null }); clear('place', { place: null, kit: [] });
  clear('careful', { areas: [], areasSaid: false }); clear('change', { change: null }); clear('health', { health: null }); clear('body', { age: null, weight: null });
  return a;
}

function Flow({ start, answers: a, setAnswers }: { start: Screen; answers: Answers; setAnswers: (next: Answers) => void }) {
  const { c, calm, stacked } = useReading();
  const [screen, setScreen] = useState<Screen>(start), [settled, setSettled] = useState<readonly Question[]>(() => QUESTIONS.filter((q) => SCREENS.indexOf(q) < SCREENS.indexOf(start)));
  const [undo, setUndo] = useState<Undo>(null), [panel, setPanel] = useState<Panel>(null), [editing, setEditing] = useState<Question | null>(null), [back, setBack] = useState<Screen | null>(null);
  const [stop, setStop] = useState(0), [done, setDone] = useState<Finished | null>(null), [progress, setProgress] = useState<Progress>(NOT_STARTED), [rule, setRule] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }, [screen]);

  // Keyboards and screen readers follow the page: the new question takes the focus, and Space chooses like Enter does.
  const seen = useRef(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (!seen.current) { seen.current = true; return; }
    const head = document.querySelector<HTMLElement>('[data-testid=written-onboarding] [role=heading], [data-testid=written-onboarding] h1, [data-testid=written-onboarding] h2'); if (!head) return;
    head.tabIndex = -1; head.style.outline = 'none'; head.focus({ preventScroll: true });
  }, [screen]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const key = (e: KeyboardEvent) => { const el = e.target as HTMLElement | null; if (e.key === ' ' && el && ['radio', 'checkbox', 'tab', 'link'].includes(el.getAttribute('role') ?? '')) { e.preventDefault(); el.click(); } };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, []);

  const go = useCallback((next: Screen) => { rememberSentences(); setUndo(null); setEditing(null); setScreen(next); }, []);
  const change = useCallback((q: Question, patch: Partial<Answers>) => { if (settled.includes(q)) setUndo((u) => (u?.q === q ? u : { q, was: a })); setAnswers({ ...a, ...patch }); }, [a, setAnswers, settled]);
  const takeBack = () => { if (undo) { setAnswers(undo.was); setUndo(null); } };
  const forward = () => { if (isQuestion(screen) && !settled.includes(screen)) setSettled([...settled, screen]); if (screen === 'careful' && a.areas.length && a.change === null) go('change'); else if (back) { const to = back; setBack(null); go(to); } else go(nextScreen(screen, a)); };
  const skip = () => { if (screen === 'careful') setAnswers({ ...a, areas: [], areasSaid: false, areasPrivate: true, change: null }); if (screen === 'health') setAnswers({ ...a, health: 'private' }); if (screen === 'body') setAnswers({ ...a, age: 'private', weight: null }); };
  const openSource = (id: SourceId) => setPanel({ kind: 'source', id });
  /** From an earlier line: change it here, then return to where you were. */
  const revisit = (q: Question) => { setPanel(null); if (screen === 'plan') setEditing(q); else if (q !== screen) { setBack(screen); go(q); } };

  const glide = useGlide<View>(`${screen}${editing}`, calm);
  // The light of the page warms as the year goes on.
  const tone = screen === 'months' ? [c.read0, c.read1, c.read2, c.read3][stop] : screen === 'rules' ? c.read0 : c.paper;
  const deep = screen === 'welcome' || screen === 'first';
  const stops = STOPS[stop], rules = rulesFor(a), r = rules[rule];

  let page: ReactNode = null, tray: ReactNode = null;
  if (screen === 'welcome') tray = <Welcome onBegin={() => go('want')} onAccount={() => setPanel({ kind: 'account', returning: true })} />;
  else if (screen === 'first') tray = <FirstWorkout progress={progress} setProgress={setProgress} onFigure={() => setPanel({ kind: 'figure' })} a={a} setAnswers={setAnswers} onUrgent={() => setPanel({ kind: 'urgent' })} onLeave={() => go('plan')} onDone={(x) => { setDone(x); setProgress(NOT_STARTED); go('plan'); }} />;
  else if (screen === 'plan') {
    page = <PlanDocument a={a} setAnswers={setAnswers} undo={undo} onUndo={takeBack} editing={editing} onEdit={setEditing} onSource={openSource} onUrgent={() => setPanel({ kind: 'urgent' })} going={Object.values(progress.done).reduce((n, x) => n + x, 0)} onFigure={() => setPanel({ kind: 'figure' })} onStart={() => go('first')} onSave={() => setPanel({ kind: 'account' })} onBack={() => go(previousScreen('plan', a))} done={done} />;
    tray = editing ? <><Ask q={editing} a={a} onHelp={() => setPanel({ kind: 'why', q: editing })} /><Controls q={editing} a={a} change={(p) => change(editing, p)} /><Forward label="Done" icon="check" need={answered(editing, a) || a.areasPrivate || a.health === 'private' ? null : ASK[editing].need} onPress={() => { if (editing === 'careful' && a.areas.length && a.change === null) setEditing('change'); else setEditing(null); }} testID="written-edit-done" /></> : null;
  } else if (isQuestion(screen)) {
    const q = screen, done = answered(q, a), skippable = q === 'careful' || q === 'health' || q === 'body';
    page = <Writing q={q} a={a} undo={undo} onUndo={takeBack} onAnswer={revisit} onSource={openSource} onUrgent={() => setPanel({ kind: 'urgent' })} />;
    tray = (
      <>
        <Ask q={q} a={a} onHelp={() => setPanel({ kind: 'why', q })} />
        <Controls q={q} a={a} change={(p) => change(q, p)} />
        <Forward label={back ? 'Back to where you were' : q === 'body' ? 'Read the whole plan' : 'Continue'} need={done ? null : askFor(q, a).need} onPress={forward} testID="written-continue" />
        {skippable && !done ? <Quiet label="I’d rather not say" color={c.deepInk} onPress={skip} testID="written-skip" style={s.skip} /> : null}
      </>
    );
  } else if (screen === 'months') {
    page = <Reading id="months" segs={stops.lead} body={stops.text} source={stops.source} onSource={openSource} range={stops.range} life={stops.life(a)} foot="From studies, not a promise from form." />;
    tray = <><TrayLead title="What to expect, and when" hint="Tap through the first year." /><Tabs items={STOPS.map((x) => x.tab)} at={stop} onPick={setStop} testID="written-stop" /><Forward label="Continue" onPress={forward} testID="written-continue" /></>;
  } else if (screen === 'rules') {
    const src = SOURCES[r.source];
    page = <Reading id="rules" segs={r.lead} trail={[{ label: src.id === 'who' ? 'What the guideline says' : 'What the study found', text: src.found }, { label: 'What your plan does with it', text: src.use }, { label: 'Where it stops', text: src.limit }]} source={r.source} onSource={openSource} />;
    tray = <><TrayLead title="How a study becomes a line" hint="Three lines from your plan. Tap one." /><Tabs items={rules.map((x) => x.tab)} at={rule} onPick={setRule} testID="written-rule" /><Forward label="Continue" onPress={forward} testID="written-continue" /></>;
  }

  const foot = tray ? (
    <View ref={glide} testID="written-tray" style={[s.tray, deep && s.trayFull, { backgroundColor: c.deep }, css({ backgroundImage: `radial-gradient(130% 90% at 88% -10%, ${c.glow}, transparent 62%), linear-gradient(172deg, ${c.deepTop} 0%, ${c.deep} 66%)` })]}>
      {deep ? tray : <TrayBody>{tray}</TrayBody>}
      <View style={[s.trayBelow, { backgroundColor: c.deep }]} />
    </View>
  ) : null;
  const head = deep || screen === 'plan' ? null : <Header screen={screen} a={a} onBack={() => { if (back) { const to = back; setBack(null); go(to); } else go(previousScreen(screen, a)); }} onSoFar={() => setPanel({ kind: 'sofar' })} />;

  return (
    <View testID="written-onboarding" style={[s.root, { backgroundColor: deep ? c.deep : tone }, css({ overflow: 'clip', transitionProperty: 'background-color', transitionDuration: calm ? '0ms' : '700ms' })]}>
      <View key={screen === 'plan' ? 'plan' : 'write'} style={s.root}>
        {stacked && !deep && screen !== 'plan' ? (
          <>{head}<ScrollView key={screen} style={s.root} contentContainerStyle={s.stacked} showsVerticalScrollIndicator={false}>{page}{foot}</ScrollView></>
        ) : <>{head}{page ? <View style={s.root}>{page}</View> : null}{foot}</>}
      </View>
      {panel ? <Panels panel={panel} a={a} onClose={() => setPanel(null)} onAnswer={revisit} /> : null}
    </View>
  );
}

function TrayBody({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets(), { compact } = useReading();
  return <View style={[s.trayBody, { paddingBottom: insets.bottom + sp.s20 }, compact && s.trayTight]}>{children}</View>;
}

function TrayLead({ title, hint }: { title: string; hint: string }) {
  const { c } = useReading();
  return <View><Words as="heading" header color={c.deepInk}>{title}</Words><Words as="label" color={c.deepSoft}>{hint}</Words></View>;
}

function Tabs({ items, at, onPick, testID }: { items: readonly string[]; at: number; onPick: (i: number) => void; testID: string }) {
  const { c } = useReading();
  return (
    <View accessibilityRole="tablist" style={s.tabs}>
      {items.map((label, i) => (
        <Pressable key={label} testID={`${testID}-${i}`} accessibilityRole="tab" aria-selected={i === at} accessibilityLabel={label} onPress={() => onPick(i)}
          style={({ pressed }) => [s.tab, css({ transitionProperty: 'background-color', transitionDuration: `${time.quick}ms` }), { backgroundColor: i === at ? c.choiceOn : c.choice, borderColor: i === at ? c.choiceOn : c.deepHair }, pressed && s.pressed]}>
          <Words as="ui" strong color={i === at ? c.choiceOnInk : c.deepInk}>{label}</Words>
        </Pressable>
      ))}
    </View>
  );
}

function Header({ screen, a, onBack, onSoFar }: { screen: Screen; a: Answers; onBack: () => void; onSoFar: () => void }) {
  const { c, calm } = useReading(), insets = useSafeAreaInsets(), order = screensFor(a), n = isQuestion(screen) ? PART[screen].n : PART[order.slice(0, order.indexOf(screen)).filter(isQuestion).pop() ?? 'want'].n;
  const label = isQuestion(screen) ? `${n} of ${PARTS}  ·  ${partLabel(screen)}` : 'A short read';
  return (
    <View style={[s.header, { paddingTop: insets.top + sp.s4 }]}>
      <View style={s.headerRow}>
        <IconTap icon="arrow-left" label="Back" onPress={onBack} testID="written-back" />
        <View style={s.headerText} accessible accessibilityRole="progressbar" accessibilityLabel={label} aria-valuemin={0} aria-valuemax={PARTS} aria-valuenow={n}><Words as="label" color={c.soft}>{label}</Words></View>
        <IconTap icon="list" label="Read your plan so far" onPress={onSoFar} testID="written-sofar" />
      </View>
      <View style={[s.progress, { backgroundColor: c.hair }]}><View style={[s.progressOn, { backgroundColor: c.answer, width: `${(n - (isQuestion(screen) ? 0.5 : 0)) / PARTS * 100}%` }, css({ transitionProperty: 'width', transitionDuration: calm ? '0ms' : `${time.tray}ms`, transitionTimingFunction: ease.settle })]} /></View>
    </View>
  );
}

/** The page while it is written: what is settled above, the line being written, and what it changes below. */
function Writing({ q, a, undo, onUndo, onAnswer, onSource, onUrgent }: { q: Question; a: Answers; undo: Undo; onUndo: () => void; onAnswer: (q: Question) => void; onSource: (id: SourceId) => void; onUrgent: () => void }) {
  const { c, stacked, compact } = useReading(), scroll = useRef<ScrollView | null>(null), [room, setRoom] = useState(0), [past, setPast] = useState(0), [lastLine, setLastLine] = useState(0);
  const earlier = QUESTIONS.slice(0, QUESTIONS.indexOf(q)).filter((x) => written(x, a)), notes = reasons(q, a);
  // One whole earlier line stays in view above, or none where there is no room for it.
  const peek = !earlier.length || compact || !lastLine ? 0 : lastLine + size.peek, aim = earlier.length && past ? Math.max(0, past - peek) : 0;
  const run = Platform.OS === 'web' ? useLayoutEffect : useEffect;
  run(() => { scroll.current?.scrollTo({ y: aim, animated: false }); }, [aim, q, room]);
  const body = (
    <>
      <View key={q} style={[s.now, !stacked && room ? { minHeight: room - peek } : null]}>
        <View accessibilityLiveRegion="polite"><Sentence id={q} segs={sentence(q, a)} as="display" header testID="written-sentence" /></View>
        {undo?.q === q ? <Quiet label="Undo this change" icon="undo-2" onPress={onUndo} testID="written-undo" style={s.undo} /> : null}
        {(q === 'change' && a.change && a.change !== 'no') || (q === 'health' && a.health === 'symptoms') ? <Quiet label="When to get urgent care" icon="octagon-alert" onPress={onUrgent} testID="written-urgent" style={s.undo} /> : null}
        <Reasons notes={notes} onSource={onSource} />
      </View>
    </>
  );
  if (stacked) return <View style={s.sheetless}>{body}</View>;
  return (
    <View style={s.root} onLayout={(e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.height)}>
      <ScrollView ref={scroll} testID="written-page" style={[s.root, FADE]} contentContainerStyle={s.pagePad} showsVerticalScrollIndicator={false}>
        <View onLayout={(e) => setPast(e.nativeEvent.layout.height)} style={s.past}>
          {earlier.map((x, i) => <View key={x} onLayout={i === earlier.length - 1 ? (e) => setLastLine(e.nativeEvent.layout.height) : undefined}><Line id={x} segs={sentence(x, a)} as="note" color={c.soft} onPress={() => onAnswer(x)} /></View>)}
        </View>
        {body}
      </ScrollView>
    </View>
  );
}
const written = (q: Question, a: Answers) => (q === 'change' ? a.areas.length > 0 && a.change !== null : answered(q, a));

export function Reasons({ notes, onSource }: { notes: readonly Note[]; onSource: (id: SourceId) => void }) {
  const { c } = useReading();
  return (
    <>
      {notes.map((x) => (
        <View key={x.label} style={s.note}>
          <Words as="label" strong color={c.soft}>{x.label}</Words>
          <Sentence id={`note-${x.label}`} as="body" segs={[{ t: x.text }]} />
          {x.source ? <SourceLink id={x.source} onOpen={onSource} /> : null}
        </View>
      ))}
    </>
  );
}

function Reading({ id, segs, body, trail, source, onSource, range, life, foot }: { id: string; segs: Parameters<typeof Sentence>[0]['segs']; body?: string; trail?: readonly { label: string; text: string }[]; source: SourceId; onSource: (id: SourceId) => void; range?: (typeof STOPS)[number]['range']; life?: string; foot?: string }) {
  const { c, stacked } = useReading();
  const inner = (
    <View style={[s.now, s.reading]}>
      <Sentence id={id} segs={segs} as="display" header />
      {range ? <Range key={range.what} {...range} /> : null}
      {body ? <Sentence id={`${id}-body`} as="body" segs={[{ t: body }]} /> : null}
      {trail?.map((x) => <Fact key={x.label} label={x.label} text={x.text} />)}
      {life ? <View style={s.note}><Words as="label" strong color={c.soft}>What that can look like</Words><Sentence id={`${id}-life`} as="body" segs={[{ t: life }]} /></View> : null}
      <View><SourceLink id={source} onOpen={onSource} />{foot ? <Words as="small" color={c.soft}>{foot}</Words> : null}</View>
    </View>
  );
  if (stacked) return <View style={s.sheetless}>{inner}</View>;
  return (
    <View style={s.root}>
      <ScrollView testID="written-page" style={[s.root, FADE]} contentContainerStyle={s.pagePad} showsVerticalScrollIndicator={false}>{inner}</ScrollView>
    </View>
  );
}

/** How far apart people were. The numbers stand above the band they belong to. */
function Range({ from, to, what, mark }: { from: string; to: string; what: string; mark?: number }) {
  const { c, calm } = useReading(), bar = useRef<View | null>(null);
  useEffect(() => {
    const el = bar.current as unknown as HTMLElement | null; if (Platform.OS !== 'web' || calm || typeof el?.animate !== 'function') return;
    el.animate([{ clipPath: 'inset(-12px 100% -12px 0)' }, { clipPath: 'inset(-12px -12px -12px 0)' }], { duration: time.grow, easing: ease.settle });
  }, [calm]);
  return (
    <View style={s.range} accessible accessibilityLabel={`${what}: from ${from} to ${to}`}>
      <View style={s.rangeEnds}><Words as="heading" color={c.answer}>{from}</Words><Words as="heading" color={c.answer}>{to}</Words></View>
      <View ref={bar} style={[s.rangeBar, { backgroundColor: c.answer }, css({ backgroundImage: `linear-gradient(90deg, ${c.mist}, ${c.answer})` })]}>{mark === undefined ? null : <View style={[s.rangeMark, { left: `${mark * 100}%`, backgroundColor: c.paper, borderColor: c.ink }]} />}</View>
      <Words as="small" color={c.soft}>{what}</Words>
    </View>
  );
}

function Welcome({ onBegin, onAccount }: { onBegin: () => void; onAccount: () => void }) {
  const { c, calm } = useReading(), insets = useSafeAreaInsets(), [line, setLine] = useState(0);
  useEffect(() => {
    if (calm || line >= WELCOME.length - 1) return undefined;
    const t = setTimeout(() => setLine(line + 1), 3400); return () => clearTimeout(t);
  }, [calm, line]);
  return (
    <ScrollView style={s.root} contentContainerStyle={[s.welcome, { paddingTop: insets.top + sp.s28, paddingBottom: insets.bottom + sp.s20 }]} showsVerticalScrollIndicator={false}>
      <Words as="heading" color={c.deepInk}>form</Words>
      <View style={s.welcomeMid}>
        <View style={s.welcomeLine}><Sentence id="welcome" segs={WELCOME[line]} as="title" color={c.deepInk} answerColor={c.blank} header testID="written-welcome" /></View>
        <Words as="body" color={c.deepSoft}>Answer a few questions and read your plan as it is written. Every part comes with its reason, and the studies are open to read.</Words>
      </View>
      <View style={s.welcomeFoot}>
        <Words as="label" color={c.deepSoft}>Strength and movement for people 35 to 75. About three minutes. No account needed to begin.</Words>
        <Forward label="Begin" onPress={onBegin} testID="written-begin" />
        <Quiet label="I already have an account" color={c.deepInk} onPress={onAccount} testID="written-account" />
      </View>
    </ScrollView>
  );
}

function Panels({ panel, a, onClose, onAnswer }: { panel: NonNullable<Panel>; a: Answers; onClose: () => void; onAnswer: (q: Question) => void }) {
  const { c } = useReading(), [said, setSaid] = useState<string | null>(null);
  switch (panel.kind) {
    case 'source': return <SourceSheet id={panel.id} onClose={onClose} />;
    case 'why': return <Sheet title="Why we ask" onClose={onClose} testID="written-why-sheet"><Words as="body">{askFor(panel.q, a).why}</Words></Sheet>;
    case 'urgent':
      return (
        <Sheet title="Get help now" onClose={onClose} testID="written-urgent-sheet">
          <Words as="body">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Words>
          {RED_FLAGS.map((x) => <Words key={x} as="body" style={s.flag}>{x}.</Words>)}
          <Words as="label" color={c.soft}>form can’t assess symptoms. If you’re unsure, contact a clinician.</Words>
        </Sheet>
      );
    case 'figure':
      return (
        <Sheet title="About the figure" onClose={onClose} testID="written-figure-sheet">
          <Words as="body">One person shows every movement, drawn for this app from open body data. Drag to see it from any side.</Words>
          <Words as="note" color={c.soft}>{FIGURE_CREDIT}</Words>
          <Words as="note" color={c.soft}>{FIGURE_CREDIT_DETAIL}</Words>
        </Sheet>
      );
    case 'sofar': {
      const done = QUESTIONS.filter((q) => written(q, a) || (q === 'body' && a.age !== null));
      return (
        <Sheet title="Your plan so far" onClose={onClose} testID="written-sofar-sheet">
          {done.length ? <><Words as="label" color={c.soft}>Tap the green words to change them.</Words>{done.map((q) => <Line key={q} id={`sofar-${q}`} segs={sentence(q, a)} as="body" onPress={() => onAnswer(q)} />)}</> : <Words as="body">Nothing is written yet. Your first answer begins it.</Words>}
        </Sheet>
      );
    }
    case 'account':
      return (
        <Sheet title={panel.returning ? 'Welcome back' : 'Save your plan'} onClose={onClose} testID="written-account-sheet">
          <Words as="body">{panel.returning ? 'Sign in and your plan opens where you left it.' : 'Saving creates your account, so your plan and history follow you to a new phone. Until then your answers, including anything about your health, stay on this one.'}</Words>
          {said ? <Words as="label" strong color={c.answer} accessibilityLiveRegion="polite">{said}</Words> : null}
          <View style={s.accounts}>
            <Forward onPaper icon={null} label="Continue with Apple" onPress={() => setSaid('Apple sign-in opens here in the app. This is a preview, so nothing was created.')} testID="written-apple" />
            <Forward onPaper icon={null} label="Continue with email" onPress={() => setSaid('Email sign-in opens here in the app. This is a preview, so nothing was created.')} testID="written-email" />
            <Quiet label="Not now" onPress={onClose} testID="written-not-now" />
          </View>
        </Sheet>
      );
  }
}

function PlateCheck({ move }: { move: string }) {
  const { c, calm } = useReading();
  return <View style={[s.root, { backgroundColor: c.paper }]}><View style={s.plate}><MovementPlate move={move} mode="play" reduceMotion={calm} background={c.paper} label={move} testID="plate" /></View></View>;
}

const s = StyleSheet.create({
  root: { flex: 1 }, pressed: { opacity: dim.pressed }, stacked: { flexGrow: 1, justifyContent: 'space-between' }, sheetless: { paddingHorizontal: size.margin, paddingBottom: sp.s24 },
  header: { paddingHorizontal: sp.s12, gap: sp.s2 }, headerRow: { flexDirection: 'row', alignItems: 'center' }, headerText: { flex: 1, alignItems: 'center' },
  progress: { height: size.progress, borderRadius: size.progress, marginHorizontal: sp.s16, overflow: 'hidden' }, progressOn: { height: size.progress, borderRadius: size.progress },
  pagePad: { paddingHorizontal: size.margin, maxWidth: size.maxText, width: '100%', alignSelf: 'center' }, past: { gap: sp.s4, paddingTop: sp.s24 },
  now: { paddingTop: sp.s20, paddingBottom: sp.s32, gap: sp.s16 }, reading: { paddingTop: sp.s28 }, note: { gap: sp.s2 }, undo: { alignSelf: 'flex-start', paddingHorizontal: sp.s0, marginTop: -sp.s12, marginBottom: -sp.s8 },
  tray: { borderTopLeftRadius: size.sheet, borderTopRightRadius: size.sheet }, trayFull: { flex: 1, borderTopLeftRadius: 0, borderTopRightRadius: 0 }, trayBelow: { position: 'absolute', top: size.under, left: 0, right: 0, height: size.below, zIndex: -1 },
  trayBody: { paddingHorizontal: size.trayMargin, paddingTop: sp.s20, gap: sp.s16, width: '100%', maxWidth: size.maxText, alignSelf: 'center' }, trayTight: { paddingHorizontal: sp.s16, paddingTop: sp.s14, paddingBottom: sp.s14, gap: sp.s12 }, skip: { marginTop: -sp.s8, marginBottom: -sp.s8 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 }, tab: { minHeight: size.target, borderRadius: size.pill, borderWidth: size.hair, paddingHorizontal: sp.s16, justifyContent: 'center' },
  range: { gap: sp.s6 }, rangeEnds: { flexDirection: 'row', justifyContent: 'space-between' }, rangeBar: { height: size.range, borderRadius: size.range }, rangeMark: { position: 'absolute', top: -size.rangeDot, width: size.range + size.rangeDot * 2, height: size.range + size.rangeDot * 2, borderRadius: size.range, borderWidth: size.rangeDot, marginLeft: -size.range },
  welcome: { flexGrow: 1, paddingHorizontal: size.margin, justifyContent: 'space-between', gap: sp.s32 }, welcomeMid: { gap: sp.s24 }, welcomeLine: { minHeight: sp.s48 * 4, justifyContent: 'flex-end' }, welcomeFoot: { gap: sp.s16 },
  flag: { paddingLeft: sp.s16 }, accounts: { gap: sp.s10 }, plate: { height: size.plate + sp.s56 },
});
