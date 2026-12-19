// The only technical details a bug report can carry: platform, app version, build number and the screen it came from.
// Read from the installed build, never from the account or device. Returns null when the build has no publishable
// version, so the opt-in is shown as unavailable instead of sending a guess.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { BugDiagnostics } from '../../api/bugIntake';

const VERSION = /^\d+\.\d+\.\d+(?:-[A-Za-z0-9.]+)?$/;
const BUILD = /^[0-9]+$/;

export function collectBugDiagnostics(screen: BugDiagnostics['screen'] = 'settings'): BugDiagnostics | null {
  const os = Platform.OS;
  if (os !== 'ios' && os !== 'android' && os !== 'web') return null;
  const config = Constants.expoConfig;
  const version = config?.version;
  if (typeof version !== 'string' || version.length > 32 || !VERSION.test(version)) return null;
  const rawBuild = os === 'ios' ? config?.ios?.buildNumber : os === 'android' ? config?.android?.versionCode : undefined;
  const build = rawBuild === undefined || rawBuild === null ? undefined : String(rawBuild);
  return Object.freeze({
    platform: os,
    appVersion: version,
    ...(build !== undefined && build.length <= 32 && BUILD.test(build) ? { buildNumber: build } : {}),
    ...(screen === undefined ? {} : { screen }),
  });
}
