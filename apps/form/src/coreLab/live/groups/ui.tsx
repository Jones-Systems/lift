import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { Action, Tick, Type } from '../../kit';
import { failure, useCommunity } from './session';

export const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  stack: { gap: v3.space.s12 },
  tight: { gap: v3.space.s5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: v3.space.s8 },
  row: { minHeight: v3.size.pt54, flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, paddingVertical: v3.space.s10, borderBottomWidth: v3.stroke.line },
  choice: { minHeight: v3.size.pt48, minWidth: v3.size.pt48, paddingHorizontal: v3.space.s13, paddingVertical: v3.space.s11, borderWidth: v3.stroke.outline,
    alignItems: 'center', flexDirection: 'row', gap: v3.space.s9, maxWidth: '100%' },
  input: { minHeight: v3.size.pt54, borderWidth: v3.stroke.outline, paddingVertical: v3.space.s11, paddingHorizontal: v3.space.s15, fontSize: v3.typeSize.pt18 },
  panel: { padding: v3.space.s16, gap: v3.space.s9 },
  section: { gap: v3.space.s10, borderTopWidth: v3.stroke.line, paddingTop: v3.space.s16 },
});

export function Hero() {
  const { design: { Scene }, theme } = useCommunity();
  const reduced = useReduceMotion();
  const { height, fontScale } = useWindowDimensions();
  return <View style={{ borderRadius: theme.radius, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Scene kind="community" reduced={reduced} height={height < 680 || fontScale > 1.25 ? 116 : 168} />
  </View>;
}

export function Heading({ title, detail }: { title: string; detail?: string }) {
  const { theme } = useCommunity();
  const large = useWindowDimensions().fontScale > 1.3;
  return <View style={s.tight}>
    <Type theme={theme} role={large ? 'title' : 'display'}>{title}</Type>
    {detail && <Type theme={theme} color={theme.muted}>{detail}</Type>}
  </View>;
}

export function Note({ children }: { children: ReactNode }) {
  const { theme } = useCommunity();
  return <Type theme={theme} color={theme.muted} role="caption">{children}</Type>;
}

export function Panel({ children }: { children: ReactNode }) {
  const { theme } = useCommunity();
  return <View style={[s.panel, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>{children}</View>;
}

export function Row({ label, detail, icon, onPress }: {
  label: string; detail?: string; icon?: IconName; onPress(): void;
}) {
  const { theme } = useCommunity();
  return <PressFeedback kind="row" accessibilityLabel={label} accessibilityHint={detail} onPress={onPress}
    style={[s.row, { borderColor: theme.line }]}>
    {icon && <Icon name={icon} color={theme.action} size={23} />}
    <View style={[s.fill, s.tight]}>
      <Type theme={theme} role="strong">{label}</Type>
      {detail && <Note>{detail}</Note>}
    </View>
    <Icon name="chevron-right" color={theme.action} size={19} />
  </PressFeedback>;
}

export function Choice({ label, selected, toggle, radio, detail }: {
  label: string; selected: boolean; toggle(): void; radio?: boolean; detail?: string;
}) {
  const { theme } = useCommunity();
  return <PressFeedback kind="row" accessibilityLabel={label} accessibilityHint={detail}
    accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityState={{ checked: selected }} onPress={toggle}
    style={[s.choice, { borderColor: selected ? theme.action : theme.line, borderRadius: theme.radius,
      backgroundColor: selected ? theme.soft : theme.card }]}>
    <Tick theme={theme} checked={selected} />
    <View style={[s.tight, { flexShrink: 1 }]}>
      <Type theme={theme} role="strong">{label}</Type>
      {detail && <Note>{detail}</Note>}
    </View>
  </PressFeedback>;
}

export function PickOne<T extends string>({ title, choices, value, select }: {
  title: string; choices: readonly (readonly [T, string])[]; value: T | null; select(value: T): void;
}) {
  const { theme } = useCommunity();
  return <View style={s.stack}>
    <Type theme={theme} role="strong">{title}</Type>
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={s.wrap}>{choices.map(([id, label]) =>
      <Choice key={id} label={label} selected={value === id} radio toggle={() => select(id)} />)}</View>
  </View>;
}

export function Field({ label, value, set, max = 60, secret = false }: {
  label: string; value: string; set(value: string): void; max?: number; secret?: boolean;
}) {
  const { theme } = useCommunity();
  return <View style={s.tight}>
    <Type theme={theme} role="strong">{label}</Type>
    <TextInput accessibilityLabel={label} value={value} onChangeText={set} maxLength={max}
      autoCapitalize={secret ? 'none' : 'sentences'} autoCorrect={false} autoComplete="off" spellCheck={false}
      secureTextEntry={secret} style={[s.input, { backgroundColor: theme.card, borderColor: theme.muted,
        fontFamily: theme.body, color: theme.ink, borderRadius: theme.radius }]} />
  </View>;
}

export function Submit({ label, reason, onPress, quiet }: {
  label: string; reason?: string; onPress(): void; quiet?: boolean;
}) {
  const { theme } = useCommunity();
  return <View style={s.tight}>
    <Action theme={theme} label={label} disabled={!!reason} hint={reason} kind={quiet ? 'outline' : 'primary'}
      onPress={() => { if (!reason) onPress(); }} />
    {reason && <Note>{reason}</Note>}
  </View>;
}

export function Confirm({ label, explain, onConfirm }: { label: string; explain: string; onConfirm(): void }) {
  const [open, setOpen] = useState(false);
  const { theme } = useCommunity();
  return open ? <Panel>
    <Type theme={theme}>{explain}</Type>
    <Submit label={`Confirm ${label.toLowerCase()}`} onPress={onConfirm} />
    <Action theme={theme} kind="quiet" label="Cancel" onPress={() => setOpen(false)} />
  </Panel> : <Submit label={label} quiet onPress={() => setOpen(true)} />;
}

type ReadState<T> = { data: T } | { error: unknown };
export function Read<T>({ name, load, children, fallback }: {
  name: string; load(): Promise<T>; children(data: T): ReactNode; fallback?: ReactNode;
}) {
  const { session, theme, lostAccess } = useCommunity();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ReadState<T>>();
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session.current()) return;
      try {
        const data = await loader.current();
        if (mounted && session.current()) setState({ data });
      } catch (error) {
        if (mounted && session.current() && !lostAccess(error)) setState({ error });
      }
    }
    void run();
    return () => { mounted = false; };
  }, [session, attempt]);
  if (!state) return <Note>Loading {name}…</Note>;
  if ('error' in state) return <><Panel>
    <View accessibilityRole="alert"><Type theme={theme}>{failure(state.error, `We couldn’t load ${name}. Try again.`)}</Type></View>
    <Submit label={`Retry ${name}`} quiet onPress={() => { setState(undefined); setAttempt(value => value + 1); }} />
  </Panel>{fallback}</>;
  return <>{children(state.data)}</>;
}
