// Builds "Forty Preview": a separate app that installs beside the real one, keeps its own data,
// never updates itself and is never published. Run: npm run dist:preview
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export function previewConfig(build) {
  const { publish, ...rest } = structuredClone(build);
  return {
    ...rest,
    appId: 'com.mindgym.preview',
    productName: 'Forty Preview',
    win: { ...rest.win, executableName: 'Mind Gym Preview' },
    publish: null,
    directories: { ...rest.directories, output: 'dist-preview' },
    extraMetadata: { name: 'mind-gym-preview', productName: 'Forty Preview', mindGymChannel: 'preview' },
    nsis: { ...rest.nsis, shortcutName: 'Forty Preview', artifactName: 'Forty-Preview-Setup-${version}.${ext}' },
  };
}

if (import.meta.filename === process.argv[1]) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mind-gym-preview-')), 'builder.json');
  fs.writeFileSync(file, JSON.stringify(previewConfig(pkg.build), null, 2));
  const cli = path.join(path.dirname(require.resolve('electron-builder/package.json')), 'cli.js');
  const r = spawnSync(process.execPath, [cli, '--config', file, '--publish', 'never', ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
