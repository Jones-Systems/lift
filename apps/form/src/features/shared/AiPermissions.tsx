import { useEffect, useRef, useState } from 'react';
import type { FormTransport } from '../../api/transport';
import { AccountRow, Notice, OutlineAction, Section, Txt } from './ui';

const path = '/v1/me/ai-permissions';
type Choice = {
  feature: string; title: string; company: string; data: string; purpose: string;
  revision: number; version: string; available: boolean; decision: boolean | null;
};
export type PermissionSource = { api: Pick<FormTransport, 'request'>; accountId: string };

function choicesFor(response: { accountId: string; choices: Choice[] }, accountId: string) {
  if (response.accountId !== accountId || !Array.isArray(response.choices) ||
    response.choices.some(choice => !choice || typeof choice.available !== 'boolean' ||
      ![null, true, false].includes(choice.decision) || !Number.isSafeInteger(choice.revision) ||
      ![choice.company, choice.title, choice.feature, choice.data, choice.purpose, choice.version]
        .every(value => typeof value === 'string' && value.trim())) ||
    new Set(response.choices.map(choice => choice.feature)).size !== response.choices.length) throw new Error('Invalid AI choices');
  return response.choices;
}

/** The first-use prompt and Settings share exactly the notice returned for this account. */
export function AiPermissions({ source, onReady, onClose }: {
  source: PermissionSource; onReady?: () => void; onClose?: () => void;
}) {
  const { api, accountId } = source;
  const [choices, setChoices] = useState<Choice[]>();
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const attempt = useRef(0);
  const prompt = !!onReady;
  const declined = useRef(false);
  async function load(change?: { choice: Choice; allowed: boolean }) {
    if (change) declined.current = !change.allowed;
    const id = ++attempt.current;
    setBusy(true);
    setFailed(false);
    try {
      const updated = choicesFor(await api.request(path, change ? 'POST' : 'GET', change && {
        accountId, feature: change.choice.feature, version: change.choice.version,
        revision: change.choice.revision, allowed: change.allowed,
      }), accountId);
      if (id !== attempt.current) return;
      const visible = prompt ? updated.filter(choice => choice.feature === 'standard') : updated;
      const first = visible[0];
      if (change && !updated.some(row => row.feature === change.choice.feature &&
        row.version === change.choice.version && row.decision === change.allowed)) throw new Error('Choice unconfirmed');
      if (prompt && declined.current && first?.decision !== false) { onClose?.(); return; }
      if (onReady && first?.available && first.decision === true) { onReady(); return; }
      setChoices(visible);
    } catch {
      if (id === attempt.current) setFailed(true);
    } finally {
      if (id === attempt.current) setBusy(false);
    }
  }
  useEffect(() => {
    void load();
    return () => { attempt.current++; };
  }, [api, accountId]);

  const off = prompt ? 'Spoken coaching is off. You can change it in Settings under Privacy & data.'
    : 'No outside AI services are available.';
  return <>
    {failed ? <>
      <Notice kind="error" announce text="Couldn’t confirm your AI sharing choices. Check again before continuing." />
      <OutlineAction label="Check again" onPress={() => { void load(); }} />
    </> : busy ? <Txt accessibilityLiveRegion="polite">Checking your sharing choices…</Txt>
      : !choices?.length ? <Txt>{off}</Txt> : choices.map(choice =>
        <Section tight key={choice.feature}>
          {prompt && (!choice.available || choice.decision === false) ? <Txt>{off}</Txt> : <>
            <Txt role="bodyStrong">{choice.title}{prompt ? '' : choice.decision ? ' · On' : ' · Off'}</Txt>
            <Txt>Allow Form to send {choice.data} to {choice.company} to {choice.purpose}?</Txt>
            {prompt ? <>
              <Txt tone="secondary">You can change this anytime in Settings under Privacy & data.</Txt>
              <OutlineAction label="Yes" onPress={() => { void load({ choice, allowed: true }); }} />
              <OutlineAction label="Not now" onPress={() => { void load({ choice, allowed: false }); }} />
            </> : choice.available || choice.decision ?
              <OutlineAction wrapLabel label={`Turn ${choice.decision ? 'off' : 'on'} ${choice.title.toLowerCase()}`}
                onPress={() => { void load({ choice, allowed: !choice.decision }); }} />
              : <Txt>This service is unavailable.</Txt>}
          </>}
        </Section>)}
    {onClose && (failed || !busy && (!choices?.[0]?.available || choices[0].decision === false))
      ? <OutlineAction label="Back" onPress={onClose} /> : null}
  </>;
}

export function AiSettingsRow({ source }: { source: PermissionSource }) {
  const [open, setOpen] = useState(false);
  return <>
    <AccountRow label="AI sharing" detail="See what Form can send and change your choices" testID="a-ai-sharing"
      onPress={() => setOpen(value => !value)} />
    {open ? <AiPermissions source={source} /> : null}
  </>;
}
