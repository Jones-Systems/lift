import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CommunityResources } from '../src/api/community';
import { FormTransport } from '../src/api/transport';
import { CheckinsList, type CheckinsContext } from '../src/community/checkins-ui';
import { Gutter, Notice, PlainAction, Txt } from '../src/features/shared/ui';
import { useFormFonts } from '../src/fonts';
import { G, longContentPage, moderationPage, paginatedPage } from '../tests/renderer/community-checkins.fixtures';

const scenarios = {
  pages: 'Pagination',
  moderation: 'Moderation',
  'long-content': 'Long content',
  recovery: 'Error recovery',
} as const;

type Scenario = keyof typeof scenarios;
const scenarioKeys = Object.keys(scenarios) as Scenario[];

async function createFixture(scenario: Scenario, onClose: () => void) {
  let firstRead = true;
  const transport = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; },
    async save() {},
    async clear() {},
  }, async (url, init) => {
    const { pathname, searchParams } = new URL(String(url));
    if (pathname === '/api/auth/sign-in/email' && init?.method === 'POST') {
      return new Response('{}', { headers: { 'set-auth-token': 'synthetic-session' } });
    }
    if (pathname !== `/v1/community/groups/${G}/posts` || init?.method !== 'GET') {
      throw new Error('Unexpected synthetic fixture request');
    }
    const fail = firstRead && scenario === 'recovery';
    firstRead = false;
    if (scenario === 'pages') await new Promise(resolve => setTimeout(resolve, 700));
    if (fail) return Response.json({ error: { code: 'community_unavailable' } }, { status: 503 });
    if (scenario === 'moderation') return Response.json(moderationPage);
    if (scenario === 'long-content') return Response.json(longContentPage);
    return Response.json(paginatedPage(searchParams.get('cursor')));
  });
  await transport.signIn('synthetic@example.invalid', 'synthetic-password');
  const resources = new CommunityResources(transport, () => true);
  const context: CheckinsContext = {
    controller: resources.createPostsController(G),
    groupId: G,
    sessionGeneration: 'session-one',
    isCurrentSession: () => true,
    onClose,
  };
  return { context, dispose: () => resources.dispose() };
}

function Fixture({ scenario }: { scenario: Scenario }) {
  const [context, setContext] = useState<CheckinsContext>();
  const [closed, setClosed] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    void createFixture(scenario, () => setClosed(true)).then(fixture => {
      if (!active) {
        fixture.dispose();
        return;
      }
      dispose = fixture.dispose;
      setContext(fixture.context);
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      dispose?.();
    };
  }, [scenario]);

  if (context && !closed) return <CheckinsList context={context} />;
  return <Gutter><Notice kind={failed ? 'error' : 'info'} announce text={failed
    ? 'The synthetic fixture could not start.'
    : closed ? 'Returned to the synthetic group. Reset the fixture to reopen check-ins.'
    : 'Preparing the synthetic fixture…'} /></Gutter>;
}

export default function CommunityCheckinsPreview() {
  const fontsReady = useFormFonts();
  const [scenario, setScenario] = useState<Scenario>(() => {
    const value = new URLSearchParams(window.location.search).get('scenario');
    return scenarioKeys.find(key => key === value) ?? 'pages';
  });
  const [revision, reset] = useState(0);
  if (!fontsReady) return null;

  return <View style={styles.stage}>
    <SafeAreaProvider style={styles.frame}>
      <Gutter>
        <Txt role="meta" tone="secondary">Synthetic review · {scenarios[scenario]}</Txt>
        <View style={styles.actions}>
          {scenarioKeys.map(key => <PlainAction key={key} label={scenarios[key]} chevron={null}
            onPress={() => { setScenario(key); reset(value => value + 1); }} />)}
          <PlainAction label="Reset fixture" chevron={null} onPress={() => reset(value => value + 1)} />
        </View>
      </Gutter>
      <Fixture key={revision} scenario={scenario} />
    </SafeAreaProvider>
  </View>;
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', backgroundColor: '#fff' },
  frame: { flex: 1, width: '100%', maxWidth: 402, paddingTop: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
});
