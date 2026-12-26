// The person's earlier notes and where each one is. STUB.
import { View } from 'react-native';
import { ActionButton } from '../kit';

export function SentNotes({ onBack }: { onBack: () => void; onNew: () => void }) {
  return <View testID="margin-screen-notes"><ActionButton label="Back" onPress={onBack} /></View>;
}
