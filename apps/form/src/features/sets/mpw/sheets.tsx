// The two sheets every version can open: Apple's own confirmation (a sample; nothing is charged) and the plain facts.
import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { chargeLine, INFO, offerLine, type InfoId } from './data';
import { Appear, Close, s as k, T, Tap, useSet } from './kit';
import { firstCharge, type PayWith } from './store';
import { appleSheet as A, HAIR, layer, MAX_WIDTH, RING, ROUND, SCRIM, TARGET, u } from './tokens';

function Sheet({ label, onClose, children, bg, corner }: { label: string; onClose: () => void; children: ReactNode; bg: string; corner: number }) {
  const { bottom, size } = useSet();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <View style={s.over}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
      <Appear rise={u * 8} style={s.wide}>
        <View accessibilityViewIsModal role="dialog" aria-label={label} style={[s.sheet, { backgroundColor: bg, borderTopLeftRadius: corner, borderTopRightRadius: corner, paddingBottom: bottom + u * 2, maxHeight: size.height * 0.88 }]}>{children}</View>
      </Appear>
    </View>
  );
}

const PAY_WITH: readonly { id: PayWith; label: string; line: string }[] = [
  { id: 'card', label: 'Card ending 4417', line: 'Your usual card' },
  { id: 'old-card', label: 'Card ending 0021', line: 'Expired in November' },
  { id: 'family', label: 'Ask to Buy', line: 'Someone in your family group approves it' },
];

/** Stands in for Apple's sheet, so the whole path can be walked. The three ways to pay lead to yes, no and wait. */
export function AppleSheet() {
  const { state, send, scale } = useSet();
  const words = (size: number, strong = false, color: string = A.ink) => ({ fontFamily: strong ? 'AtkinsonNext700' : 'AtkinsonNext400', fontSize: Math.round(size * scale), lineHeight: Math.round(size * 1.36 * scale), color });
  return (
    <Sheet label="App Store" onClose={() => send({ type: 'dismiss' })} bg={A.paper} corner={A.corner * 2}>
      <ScrollView testID="mpw-apple" contentContainerStyle={s.apple}>
        <View style={k.between}><Text accessibilityRole="header" style={words(20, true)}>App Store</Text><Text style={words(16, false, A.soft)}>Sample, nothing is charged</Text></View>
        <View style={[s.card, { backgroundColor: A.surface }]}>
          <Text style={words(17, true)}>{state.billing === 'block' ? 'Form, one 12-week block' : `Form membership, ${state.billing === 'year' ? 'yearly' : 'monthly'}`}</Text>
          <Text style={words(16)}>{offerLine(state.billing)}</Text>
          <Text style={words(16, false, A.soft)}>{chargeLine(state.billing, firstCharge(state))}</Text>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Pay with" style={[s.card, s.tightCard, { backgroundColor: A.surface }]}>
          {PAY_WITH.map((way, i) => (
            <Tap key={way.id} role="radio" on={state.payWith === way.id} label={`${way.label}. ${way.line}`} testID={`mpw-pay-with-${way.id}`} onPress={() => send({ type: 'pay-with', payWith: way.id })}
              style={[s.way, i > 0 && { borderTopWidth: HAIR, borderTopColor: A.line }]}>
              <View style={k.fill}><Text style={words(16, true)}>{way.label}</Text><Text style={words(16, false, A.soft)}>{way.line}</Text></View>
              {state.payWith === way.id ? <Icon name="check" size={22} color={A.action} /> : null}
            </Tap>
          ))}
        </View>
        <Tap label="Confirm" testID="mpw-confirm" onPress={() => send({ type: 'confirm' })} style={[s.confirm, { backgroundColor: A.action }]}><Text style={[words(18, true, A.surface), k.centre]}>Confirm</Text></Tap>
        <Tap label="Cancel" testID="mpw-cancel" onPress={() => send({ type: 'dismiss' })} style={s.cancel}><Text style={[words(17, true, A.action), k.centre]}>Cancel</Text></Tap>
      </ScrollView>
    </Sheet>
  );
}

export function InfoSheet({ id, onClose }: { id: InfoId; onClose: () => void }) {
  const { look } = useSet(), info = INFO[id];
  return (
    <Sheet label={info.title} onClose={onClose} bg={look.paper} corner={u * 8}>
      <ScrollView testID={`mpw-info-${id}`} contentContainerStyle={[s.info, { paddingHorizontal: look.gutter }]}>
        <View style={k.head}><T r="title" header style={k.fill}>{info.title}</T><Close onPress={onClose} testID="mpw-info-close" /></View>
        {info.parts.map((part) => <View key={part.head} style={s.part}><T r="strong">{part.head}</T><T c="soft">{part.text}</T></View>)}
      </ScrollView>
    </Sheet>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: layer.sheet, justifyContent: 'flex-end', alignItems: 'center' }, wide: { width: '100%', maxWidth: MAX_WIDTH }, sheet: { overflow: 'hidden' },
  apple: { padding: u * 5, gap: u * 3 }, card: { borderRadius: A.corner, padding: u * 4, gap: u }, tightCard: { paddingVertical: u, gap: 0 }, way: { flexDirection: 'row', alignItems: 'center', gap: u * 3, paddingVertical: u * 2.5 },
  confirm: { minHeight: u * 13, borderRadius: ROUND, alignItems: 'center' }, cancel: { minHeight: TARGET, alignItems: 'center' }, info: { paddingTop: u * 5, paddingBottom: u * 4, gap: u * 4 }, part: { gap: u * 0.5 }, mark: { borderWidth: RING },
});
