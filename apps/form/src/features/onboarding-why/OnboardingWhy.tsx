// ON6 "A little book of why": the whole first run as a pop-up picture book. Each page asks one thing and shows
// one small moving reason it matters for daily life. Curious people pull the tab or open the flap; everyone
// else answers and goes. Local and fictional: nothing is saved, sent or started here.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TOPICS, type TopicId } from './facts';
import { BookLookProvider, PageSlide, PaperButton, SheetColor, Stage, Stitches, T, useBook, useMechanism } from './kit';
import { nextPage, PAGE_IDS, PAGE_TITLE, pageReady, QUESTIONS, questionNumber, SAMPLE_ANSWERS, SKIPPABLE, START_ANSWERS, type Answers, type PageId, type Update } from './model';
import { PageBody, type PageProps } from './pages';
import { SCENES } from './scenes';
import { geo, paint, sp, type } from './tokens';
import { WhyFlap } from './WhyFlap';

export const PAGE_ID = 'onboarding-why';

function topicFor(page: PageId, a: Answers): TopicId {
  if (page === 'goal') return a.goals.length ? a.goals[a.goals.length - 1] : 'goal';
  if (page === 'check' || page === 'pause') return 'careful';
  return page;
}

function announce(page: PageId) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen: PAGE_TITLE[page] }, '*');
}

export function OnboardingWhy({ initialPage }: { initialPage?: string }) {
  const start = Math.max(0, PAGE_IDS.indexOf(initialPage as PageId));
  const [answers, setAnswers] = useState<Answers>(() => (start > 1 ? { ...SAMPLE_ANSWERS, worsening: PAGE_IDS[start] === 'pause' ? 'yes' : PAGE_IDS[start] === 'check' ? null : SAMPLE_ANSWERS.worsening } : START_ANSWERS));
  return (
    <BookLookProvider look={answers.look}>
      <Book start={PAGE_IDS[start]} answers={answers} setAnswers={setAnswers} />
    </BookLookProvider>
  );
}

