// Gera o app Android: node scripts/android.mjs apk|release|store
//   apk = teste (debug) · release = AAB da Play Store · store = APK assinado (Galaxy Store e outras lojas)
// Encontra o Java 21 e o Android SDK instalados em ~/Android (ou usa JAVA_HOME/ANDROID_HOME).
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const mode = ['release', 'store'].includes(process.argv[2]) ? process.argv[2] : 'apk';
const base = join(homedir(), 'Android');
const env = { ...process.env };

if (!env.JAVA_HOME && existsSync(base)) {
  const jdk = readdirSync(base).find((d) => d.startsWith('jdk-21'));
  if (jdk) env.JAVA_HOME = join(base, jdk);
}
if (!env.ANDROID_HOME && existsSync(join(base, 'Sdk'))) env.ANDROID_HOME = join(base, 'Sdk');

console.log('> build web + sync');
execSync('npx vite build && npx cap sync android', { stdio: 'inherit', env });

const task = { release: 'bundleRelease', store: 'assembleRelease', apk: 'assembleDebug' }[mode];
console.log(`> gradle ${task}`);
const r =
  process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/c', join(process.cwd(), 'android', 'gradlew.bat'), task], { cwd: 'android', stdio: 'inherit', env })
    : spawnSync('./gradlew', [task], { cwd: 'android', stdio: 'inherit', env });
if (r.error) console.error(r.error);
if (r.status !== 0) process.exit(r.status ?? 1);

const outputs = {
  release: 'AAB: android/app/build/outputs/bundle/release/app-release.aab',
  store: 'APK de loja: android/app/build/outputs/apk/release/app-release.apk',
  apk: 'APK: android/app/build/outputs/apk/debug/app-debug.apk',
};
console.log(`
✅ ${outputs[mode]}`);
