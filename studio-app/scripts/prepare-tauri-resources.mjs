import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const studioAppDir = resolve(__dirname, '..');
const sourceBandplans = resolve(studioAppDir, '..', 'studio_config', 'bandplans');
const targetBandplans = resolve(studioAppDir, 'src-tauri', 'resources', 'bandplans');

if (!existsSync(sourceBandplans)) {
  throw new Error(`Bandplans directory not found at ${sourceBandplans}`);
}

rmSync(targetBandplans, { recursive: true, force: true });
mkdirSync(targetBandplans, { recursive: true });
cpSync(sourceBandplans, targetBandplans, { recursive: true });
console.log(`Copied Tauri bandplan resources -> ${targetBandplans}`);
