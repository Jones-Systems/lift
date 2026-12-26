import React, { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Page, PresentationProps } from '../model';
import { CoachPage } from './Coach';
import { GuidePage } from './GuidePage';
import { History } from './History';
import { Pull } from './motion';
import { Plan } from './Plan';
import { Progress } from './Progress';
import { Receipt } from './Receipt';
import { FocusRing } from './FocusRing';
import { useScreenName } from './report';
import { Settings } from './Settings';
import { FinishReview, SetsPage } from './Sets';
import { SetupScreen, type SetupState } from './Setup';
import { SnackSheet } from './Snack';
import { Stage, type StageApi } from './stage';
import { StartSheet } from './Start';
import { ExtrasProvider, type Topic } from './store';
import { Today } from './Today';
import { measures, s } from './tokens';
import { Layout, Tabs } from './ui';
import { WeekPage } from './WeekPage';
import { Workout } from './Workout';

const initial: SetupState = { step: 'schedule' };
const order: Page[] = ['today', 'plan', 'progress', 'coach'];

export function Tempo({ j, opening, temporary = false, children }: PresentationProps) {
  const [setup, setSetup] = useState(initial);
  const [width, measure] = useState(measures.phone);
  const [starting, setStarting] = useState(false);
  const [snacking, setSnacking] = useState(false);
  const [topic, setTopic] = useState<Topic>(null);
  const [focus, setFocus] = useState<string>();
  const [editing, setEditing] = useState(false);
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
  }, [page, tabs]);

  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !opening) return;
    opened.current = true;
    if (opening === 'plan' || opening === 'progress' || opening === 'coach') j.select(opening);
    if (opening === 'exercise') j.select('plan');
    if (opening === 'edit') { setEditing(true); j.select('plan'); }
    if (opening === 'history' || opening === 'settings') j.go(opening);
    if (opening === 'start') setStarting(true);
    if (opening === 'snack') setSnacking(true);
  }, [opening, j]);
  useScreenName(page === 'receipt' ? 'finish' : page === 'finish' ? 'review' : page === 'plan' && editing ? 'edit' : page);

  const layout = {
    width: width - left - right,
    large: j.large || fontScale > 1.2,
    scale: j.large && fontScale <= 1.2 ? measures.largeScale : 1,
  };
  const stage: StageApi = {
    opening, temporary, direction: trail.current.direction, topic, focus, editing,
    start: () => setStarting(true), snack: () => setSnacking(true),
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
                      : page === 'week' || page === 'reschedule' || page === 'shorten' ? <WeekPage j={j}>{children}</WeekPage>
                        : page === 'guide' || page === 'cues' ? <GuidePage j={j}>{children}</GuidePage> : children;
  return <Layout.Provider value={layout}>
    <ExtrasProvider data={j.data} memory={temporary}>
      <Stage.Provider value={stage}>
        <View style={[s.root, { paddingLeft: left, paddingRight: right }]}
          onLayout={event => measure(event.nativeEvent.layout.width)}>
          <FocusRing />
          <Pull key={page + (j.route.date ?? '')} direction={trail.current.direction} style={s.fill}>{body}</Pull>
          {tabs && !j.data.active && <Tabs j={j} />}
          <StartSheet j={j} open={starting} onClose={() => setStarting(false)} />
          <SnackSheet j={j} open={snacking} onClose={() => setSnacking(false)} />
        </View>
      </Stage.Provider>
    </ExtrasProvider>
  </Layout.Provider>;
}
