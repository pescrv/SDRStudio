import { describe, expect, it } from 'vitest';
import { loadBuiltInBandplans, mergeActiveBands, findBandsAtFrequency } from '../bandplanLoader';
import { evaluateRfCoach } from '../rfCoach';

describe('RF Coach Diagnostics', () => {
  const packs = loadBuiltInBandplans();
  const activeBands = mergeActiveBands(packs, new Set(['eu-es', 'theme-aviation', 'theme-pmr-ism-iot']));

  it('detects wrong modulation in airband and ADC gain clipping', () => {
    const airBand = findBandsAtFrequency(activeBands, 126_500_000)[0];
    const diags = evaluateRfCoach({
      frequencyHz: 126_500_000,
      activeBand: airBand,
      mode: 'NFM',
      bandwidthHz: 12_500,
      rfGainDb: 47,
      fmNotchEnabled: false,
      squelchEnabled: true,
      squelchDb: -68,
      antennaId: 'quarter-wave',
      rxPolarization: 'vertical',
      locationId: 'indoor-window',
      antennaHeightM: 9,
      coaxId: 'rg58',
      coaxLengthM: 3,
      snrDb: 10,
      clipping: true,
    });

    const ids = diags.map((d) => d.id);
    expect(ids).toContain('adc-clipping');
    expect(ids).toContain('mode-mismatch');

    const modeDiag = diags.find((d) => d.id === 'mode-mismatch');
    expect(modeDiag?.fixPatch?.mode).toBe('AM');
  });

  it('detects cross polarization and confirms healthy chain when fixed', () => {
    const pmrBand = findBandsAtFrequency(activeBands, 446_006_250)[0];

    const bad = evaluateRfCoach({
      frequencyHz: 446_006_250,
      activeBand: pmrBand,
      mode: 'NFM',
      bandwidthHz: 12_500,
      rfGainDb: 28,
      fmNotchEnabled: true,
      squelchEnabled: true,
      squelchDb: -72,
      antennaId: 'quarter-wave',
      rxPolarization: 'horizontal',
      locationId: 'balcony',
      antennaHeightM: 12,
      coaxId: 'rg213',
      coaxLengthM: 4,
      snrDb: 8,
      clipping: false,
    });
    expect(bad.some((d) => d.id === 'polarization-mismatch')).toBe(true);

    const good = evaluateRfCoach({
      frequencyHz: 446_006_250,
      activeBand: pmrBand,
      mode: 'NFM',
      bandwidthHz: 12_500,
      rfGainDb: 28,
      fmNotchEnabled: true,
      squelchEnabled: true,
      squelchDb: -72,
      antennaId: 'quarter-wave',
      rxPolarization: 'vertical',
      locationId: 'balcony',
      antennaHeightM: 12,
      coaxId: 'rg213',
      coaxLengthM: 4,
      snrDb: 24,
      clipping: false,
    });
    expect(good[0]?.id).toBe('optimal-setup');
  });
});
