import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidDir = path.join(root, 'android');
const releaseDir = path.join(root, 'release');

// Load .env if present
const envPath = path.join(root, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function run(cmd, cwd = root) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

run('npm run build');
run('npx cap sync android');

const isWin = process.platform === 'win32';
const gradlew = isWin ? 'gradlew.bat' : './gradlew';

run(`${gradlew} bundleRelease assembleRelease`, androidDir);

const aabSrc = path.join(androidDir, 'app/build/outputs/bundle/release/app-release.aab');
const apkSrc = path.join(androidDir, 'app/build/outputs/apk/release/app-release.apk');
const symbolsSrc = path.join(
  androidDir,
  'app/build/outputs/native-debug-symbols/release/native-debug-symbols.zip'
);

fs.mkdirSync(releaseDir, { recursive: true });

if (fs.existsSync(aabSrc)) {
  const dest = path.join(releaseDir, 'QRStudio-release.aab');
  fs.copyFileSync(aabSrc, dest);
  console.log(`Copied release AAB to ${path.relative(root, dest)}`);
} else {
  throw new Error('Expected app-release.aab was not produced');
}

if (fs.existsSync(apkSrc)) {
  const destApk = path.join(releaseDir, 'QRStudio-release.apk');
  fs.copyFileSync(apkSrc, destApk);
  console.log(`Copied release APK to ${path.relative(root, destApk)}`);
}

if (fs.existsSync(symbolsSrc)) {
  console.log(`Native debug symbols ZIP available at: ${path.relative(root, symbolsSrc)}`);
}
