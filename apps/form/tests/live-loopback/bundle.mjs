// Run from apps/form after building the API. Never modify the input artifact.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { safetyReply } from '../../../../services/api/dist/src/coach/rules.js';

const [, , source, destination] = process.argv;
if (!source || !destination) throw new Error('Supply a simulator .app and a fresh destination .app');
const plist = join(source, 'Info.plist');
const platform = execFileSync('plutil', ['-extract', 'DTPlatformName', 'raw', plist], { encoding: 'utf8' }).trim();
if (platform !== 'iphonesimulator') throw new Error('Simulator only');
const warning = safetyReply('My chest hurts');
if (!warning) throw new Error('Missing shared safety fixture');
const scratch = mkdtempSync(resolve('tests/live-loopback/entry-'));
try {
  cpSync(source, destination, { recursive: true, force: false, errorOnExist: true });
  execFileSync('plutil', ['-replace', 'CFBundleIdentifier', '-string', 'org.example.form.voiceprobe', join(destination, 'Info.plist')]);
  const entry = join(scratch, 'entry.js');
  writeFileSync(entry, "import { probe } from '../probe'; probe(" + JSON.stringify(warning) + ');');
  execFileSync(process.execPath, ['node_modules/expo/bin/cli', 'export:embed', '--platform', 'ios',
    '--entry-file', entry, '--dev', 'false', '--max-workers', '1',
    '--bundle-output', resolve(destination, 'main.jsbundle')], { stdio: 'inherit',
    env: { ...process.env, EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1', NODE_ENV: 'production' } });
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
