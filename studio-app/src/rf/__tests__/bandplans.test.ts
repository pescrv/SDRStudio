import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  findBandsAtFrequency,
  loadBuiltInBandplans,
  mergeActiveBands,
  validateBandplanPack,
} from '../bandplanLoader';

describe('Composable Bandplan Configs (regions & themes)', () => {
  const bandplansRoot = path.resolve(__dirname, '../../../../studio_config/bandplans');

  it('validates every JSON file on disk in regions/ and themes/', () => {
    const folders = ['regions', 'themes'] as const;
    const seenPackIds = new Set<string>();
    let totalFiles = 0;
    let regionCount = 0;

    for (const folder of folders) {
      const dir = path.join(bandplansRoot, folder);
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
      expect(files.length).toBeGreaterThan(0);
      if (folder === 'regions') regionCount = files.length;

      for (const file of files) {
        totalFiles++;
        const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'));
        const res = validateBandplanPack(raw);
        expect(res.errors, `${folder}/${file} validation errors`).toEqual([]);
        expect(res.valid).toBe(true);
        expect(res.pack?.kind).toBe(folder === 'regions' ? 'region' : 'theme');
        expect(seenPackIds.has(res.pack!.id)).toBe(false);
        seenPackIds.add(res.pack!.id);
      }
    }

    expect(totalFiles).toBeGreaterThanOrEqual(13);
    expect(regionCount).toBeGreaterThanOrEqual(7);
  });

  it('auto-discovers all packs via Vite import.meta.glob', () => {
    const packs = loadBuiltInBandplans();
    const ids = packs.map((p) => p.id);
    expect(ids).toContain('eu-es');
    expect(ids).toContain('eu-cept');
    expect(ids).toContain('uk-ofcom');
    expect(ids).toContain('us-fcc');
    expect(ids).toContain('latam');
    expect(ids).toContain('jp-mic');
    expect(ids).toContain('global');
    expect(ids).toContain('theme-aviation');
    expect(ids).toContain('theme-satellites');
    expect(ids).toContain('theme-amateur-harec');
  });

  it('composes Spanish CNAF + Themes and prioritizes narrow specific bands on lookup', () => {
    const packs = loadBuiltInBandplans();
    const enabled = new Set(['eu-es', 'theme-satellites', 'theme-pmr-ism-iot', 'theme-aviation']);
    const merged = mergeActiveBands(packs, enabled);

    const issMatches = findBandsAtFrequency(merged, 145_800_000);
    expect(issMatches[0]?.id).toBe('sat-iss-voice');
    expect(issMatches[0]?.recommended.mode).toBe('NFM');

    const pmrMatches = findBandsAtFrequency(merged, 446_006_250);
    expect(pmrMatches[0]?.recommended.mode).toBe('NFM');
    expect(pmrMatches[0]?.rfProfile.polarization).toBe('vertical');

    const ham40mMatches = findBandsAtFrequency(merged, 7_100_000);
    expect(ham40mMatches[0]?.recommended.mode).toBe('LSB');
    expect(ham40mMatches[0]?.rfProfile.recommendedAntennas.length).toBeGreaterThan(0);
  });
});
