import { describe, expect, it } from 'vitest';
import {
  DECODER_CATALOG,
  computeAdsbMaxRangeKm,
  generateAcarsLog,
  generateAdsbSnapshot,
  generateAisVessels,
  generateAprsLog,
  generateDmrLog,
  generateFt8Log,
  generateMeteorTelemetry,
  generatePocsagLog,
  generateVorTelemetry,
} from '@/decoders/DecoderEngine';
import type { StudioState } from '@/engine/types';

function makeState(overrides: Partial<StudioState> = {}): StudioState {
  return {
    engineMode: 'sandbox',
    bridgeUrl: 'ws://127.0.0.1:5259',
    bridgeStatus: 'disconnected',
    bridgeError: null,
    bridgeSources: [],
    selectedSource: '',
    nativeDecoders: [],
    running: true,
    centerFreqHz: 1_090_000_000,
    sampleRateHz: 2_048_000,
    viewBandwidthHz: 2_048_000,
    viewOffsetHz: 0,
    fftBins: 1024,
    fftSize: 65536,
    fftWindow: 'nuttall',
    fftMinDb: -115,
    fftMaxDb: -15,
    colormap: 'inferno',
    phosphorPersistence: true,
    peakHold: true,
    vfos: [
      {
        id: 'vfo-radio',
        name: 'Radio',
        offsetHz: 0,
        bandwidthHz: 2_000_000,
        mode: 'RAW',
        color: '#22D3EE',
        squelchEnabled: false,
        squelchDb: -75,
        deemphasisUs: 50,
        notchEnabled: false,
        notchOffsetHz: 0,
      },
    ],
    selectedVfoId: 'vfo-radio',
    stepHz: 100_000,
    rfGainDb: 28,
    agcEnabled: false,
    fmNotchEnabled: true,
    antennaId: 'adsb-collinear',
    rxPolarization: 'vertical',
    locationId: 'rooftop',
    antennaHeightM: 22,
    coaxId: 'lmr400',
    coaxLengthM: 5,
    audioEnabled: false,
    audioVolume: 0.65,
    recording: false,
    recordingSeconds: 0,
    lastRecordingSummary: null,
    snrDb: 22,
    signalPeakDb: -55,
    noiseFloorDb: -95,
    clipping: false,
    ...overrides,
  };
}

describe('All-in-One Digital & Aviation Decoders Engine', () => {
  it('exposes all 9 decoders across aviation, digital voice, amateur, and maritime/space', () => {
    const ids = DECODER_CATALOG.map((d) => d.id);
    expect(ids).toEqual(['adsb', 'acars', 'vor', 'dmr', 'pocsag', 'ft8', 'aprs', 'ais', 'meteor']);
  });

  it('couples ADS-B radar detection range to antenna, location, and coax physics', () => {
    const poor = makeState({
      antennaId: 'mag-loop',
      rxPolarization: 'horizontal',
      locationId: 'indoor-desk',
      coaxId: 'rg58',
      coaxLengthM: 15,
    });
    const optimal = makeState();

    const poorRange = computeAdsbMaxRangeKm(poor);
    const optimalRange = computeAdsbMaxRangeKm(optimal);
    expect(optimalRange).toBeGreaterThan(poorRange + 80);

    const optimalSnap = generateAdsbSnapshot(optimal, 10);
    const poorSnap = generateAdsbSnapshot(poor, 10);
    expect(optimalSnap.aircraft.length).toBeGreaterThan(poorSnap.aircraft.length);
  });

  it('couples Meteor LRPT QPSK lock to RHCP antenna/location quality', () => {
    const good = generateMeteorTelemetry(
      makeState({
        antennaId: 'qfh-rhcp',
        rxPolarization: 'rhcp',
        locationId: 'rooftop',
        coaxId: 'lmr400',
      }),
      4.5
    );
    const poor = generateMeteorTelemetry(
      makeState({
        antennaId: 'mag-loop',
        rxPolarization: 'horizontal',
        locationId: 'indoor-desk',
        coaxId: 'rg58',
        coaxLengthM: 18,
      }),
      4.5
    );

    expect(good.viterbiLock).toBe(true);
    expect(good.points).toHaveLength(64);
    expect(good.snrDb).toBeGreaterThan(poor.snrDb);
  });

  it('generates valid telemetry records for VOR, ACARS, DMR, POCSAG, FT8, APRS, and AIS', () => {
    const st = makeState();
    expect(generateVorTelemetry(st, 1).stationId).toBe('RBO');
    expect(generateAcarsLog(1).length).toBeGreaterThan(0);
    expect(generateDmrLog(st, 1).length).toBeGreaterThan(0);
    expect(generatePocsagLog(1).length).toBeGreaterThan(0);
    expect(generateFt8Log(1).length).toBeGreaterThan(0);
    expect(generateAprsLog(1).length).toBeGreaterThan(0);
    expect(generateAisVessels(1).length).toBeGreaterThan(0);
  });
});
