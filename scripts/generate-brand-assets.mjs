import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const root = process.cwd();

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function renderSvgToPng(svgPath, outPath, width) {
  const svg = fs.readFileSync(svgPath, 'utf8');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
  });
  const pngData = resvg.render().asPng();
  ensureDir(path.dirname(outPath));
  fs.writeFileSync(outPath, pngData);
  console.log(`Generated ${path.relative(root, outPath)} (${width}px)`);
}

const mainLogoSvg = path.join(root, 'assets/logo/qr-studio-logo.svg');
const fgSvg = path.join(root, 'assets/logo/qr-studio-adaptive-fg.svg');
const bgSvg = path.join(root, 'assets/logo/qr-studio-adaptive-bg.svg');
const featureSvg = path.join(root, 'assets/logo/feature-graphic.svg');

// Public web assets
ensureDir(path.join(root, 'public'));
fs.copyFileSync(mainLogoSvg, path.join(root, 'public/favicon.svg'));
fs.copyFileSync(mainLogoSvg, path.join(root, 'public/logo.svg'));
renderSvgToPng(mainLogoSvg, path.join(root, 'public/favicon.png'), 64);

// Store assets
renderSvgToPng(mainLogoSvg, path.join(root, 'store/assets/icon-512.png'), 512);
renderSvgToPng(featureSvg, path.join(root, 'store/assets/feature-graphic-1024x500.png'), 1024);

// Standalone adaptive assets
renderSvgToPng(fgSvg, path.join(root, 'assets/logo/qr-studio-adaptive-fg.png'), 432);
renderSvgToPng(bgSvg, path.join(root, 'assets/logo/qr-studio-adaptive-bg.png'), 432);

// Android mipmap + splash assets (when android/ exists)
const androidRes = path.join(root, 'android/app/src/main/res');
if (fs.existsSync(androidRes)) {
  const densities = [
    { dir: 'mipmap-mdpi', launcher: 48, adaptive: 108 },
    { dir: 'mipmap-hdpi', launcher: 72, adaptive: 162 },
    { dir: 'mipmap-xhdpi', launcher: 96, adaptive: 216 },
    { dir: 'mipmap-xxhdpi', launcher: 144, adaptive: 324 },
    { dir: 'mipmap-xxxhdpi', launcher: 192, adaptive: 432 },
  ];

  for (const d of densities) {
    const mipDir = path.join(androidRes, d.dir);
    renderSvgToPng(mainLogoSvg, path.join(mipDir, 'ic_launcher.png'), d.launcher);
    renderSvgToPng(mainLogoSvg, path.join(mipDir, 'ic_launcher_round.png'), d.launcher);
    renderSvgToPng(fgSvg, path.join(mipDir, 'ic_launcher_foreground.png'), d.adaptive);
    renderSvgToPng(bgSvg, path.join(mipDir, 'ic_launcher_background.png'), d.adaptive);
  }

  renderSvgToPng(mainLogoSvg, path.join(androidRes, 'drawable/splash_logo.png'), 288);
}
