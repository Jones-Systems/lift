import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Page, PresentationProps } from '../model';
import type { Setup } from '../port';
import { warmPerson } from './body/warm';
import { CoachPage } from './Coach';
import { GuidePage } from './GuidePage';
import { History } from './History';
import { Library, type Find } from './Library';
import { Pull } from './motion';
import { Plan } from './Plan';
import type { PreviewScreen } from './preview';
import { Progress } from './Progress';
import { Receipt } from './Receipt';
import { FocusRing } from './FocusRing';
import { InSnack } from './Figure';
import { Ground, Tone, type ToneName } from './Ground';
import { useScreenName } from './report';
import { Settings } from './Settings';
import { FinishReview, SetsPage } from './Sets';
import { SetupScreen, type SetupState } from './Setup';
import { SnackScreens, type SnackPath, type SnackView } from './Snack';
import { SnackCredits } from './SnackCredits';
import { k } from './snack.tokens';
import { Stage, type StageApi } from './stage';
import { StartSheet } from './Start';
import { exampleSnack, ExtrasProvider, type Topic } from './store';
import { Today } from './Today';
import { measures, s } from './tokens';
import { Layout, Tabs } from './ui';
import { WeekPage } from './WeekPage';
import { Why } from './Why';
import { Workout } from './Workout';

const initial: SetupState = { step: 'schedule' };
const everything: Find = { query: '', filter: 'All' };
/** Snack screens a review link can open directly. */
const direct: Partial<Record<PreviewScreen, SnackView>> = {
  snack: { at: 'play' }, snacks: { at: 'choose' }, snackdone: { at: 'done', snack: exampleSnack }, notice: { at: 'notice' }, reminders: { at: 'reminders' },
};
const order: Page[] = ['today', 'plan', 'progress', 'coach'];

