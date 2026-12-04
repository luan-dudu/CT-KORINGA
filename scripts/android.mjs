// Gera o app Android: node scripts/android.mjs apk|release
// Encontra o Java 21 e o Android SDK instalados em ~/Android (ou usa JAVA_HOME/ANDROID_HOME).
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const mode = process.argv[2] === 'release' ? 'release' : 'apk';
const base = join(homedir(), 'Android');
const env = { ...process.env };

if (!env.JAVA_HOME && existsSync(base)) {
  const jdk = readdirSync(base).find((d) => d.startsWith('jdk-21'));
  if (jdk) env.JAVA_HOME = join(base, jdk);
}
if (!env.ANDROID_HOME && existsSync(join(base, 'Sdk'))) env.ANDROID_HOME = join(base, 'Sdk');

console.log('> build web + sync');
execSync('npx vite build && npx cap sync android', { stdio: 'inherit', env });

const task = mode === 'release' ? 'bundleRelease' : 'assembleDebug';
console.log(`> gradle ${task}`);
const r =
  process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/c', join(process.cwd(), 'android', 'gradlew.bat'), task], { cwd: 'android', stdio: 'inherit', env })
    : spawnSync('./gradlew', [task], { cwd: 'android', stdio: 'inherit', env });
if (r.error) console.error(r.error);
if (r.status !== 0) process.exit(r.status ?? 1);

console.log(
  mode === 'release'
    ? '\n✅ AAB: android/app/build/outputs/bundle/release/app-release.aab'
    : '\n✅ APK: android/app/build/outputs/apk/debug/app-debug.apk',
);
