import { useLayoutEffect, useRef, useState } from 'react';
import { Gutter, Nav, PrimaryAction, Screen, Section, StatusLine, Subtitle, TextAnswer, Title } from '../features/shared/ui';
import { useAnnounce } from '../features/shared/announce';
import { openSignedOutLifecycleRecovery } from '../integration/lifecycleSession';
import { AccountLifecycleScreen } from './AccountLifecycleScreen';

type RecoveryProps = Pick<Parameters<typeof openSignedOutLifecycleRecovery>[0], 'api' | 'isCurrent' | 'sessionKey'> & {
  onBack(): void;
};
type Recovery = NonNullable<Awaited<ReturnType<typeof openSignedOutLifecycleRecovery>>>;
type Attempt = { recovery?: Recovery };
const unavailable = 'Couldn’t open this request. Check the request ID and try again on the device you used to start it.';
const looking = 'Looking for the saved request on this device…';
const ended = 'Return to sign in and open deletion status again.';

export function SignedOutRecovery(props: RecoveryProps) {
  return <RequestForm key={props.sessionKey} {...props} />;
}

function RequestForm({ api, isCurrent, sessionKey, onBack }: RecoveryProps) {
  const [requestId, setRequestId] = useState('');
  const [view, setView] = useState<'idle' | 'pending' | 'unavailable' | 'closed' | Recovery>('idle');
  const mounted = useRef(false);
  const active = useRef<Attempt | null>(null);
  const expired = !isCurrent() || (typeof view !== 'string' && !view.context.isCurrent());
  const invalidate = () => {
    const attempt = active.current;
    active.current = null;
    attempt?.recovery?.dispose();
  };
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; invalidate(); };
  }, []);
  useLayoutEffect(() => {
    if (expired) invalidate();
  }, [expired]);

  const back = () => {
    if (!mounted.current) return;
    mounted.current = false;
    invalidate();
    setView('closed');
    onBack();
  };
  const edit = (value: string) => {
    if (!mounted.current || active.current?.recovery || value === requestId) return;
    invalidate();
    setRequestId(value);
    setView('idle');
  };
  const submit = async () => {
    if (!mounted.current || active.current || !requestId.trim() || !isCurrent()) return;
    const attempt: Attempt = {};
    active.current = attempt;
    const current = () => mounted.current && active.current === attempt && isCurrent();
    setView('pending');
    const recovery = await openSignedOutLifecycleRecovery({
      api, requestId, sessionKey, isCurrent: current,
    }).catch(() => null);
    if (!mounted.current || active.current !== attempt) {
      recovery?.dispose();
      return;
    }
    if (!recovery || !current() || !recovery.context.isCurrent()) {
      recovery?.dispose();
      active.current = null;
      setView('unavailable');
      return;
    }
    attempt.recovery = recovery;
    setRequestId('');
    setView(recovery);
  };

  useAnnounce(view === 'closed' ? null : expired ? ended : view === 'pending' ? looking : null);

  if (view === 'closed') return null;
  if (!expired && typeof view !== 'string') {
    return <AccountLifecycleScreen context={view.context} backLabel="Sign in" onBack={back} />;
  }
  const pending = view === 'pending';
  return <Screen testID="screen-signed-out-recovery" nav={<Nav back="Sign in" onBack={back} />}>
    <Gutter>
      <Title text="Deletion status" />
      <Subtitle text="Enter the request ID you saved when you started deleting your account on this device." />
    </Gutter>
    {expired ? <Section><StatusLine text={ended} /></Section> : <Section>
      <TextAnswer label="Request ID" value={requestId} onChangeText={edit} testID="lifecycle-request-id"
        autoComplete="off" autoCapitalize="none" maxLength={128} onSubmitEditing={() => void submit()}
        errorMessage={view === 'unavailable' ? unavailable : null} />
      {pending ? <StatusLine text={looking} /> : null}
      <PrimaryAction label="Open request" captureId="lifecycle-open-request" onPress={() => void submit()}
        disabled={!requestId.trim() || pending} loading={pending} />
    </Section>}
  </Screen>;
}
