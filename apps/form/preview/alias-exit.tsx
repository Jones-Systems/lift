import { registerRootComponent } from 'expo';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CommunityResources, type CommunityGroupDetail } from '../src/api/community';
import { FormTransport } from '../src/api/transport';
import { AliasScreen, ExitConfirmation, type AliasExitContext, type AliasExitMode } from '../src/community/alias-exit-ui';
import { useFormFonts } from '../src/fonts';

const groupId = '11111111-1111-4111-8111-111111111111';
const memberId = '22222222-2222-4222-8222-222222222222';
const generation = 1;
const disabledApi = 'http://127.0.0.1:9';

type Scenario = {
  label: string;
  mode: AliasExitMode;
  role: CommunityGroupDetail['role'];
};

const scenarios: Record<string, Scenario> = {
  alias: { label: 'Edit alias', mode: 'alias', role: 'owner' },
  leave: { label: 'Leave as a member', mode: 'leave', role: 'member' },
  close: { label: 'Close as the owner', mode: 'close', role: 'owner' },
  'member-close': { label: 'Close as a member', mode: 'close', role: 'member' },
  'owner-leave': { label: 'Leave as the owner', mode: 'leave', role: 'owner' },
};

function json(value: unknown, status = 200) {
  return Response.json(value, { status });
}

function fixtureTransport(role: Scenario['role']) {
  const groupPath = `/v1/community/groups/${groupId}`;
  let member = { memberId, alias: 'Leaf', role, revision: 7 };
  const detail = (): CommunityGroupDetail => ({
    id: groupId, name: 'Synthetic group', role, memberId, revision: 4, members: [member],
  });
  let exited = false;

  return new FormTransport(disabledApi, {
    async load() { return null; },
    async save() {},
    async clear() {},
  }, async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    if (url.origin !== disabledApi) throw new Error('Unexpected preview fixture origin');

    if (method === 'POST' && url.pathname === '/api/auth/sign-in/email') {
      return new Response('{}', { headers: { 'set-auth-token': 'synthetic-session' } });
    }
    if (!exited) {
      if (method === 'GET' && url.pathname === groupPath) return json(detail());
      if (method === 'PATCH' && url.pathname === `${groupPath}/me`) {
        const body: { alias?: unknown; expectedRevision?: unknown } = JSON.parse(String(init?.body));
        if (body.expectedRevision !== member.revision) return json({ error: { code: 'stale_revision' } }, 409);
        if (typeof body.alias !== 'string') throw new Error('Unexpected preview alias payload');
        member = { ...member, alias: body.alias, revision: member.revision + 1 };
        return json(member);
      }
      if (method === 'POST' && url.pathname === `${groupPath}/leave`) {
        if (role === 'owner') return json({ error: { code: 'community_owner_must_close' } }, 409);
        exited = true;
        return json({ left: true });
      }
      if (method === 'POST' && url.pathname === `${groupPath}/close` && role === 'owner') {
        exited = true;
        return json({ closed: true });
      }
    }
    return json({ error: { code: 'community_not_found' } }, 404);
  });
}

function ScenarioScreen({ scenario }: { scenario: Scenario }) {
  const fontsReady = useFormFonts();
  const [context, setContext] = useState<AliasExitContext>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let resources: CommunityResources | undefined;
    async function load() {
      const transport = fixtureTransport(scenario.role);
      await transport.signIn('synthetic@example.invalid', 'synthetic-password');
      if (!active) return;
      resources = new CommunityResources(transport, () => active);
      const controller = resources.createGroupController();
      await controller.loadDetail(groupId);
      if (active) setContext({
        controller,
        groupId,
        sessionGeneration: generation,
        isCurrentSession: current => active && current === generation,
        onClose: () => window.location.assign(window.location.pathname),
      });
    }
    void load().catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      resources?.dispose();
    };
  }, [scenario]);

  if (failed) return <p role="alert">The local fixture could not load. <a href="?">Back to scenarios</a></p>;
  if (!fontsReady || !context) return <p role="status">Loading synthetic group…</p>;
  return <SafeAreaProvider style={{ flex: 1 }}>
    {scenario.mode === 'alias'
      ? <AliasScreen context={context} />
      : <ExitConfirmation context={context} mode={scenario.mode} />}
  </SafeAreaProvider>;
}

function Preview() {
  const view = new URLSearchParams(window.location.search).get('view') ?? '';
  const scenario = Object.hasOwn(scenarios, view) ? scenarios[view] : undefined;
  return <main style={{ width: '100%', maxWidth: 402, height: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column' }}>
    <p style={{ paddingInline: 16, font: '14px system-ui' }}>Local simulation. Changes last until you leave or reload this preview.</p>
    {scenario ? <ScenarioScreen scenario={scenario} /> : <nav aria-label="Community preview scenarios">
      <h1>Community alias and exit</h1>
      <ul>{Object.entries(scenarios).map(([key, item]) =>
        <li key={key}><a href={`?view=${key}`}>{item.label}</a></li>,
      )}</ul>
    </nav>}
  </main>;
}

registerRootComponent(Preview);
