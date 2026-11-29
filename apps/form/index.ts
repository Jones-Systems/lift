import { registerRootComponent } from 'expo';

if (process.env.EXPO_OS === 'web' && process.env.EXPO_PUBLIC_FORM_CHECKINS_PREVIEW === '1') {
  registerRootComponent(require('./preview/community-checkins.web').default);
} else {
  registerRootComponent(require('./App').default);
}
