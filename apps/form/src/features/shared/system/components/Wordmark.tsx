// The lowercase "form" wordmark: Bricolage 700, 24/29 at Standard and 26/31 at Large (it never scales further
// with the system text size), tracking -0.2, ink. It names the app, so assistive tech reads it as "Form".
import { useFormTheme } from '../theme';
import { SystemText } from './Text';

export const wordmarkText = 'form';

export function Wordmark({ testID = 'system-wordmark' }: { testID?: string }) {
  const { color } = useFormTheme();
  return (
    <SystemText role="wordmark" testID={testID} accessibilityRole="header" accessibilityLabel="Form" style={{ color: color.ink }}>
      {wordmarkText}
    </SystemText>
  );
}
