import { useLayoutEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Gutter, Nav, Notice, PrimaryAction, Screen, Section, Subtitle, TextAnswer, Title, Txt } from '../features/shared/ui';
import type { AccountExport } from './wholeExport';

const problems: Record<string, string> = {
  action_reauthentication_failed: 'That password didn’t work. Enter it again.',
  action_reauthentication_rate_limited: 'Too many attempts. Wait a minute, then try again.',
  account_export_changed: 'Your data kept changing while we prepared the file, so nothing was shared. Try again in a moment.',
};
const outcomes = {
  delivered: { kind: 'success', text: 'Done. Check that the file is where you saved or sent it.' },
  cancelled: { kind: 'info', text: 'You closed the share sheet, so your file wasn’t shared.' },
} as const;

export function AccountExportScreen({ source, onBack, backLabel }: { source: AccountExport; onBack(): void; backLabel: string }) {
  const [password, setPassword] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ kind: 'success' | 'info' | 'error'; text: string } | null>(null);
  const here = useRef(false);
  useLayoutEffect(() => {
    here.current = true;
    const app = AppState.addEventListener('change', state => { if (state === 'background') setPassword(''); });
    return () => { here.current = false; app.remove(); };
  }, []);
  const start = async () => {
    if (running || !password) return;
    setPassword(''); setResult(null); setRunning(true);
    let next: typeof result = null;
    try {
      const outcome = await source.run(password, () => here.current);
      next = outcome && outcomes[outcome];
    } catch (error) {
      next = { kind: 'error', text: problems[String((error as { code?: unknown } | null)?.code)] ?? 'We couldn’t finish your export. Try again later.' };
    }
    if (here.current) { setResult(next); setRunning(false); }
  };
  return <Screen testID="account-export" nav={<Nav back={backLabel} onBack={onBack} />}>
    <Gutter>
      <Title text="Export your data" />
      <Subtitle text="Get one file with the data Form can export, such as your profile, plans and workouts. It lists what was left out." />
    </Gutter>
    <Section>
      <Txt role="body">It’s a JSON file, made for apps and tools rather than for reading. It holds private details, so save or send it only where you trust.</Txt>
      <TextAnswer label="Account password" value={password} onChangeText={setPassword} secure maxLength={128}
        autoCapitalize="none" autoComplete="current-password" testID="export-password" />
      {result ? <Notice kind={result.kind} text={result.text} captureId="export-result" announce /> : null}
      <PrimaryAction label="Export my data" captureId="export-start" loading={running} disabled={running || !password} onPress={() => { void start(); }} />
    </Section>
  </Screen>;
}
