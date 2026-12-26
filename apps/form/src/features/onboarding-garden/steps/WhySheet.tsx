// The short explanation behind every small question mark. Health statements carry a source already used in this repository.
import { Linking, StyleSheet, View } from 'react-native';
import type { Why, WhyId } from '../model';
import { space } from '../tokens';
import { QuietButton, Sheet, Txt } from '../ui';

export function WhySheet({ id, why, onClose }: { id: WhyId | null; why: Why | null; onClose: () => void }) {
  return (
    <Sheet visible={!!why} title={why?.title ?? ''} onClose={onClose} testID={id ? `garden-why-${id}` : undefined}>
      {why ? (
        <>
          {why.body.map((line) => <Txt key={line}>{line}</Txt>)}
          {why.source ? (
            <View style={s.source}>
              <Txt role="small" tone="soft">{`Public health guideline, not a single study. Source: ${why.source.label}. General information, not medical advice.`}</Txt>
              <QuietButton on="paper" label="Open the source" icon="external-link" onPress={() => void Linking.openURL(why.source?.url ?? '')} style={s.open} />
            </View>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({ source: { gap: space.s10, marginTop: space.s4 }, open: { alignSelf: 'flex-start' } });
