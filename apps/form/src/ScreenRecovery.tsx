import { Component, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { tokens as t } from './variants/a/tokens';

// This screen also works before fonts, account data or the normal screen providers are ready.
// Retry remounts just the failed subtree. It never signs out, clears local sets or starts a new workout.
export class ScreenRecovery extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <SafeAreaProvider>
        <SafeAreaView style={s.page} testID="screen-recovery">
          <ScrollView contentContainerStyle={s.content}>
            <Text accessibilityRole="header" style={s.title}>Let’s try that again</Text>
            <Text style={s.body}>Form couldn’t open this screen. Trying again won’t clear sets waiting to sync on this phone.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Try again" testID="a-recovery-retry"
              onPress={() => this.setState({ failed: false })} style={({ pressed }) => [s.button, pressed && s.pressed]}>
              <Text style={s.label}>Try again</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: t.color.canvas },
  content: { flexGrow: 1, justifyContent: 'center', gap: t.space.s20, padding: t.layout.frame.gutter },
  title: { color: t.color.ink, fontSize: t.type.pageTitle.fontSize, fontWeight: t.type.pageTitle.fontWeight },
  body: { color: t.color.secondary, fontSize: t.type.body.fontSize, lineHeight: t.type.body.lineHeight },
  button: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.color.action, borderRadius: t.radius.button,
    minHeight: t.layout.button.minHeight, paddingVertical: t.layout.button.paddingY, paddingHorizontal: t.layout.button.paddingX },
  pressed: { backgroundColor: t.color.actionPressed },
  label: { color: t.color.onAction, fontSize: t.type.button.fontSize, fontWeight: t.type.button.fontWeight },
});
