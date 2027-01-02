// While someone looks for the page: one slim bar at the very top. The app moves down to make room for it, so it can never lie
// over the tabs, Coach, a sheet, a set or the keyboard, and everything at the foot of the screen stays where the hand expects it.
import { View } from 'react-native';
import { TextScaleOverride } from '../../../variants/a/theme';
import { Button, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { sizes, WORDY } from './tokens';

export function Bar({ onReport, onStop }: { onReport: () => void; onStop: () => void }) {
  const styles = useStyles();
  return <View testID="report-bar" role="region" aria-label="Your report is open" style={styles.bar}><Inside onReport={onReport} onStop={onStop} /></View>;
}
/** The same bar inside a message, to show what to look for. It is a picture of it, so it can't be pressed. */
export function BarPicture() {
  const styles = useStyles();
  return <View role="img" aria-label="The bar at the top of the screen, with the button Report this page" style={styles.picture}><View aria-hidden pointerEvents="none"><Inside /></View></View>;
}
/** First launch has no Coach and no Help yet, so its way to start is a quiet line in the same place. */
export function FirstLine({ onReport }: { onReport: () => void }) {
  const styles = useStyles(), { scale } = useLook();
  return <View style={[styles.bar, styles.first]}><TextScaleOverride fontScale={Math.min(scale, WORDY)}><View style={[styles.row, styles.end]}><Button small kind="plain" icon="bug" testID="report-first" label="Report a problem" onPress={onReport} style={styles.stop} /></View></TextScaleOverride></View>;
}
function Inside({ onReport, onStop }: { onReport?: () => void; onStop?: () => void }) {
  const styles = useStyles(), { scale, width } = useLook(), slim = !onReport || width < 380 || scale > 1.1, face = <>
    {onStop ? <Button small kind="plain" testID="report-stop" label="Stop" spoken="Stop looking, and go back to your report" onPress={onStop} style={styles.stop} /> : null}
    <View style={styles.grow}>{slim ? null : <Txt role="caption" tone="soft" style={styles.words}>Go to the page with the problem</Txt>}</View>
    {onReport ? <Button small icon="bug" testID="report-page" label="Report this page" onPress={onReport} style={styles.go} /> : <View focusable={false}><Button small icon="bug" label="Report this page" disabled style={[styles.go, styles.full]} /></View>}</>;
  return <TextScaleOverride fontScale={Math.min(scale, width < 360 ? 1.2 : WORDY)}><View style={styles.row}>{face}</View></TextScaleOverride>;
}

const useStyles = makeStyles(({ c }) => ({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: sizes.bar, justifyContent: 'flex-end', backgroundColor: c.stageDeep, zIndex: 1 },
  row: { height: sizes.barRow, flexDirection: 'row', alignItems: 'center', paddingLeft: space.s8, paddingRight: space.s12, paddingBottom: space.s4, gap: space.s4 }, grow: { flex: 1, minWidth: 0 }, words: { textAlign: 'right', paddingRight: space.s8 },
  first: { backgroundColor: c.stage }, end: { justifyContent: 'flex-end', paddingRight: 0 }, go: { paddingHorizontal: space.s14 }, stop: { paddingHorizontal: space.s12 }, full: { opacity: 1 }, picture: { backgroundColor: c.stageDeep, borderRadius: size.card, paddingTop: space.s4, overflow: 'hidden' },
}));