function Book({ start, answers, setAnswers }: { start: PageId; answers: Answers; setAnswers: (next: (a: Answers) => Answers) => void }) {
  const book = useBook();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // The trail of pages actually visited, so Back retraces it and no answer is ever lost.
  const [trail, setTrail] = useState<readonly PageId[]>([start]);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [why, setWhy] = useState<TopicId | null>(null);
  const page = trail[trail.length - 1];
  const topicId = topicFor(page, answers);
  const topic = TOPICS[topicId];
  const scene = SCENES[topicId];
  const p = useMechanism(topicId, scene);
  const scroll = useRef<ScrollView | null>(null);
  const offset = useSharedValue(0);
  const ready = pageReady(page, answers);
  const number = questionNumber(page);
  const shortFooter = height < geo.shortFooter && !book.large;
  const footerInScroll = book.large && height < geo.shortWindow;

  useEffect(() => { announce(page); }, [page]);
  const update = useCallback<Update>((patch) => setAnswers((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) })), [setAnswers]);
  const top = () => { scroll.current?.scrollTo({ y: 0, animated: false }); offset.value = 0; };
  const go = (to: PageId) => { setDirection(1); setWhy(null); setTrail((t) => [...t, to]); top(); };
  const back = () => { if (trail.length < 2) { const i = PAGE_IDS.indexOf(page); if (i > 0) { setDirection(-1); setTrail([PAGE_IDS[i - 1]]); } } else { setDirection(-1); setTrail((t) => t.slice(0, -1)); } setWhy(null); top(); };
  const openWhy = (id: TopicId = topicId) => { scroll.current?.scrollTo({ y: 0, animated: !book.reduce }); setWhy(id); };
  const closeWhy = useCallback(() => setWhy(null), []);
  const skip = () => {
    if (page === 'you') update({ lift: null, age: null });
    if (page === 'careful') update({ areas: [], areasNone: false, worsening: null });
    if (page === 'check') update({ worsening: null });
    go(page === 'check' || page === 'careful' ? 'look' : nextPage(page, answers));
  };
  const props: PageProps = { page, answers, update, go, openWhy, p, restart: () => { setAnswers(() => START_ANSWERS); setDirection(-1); setTrail(['welcome']); setWhy(null); top(); } };
  const sheet = book.easy ? paint.white : scene.mood.sheet;
  const main = MAIN_LABEL[page] ?? 'Continue';
  const footer = page === 'save' || page === 'first' ? null : (
    <View style={[s.footer, book.small && s.bodySmall, { paddingBottom: insets.bottom + sp.s12, backgroundColor: sheet }]}>
      <View style={shortFooter ? s.footerRow : null}>
        <View style={shortFooter ? s.flex : null}><PaperButton label={ready.ready ? main : ready.reason} disabled={!ready.ready} onPress={() => go(nextPage(page, answers))} testID="why-continue" /></View>
        {SKIPPABLE.has(page) ? <PaperButton kind="quiet" label={shortFooter ? 'Skip' : 'Skip this question'} onPress={skip} testID="why-skip" /> : null}
      </View>
      {page === 'welcome' ? <PaperButton kind="quiet" label="I already have an account" onPress={() => go('save')} testID="why-sign-in" /> : null}
    </View>
  );
  const headerTop = insets.top + sp.s4;
  // Once words scroll up to the buttons, the sky closes in behind them so nothing is read through them.
  const band = useAnimatedStyle(() => ({ opacity: interpolate(offset.value, [4, 28], [0, 1], 'clamp') }));
  return (
    <SheetColor.Provider value={sheet}>
    <View style={[s.root, { backgroundColor: sheet }]} testID="onboarding-why">
      <ScrollView ref={scroll} testID="why-scroll" style={s.flex} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        scrollEventThrottle={16} onScroll={(event) => { offset.value = event.nativeEvent.contentOffset.y; }}>
        <Stage sceneKey={topicId} def={scene} p={p} answers={answers} caption={page === 'welcome' ? undefined : topic.caption} whyLabel={topic.ask}
          onWhy={() => openWhy()} top={headerTop + geo.header} hero={page === 'welcome'} scroll={offset} update={update}>
          {page === 'welcome' ? <View style={[s.hero, book.small && s.bodySmall]}><T role="hero" accessibilityRole="header">Strong is for everyday things.</T></View> : null}
        </Stage>
        <PageSlide pageKey={page} direction={direction}>
          <View style={[s.body, book.small && s.bodySmall]} testID={`why-page-${page}`}><PageBody {...props} /></View>
        </PageSlide>
        {footerInScroll ? footer : null}
      </ScrollView>
      <Reanimated.View pointerEvents="none" style={[s.band, { height: headerTop + geo.header, backgroundColor: scene.mood.sky }, band]} />
      <View style={[s.header, { top: headerTop }]} pointerEvents="box-none">
        {page === 'welcome' ? <T role="wordmark" style={s.wordmark} testID="why-wordmark">form</T> : (
          <Round label="Back" onPress={back} testID="why-back"><Path d="M14 5l-7 7 7 7M7.5 12H20" stroke={book.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Round>
        )}
        {number ? <Stitches total={QUESTIONS.length} done={number} label={`${number} of ${QUESTIONS.length}`} /> : <View style={s.flex} />}
        <Pressable testID="why-look" accessibilityRole="switch" accessibilityState={{ checked: book.easy }} accessibilityLabel="Easier to see"
          onPress={() => update({ look: book.easy ? 'standard' : 'easy' })} style={({ pressed }) => [s.round, s.roundPaper, book.easy && { backgroundColor: book.ink }, pressed && s.pressed]}>
          <T role="title" allowFontScaling={false} tone={book.easy ? 'onAction' : 'ink'} style={s.aa}>Aa</T>
        </Pressable>
      </View>
      {footerInScroll ? null : footer}
      <WhyFlap topic={why ? TOPICS[why] : null} p={p} onClose={closeWhy} maxHeight={height * (book.large ? 0.82 : 0.62)} />
    </View>
    </SheetColor.Provider>
  );
}

const MAIN_LABEL: Partial<Record<PageId, string>> = {
  welcome: 'Let’s begin', look: 'Show me my plan', plan: 'Continue', pause: 'I understand',
};

function Round({ label, onPress, testID, children }: { label: string; onPress: () => void; testID: string; children: React.ReactNode }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.round, s.roundPaper, pressed && s.pressed]}>
      <Svg width={24} height={24} viewBox="0 0 24 24">{children}</Svg>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: sp.s16 },
  hero: { paddingHorizontal: geo.gutter },
  body: { paddingHorizontal: geo.gutter, paddingTop: sp.s8, gap: sp.s12 },
  header: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: sp.s12, gap: sp.s8, minHeight: geo.header, width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
  band: { position: 'absolute', top: 0, left: 0, right: 0 },
  round: { width: geo.tap, height: geo.tap, borderRadius: geo.tap / 2, alignItems: 'center', justifyContent: 'center' },
  roundPaper: { backgroundColor: paint.glass },
  pressed: { backgroundColor: paint.soft },
  bodySmall: { paddingHorizontal: geo.gutterSmall },
  aa: { fontSize: type.title.fontSize, lineHeight: type.title.lineHeight },
  wordmark: { paddingHorizontal: sp.s8 },
  footerRow: { flexDirection: 'row-reverse', alignItems: 'center' },
  footer: { paddingHorizontal: geo.gutter, paddingTop: sp.s8, gap: sp.s4, width: '100%', maxWidth: geo.maxWidth, alignSelf: 'center' },
});
