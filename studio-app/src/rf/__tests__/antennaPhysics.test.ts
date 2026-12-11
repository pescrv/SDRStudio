import { describe, expect, it } from 'vitest';
import {
  calcAntennaDimensions,
  calcCoaxLossDb,
  calcPolarizationLossDb,
  calcRadioHorizonKm,
  calcWavelengthMeters,
  evaluateAntennaSystem,
} from '../antennaPhysics';

describe('RF Antenna, Wavelength, Polarization & Location Physics', () => {
  it('computes wavelength and resonant dimensions accurately for VHF 145.8 MHz and 1090 MHz', () => {
    const lambdaVhf = calcWavelengthMeters(145_800_000);
    expect(lambdaVhf).toBeCloseTo(2.056, 2);

    const dimsVhf = calcAntennaDimensions(145_800_000);
    expect(dimsVhf.halfWaveDipoleM).toBeCloseTo(0.977, 2);
    expect(dimsVhf.quarterWaveMonopoleM).toBeCloseTo(0.488, 2);

    const dimsAdsb = calcAntennaDimensions(1_090_000_000);
    expect(dimsAdsb.wavelengthM).toBeCloseTo(0.275, 2);
    expect(dimsAdsb.quarterWaveMonopoleM).toBeCloseTo(0.065, 2);
  });

  it('computes polarization mismatch losses cleanly', () => {
    expect(calcPolarizationLossDb('vertical', 'vertical')).toBe(0);
    expect(calcPolarizationLossDb('rhcp', 'rhcp')).toBe(0);
    expect(calcPolarizationLossDb('vertical', 'rhcp')).toBe(-3);
    expect(calcPolarizationLossDb('horizontal', 'rhcp')).toBe(-3);
    expect(calcPolarizationLossDb('vertical', 'horizontal')).toBe(-20);
    expect(calcPolarizationLossDb('rhcp', 'lhcp')).toBe(-20);
  });

  it('computes radio horizon and coax attenuation scaling', () => {
    expect(calcRadioHorizonKm(10)).toBeCloseTo(13.0, 1);
    expect(calcRadioHorizonKm(25)).toBeCloseTo(20.6, 1);

    const rg58_1090 = calcCoaxLossDb('rg58', 10, 1_090_000_000);
    const lmr400_1090 = calcCoaxLossDb('lmr400', 10, 1_090_000_000);
    const rg58_100 = calcCoaxLossDb('rg58', 10, 100_000_000);

    expect(lmr400_1090).toBeLessThan(rg58_1090);
    expect(rg58_1090).toBeGreaterThan(rg58_100);
  });

  it('scores rooftop + matched antenna higher than indoor desk + cross-polarized antenna', () => {
    const bad = evaluateAntennaSystem({
      freqHz: 446_006_250,
      txPolarization: 'vertical',
      antennaId: 'mag-loop',
      rxPolarization: 'horizontal',
      locationId: 'indoor-desk',
      antennaHeightM: 4,
      coaxId: 'rg58',
      coaxLengthM: 12,
    });

    const good = evaluateAntennaSystem({
      freqHz: 446_006_250,
      txPolarization: 'vertical',
      antennaId: 'quarter-wave',
      rxPolarization: 'vertical',
      locationId: 'rooftop',
      antennaHeightM: 22,
      coaxId: 'lmr400',
      coaxLengthM: 5,
    });

    expect(good.netSnrDeltaDb).toBeGreaterThan(bad.netSnrDeltaDb + 20);
    expect(good.score).toBeGreaterThan(bad.score);
  });
});