export function Tempo({ j, opening, temporary = false, children }: PresentationProps) {
  const [setup, setSetup] = useState(initial);
  const [width, measure] = useState(measures.phone);
  const [find, setFind] = useState(everything);
  const [starting, setStarting] = useState(false);
  const [over, setOver] = useState<SnackView[]>(() => opening && direct[opening] ? [direct[opening]] : []);
  const path = useMemo<SnackPath>(() => ({
    go: view => setOver(all => [...all, view]), swap: view => setOver([view]),
    back: () => setOver(all => all.slice(0, -1)), close: () => setOver([]),
  }), []);
  const [topic, setTopic] = useState<Topic>(null);
  const [focus, setFocus] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [before, setBefore] = useState<Setup | null>(null);
  const saving = useRef<Setup | null>(null);
  const { left, right } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const page = j.route.page;
  const tabs = page === 'today' || page === 'plan' || page === 'progress' || page === 'coach';
  // The account keeps its own plan, progress and coach services; Tempo's versions run on the sample.
  const own = !!j.data.sample;

  const trail = useRef<{ page: Page; direction: number }>({ page, direction: 0 });
  if (trail.current.page !== page) {
    const from = order.indexOf(trail.current.page), to = order.indexOf(page);
    trail.current = { page, direction: from < 0 || to < 0 ? (to < 0 ? 1 : -1) : Math.sign(to - from) };
  }
  useEffect(() => {
    if (tabs || page === 'workout' || page === 'receipt') setSetup(initial);
    if (page !== 'plan') setEditing(false);
    if (page !== 'history') setFocus(undefined);
    if (page !== 'plan') setBefore(null);
    // Saving the weekly plan comes back to Plan, where the change shows.
    if (page === 'today' && saving.current) { setBefore(saving.current); j.select('plan'); }
    if (page !== 'setup' && page !== 'evidence' && page !== 'guide') saving.current = null;
  }, [page, tabs]);

  // The exercises coming up are made ready while the first page is being read.
  const soon = own ? j.data.plan?.moves : undefined;
  useEffect(() => {
    const ids = [...new Set(soon?.flatMap(move => move.movement ?? []) ?? [])];
    if (!ids.length) return undefined;
    const wait = setTimeout(() => warmPerson(ids), 700);
    return () => clearTimeout(wait);
  }, [soon]);

  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !opening) return;
    opened.current = true;
    if (opening === 'plan' || opening === 'progress' || opening === 'coach') j.select(opening);
    if (opening === 'exercise') j.select('plan');
    if (opening === 'edit') { setEditing(true); j.select('plan'); }
    if (opening === 'history' || opening === 'settings') j.go(opening);
    if (opening === 'start') setStarting(true);
  }, [opening, j]);
  useScreenName(page === 'receipt' ? 'finish' : page === 'finish' ? 'review' : page === 'plan' && editing ? 'edit' : page);

  const layout = {
    width: width - left - right,
    large: j.large || fontScale > 1.2,
    scale: j.large && fontScale <= 1.2 ? measures.largeScale : 1,
  };
  const stage: StageApi = {
    opening, temporary, direction: trail.current.direction, topic, focus, editing,
    start: () => setStarting(true), snack: () => path.go({ at: 'choose' }), play: plan => path.go({ at: 'play', plan }),
    reminders: () => path.go({ at: 'reminders' }), notice: () => path.go({ at: 'notice' }),
    before, clearBefore: () => setBefore(null), saveWeek() { saving.current = j.data.sample?.setup ?? null; j.acceptSetup(); },
    coach(next = null) { setTopic(next); if (j.data.active) j.go('coach'); else j.select('coach'); },
    clearTopic: () => setTopic(null),
    history(id) { setFocus(id); j.go('history'); },
    edit() { setEditing(true); j.select('plan'); }, doneEditing: () => setEditing(false),
  };
  const body = page === 'setup' ? <SetupScreen j={j} state={setup} setState={setSetup} />
    : page === 'today' ? <Today j={j} />
      : page === 'workout' ? <Workout j={j} />
        : page === 'receipt' ? <Receipt j={j} />
          : page === 'finish' ? <FinishReview j={j} />
          : page === 'sets' ? <SetsPage j={j} />
          : !own ? children
            : page === 'plan' ? <Plan j={j} />
              : page === 'progress' ? <Progress j={j} />
                : page === 'history' ? <History j={j} />
                  : page === 'coach' ? <CoachPage j={j} />
                    : page === 'settings' ? <Settings j={j} />
                      : page === 'evidence' ? <Why j={j} />
                      : page === 'week' || page === 'reschedule' || page === 'shorten' ? <WeekPage j={j}>{children}</WeekPage>
                        : page === 'guide' || page === 'cues' ? <GuidePage j={j}>{children}</GuidePage>
                          : page === 'library' ? <Library j={j} find={find} set={setFind} /> : children;
  // A cool mist while you move, paper while you plan or read.
  const tone: ToneName = page === 'today' || page === 'workout' || page === 'receipt' ? 'mist' : 'paper';
  // A snack covers the page and its tabs, and gives them back as they were. A workout always comes first.
  const top = j.data.active ? undefined : over[over.length - 1];
  const above: ToneName = top?.at === 'reminders' ? 'paper' : 'mist';
  return <Layout.Provider value={layout}>
    <ExtrasProvider data={j.data} memory={temporary} ended={temporary && opening === 'snackdone'}>
      <Stage.Provider value={stage}>
        <View style={[s.root, { paddingLeft: left, paddingRight: right }]}
          onLayout={event => measure(event.nativeEvent.layout.width)}>
          <FocusRing />
          <Ground tone={top ? above : tone} />
          <Tone.Provider value={tone}>
            <View style={[s.fill, top && k.under]} accessibilityElementsHidden={!!top} importantForAccessibility={top ? 'no-hide-descendants' : 'auto'}>
              <Pull key={page + (j.route.date ?? '')} direction={page === 'receipt' ? 0 : trail.current.direction} style={s.fill}>{body}</Pull>
              {tabs && !j.data.active && !(own && page === 'plan' && editing) && <Tabs j={j} />}
            </View>
          </Tone.Provider>
          {top && <Tone.Provider value={above}><Pull key={over.length + top.at} direction={0} style={s.fill}><InSnack.Provider value><SnackScreens j={j} view={top} path={path} /></InSnack.Provider></Pull></Tone.Provider>}
          <SnackCredits j={j} />
          <StartSheet j={j} open={starting} onClose={() => setStarting(false)} />
        </View>
      </Stage.Provider>
    </ExtrasProvider>
  </Layout.Provider>;
}
