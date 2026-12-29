// 10. One question, close up. The first arrangement with very large light words and the camera close to one part at a time. The app's
// cream fills the screen for the questions; then each finding and each exercise has a screen and a close picture of its own.
import { paper } from '../skin';
import { Dress, useRoom, Wash } from '../ui';
import { StyleSheet } from 'react-native';
import { V1 } from './V1';

export function V10() {
  const { state, skin } = useRoom(), asking = state.step === 'start' || state.step === 'check';
  const dress = asking ? skin : { ...skin, page: paper.page, page2: paper.page2, soft: paper.soft };
  return <Dress skin={dress}><Wash color={dress.page} style={styles.fill}><V1 big close /></Wash></Dress>;
}
const styles = StyleSheet.create({ fill: { flex: 1, overflow: 'hidden' } });
