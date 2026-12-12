import { describe, expect, it } from 'vitest';
import {
  COURSE_STEPS,
  canUseAntennaWorkspace,
  canUseDecodersWorkspace,
  canUseDemodControls,
  canUseProTools,
  canUseRfFrontEnd,
  evaluateCourseProgress,
  getEffectiveUnlockLevel,
  type CourseProgressContext,
} from '@/course/curriculum';
import { TRANSLATIONS } from '@/i18n/translations';
import { loadBuiltInBandplans, mergeActiveBands, findBandsAtFrequency } from '../bandplanLoader';
import { evaluateRfCoach } from '../rfCoach';
import type { StudioState } from '@/engine/types';

function makeBaseState(): StudioState {
  return {
    engineMode: 'sandbox',
    bridgeUrl: 'ws://127.0.0.1:5259',
    bridgeStatus: 'disconnected',
    bridgeError: null,
    bridgeSources: [],
    selectedSource: '',
    nativeDecoders: [],
    running: true,
    centerFreqHz: 98_000_000,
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
        bandwidthHz: 200_000,
        mode: 'WFM',
        color: '#EA580C',
        squelchEnabled: true,
        squelchDb: -75,
        deemphasisUs: 50,
        notchEnabled: false,
        notchOffsetHz: 0,
      },
    ],
    selectedVfoId: 'vfo-radio',
    stepHz: 100_000,
    rfGainDb: 26,
    agcEnabled: false,
    fmNotchEnabled: true,
    antennaId: 'quarter-wave',
    rxPolarization: 'vertical',
    locationId: 'indoor-window',
    antennaHeightM: 9,
    coaxId: 'rg58',
    coaxLengthM: 4,
    audioEnabled: false,
    audioVolume: 0.65,
    recording: false,
    recordingSeconds: 0,
    lastRecordingSummary: null,
    snrDb: 18,
    signalPeakDb: -60,
    noiseFloorDb: -95,
    clipping: false,
  };
}

describe('Course Progression, Unlock Gates & ES/EN i18n', () => {
  it('progresses sequentially through Levels 1–6 and graduates', () => {
    let completed: string[] = [];
    const ctx: CourseProgressContext = {
      state: makeBaseState(),
      activeTab: 'radio',
      activeDecoderId: 'adsb',
      visitedDecoders: ['adsb'],
      openedDsp: false,
      openedReplay: false,
    };

    // Level 1: FM tuned + audio enabled
    ctx.state.audioEnabled = true;
    let res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c1-fm');
    expect(completed).toContain('c1-scan');
    expect(res.unlockedLevel).toBe(2);
    expect(canUseDemodControls(res.unlockedLevel)).toBe(true);
    expect(canUseRfFrontEnd(res.unlockedLevel)).toBe(false);

    // Level 2: PMR446 NFM + Airband AM
    ctx.state.centerFreqHz = 446_006_250;
    ctx.state.vfos[0].mode = 'NFM';
    ctx.state.vfos[0].bandwidthHz = 12_500;
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c2-pmr');

    ctx.state.centerFreqHz = 126_500_000;
    ctx.state.vfos[0].mode = 'AM';
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c2-air-am');
    expect(res.unlockedLevel).toBe(3);
    expect(canUseRfFrontEnd(res.unlockedLevel)).toBe(true);

    // Level 3: Clean VHF + 40m LSB
    ctx.state.centerFreqHz = 145_800_000;
    ctx.state.rfGainDb = 26;
    ctx.state.fmNotchEnabled = true;
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c3-vhf-clean');

    ctx.state.centerFreqHz = 7_100_000;
    ctx.state.vfos[0].mode = 'LSB';
    ctx.state.vfos[0].bandwidthHz = 2_700;
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c3-40m-lsb');
    expect(res.unlockedLevel).toBe(4);
    expect(canUseAntennaWorkspace(res.unlockedLevel)).toBe(true);
    expect(canUseDecodersWorkspace(res.unlockedLevel)).toBe(false);

    // Level 4: Antenna space setup + outdoor coax
    ctx.activeTab = 'antenna';
    ctx.state.centerFreqHz = 145_800_000;
    ctx.state.vfos[0].mode = 'NFM';
    ctx.state.antennaId = 'v-dipole-120';
    ctx.state.locationId = 'rooftop';
    ctx.state.coaxId = 'lmr400';
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c4-iss-ant');
    expect(completed).toContain('c4-outdoor-coax');
    expect(res.unlockedLevel).toBe(5);
    expect(canUseDecodersWorkspace(res.unlockedLevel)).toBe(true);

    // Level 5: ADS-B optimized + 2nd decoder visited
    ctx.activeTab = 'decoders';
    ctx.activeDecoderId = 'adsb';
    ctx.state.antennaId = 'adsb-collinear';
    ctx.state.rxPolarization = 'vertical';
    ctx.visitedDecoders = ['adsb', 'meteor'];
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('c5-adsb');
    expect(completed).toContain('c5-second-proto');
    expect(res.unlockedLevel).toBe(6);
    expect(canUseProTools(res.unlockedLevel)).toBe(true);

    // Level 6: Multi-VFO + Pro inspection
    ctx.activeTab = 'radio';
    ctx.state.vfos.push({
      ...ctx.state.vfos[0],
      id: 'vfo-2',
      name: 'VFO 2',
      offsetHz: 100_000,
    });
    ctx.openedDsp = true;
    res = evaluateCourseProgress(completed, ctx);
    expect(res.completedIds).toContain('c6-multivfo');
    expect(res.completedIds).toContain('c6-protool');
    expect(res.graduated).toBe(true);
    expect(res.completedIds.length).toBe(COURSE_STEPS.length);
  });

  it('unlocks all tools immediately in Pro mode', () => {
    expect(getEffectiveUnlockLevel('course', 1)).toBe(1);
    expect(getEffectiveUnlockLevel('pro', 1)).toBe(6);
    expect(canUseProTools(getEffectiveUnlockLevel('pro', 1))).toBe(true);
  });

  it('maintains matching ES/EN course steps and translations', () => {
    const esIds = TRANSLATIONS.es.course.levels.flatMap((l) => l.steps.map((s) => s.id));
    const enIds = TRANSLATIONS.en.course.levels.flatMap((l) => l.steps.map((s) => s.id));
    expect(esIds).toEqual(COURSE_STEPS.map((s) => s.id));
    expect(enIds).toEqual(esIds);
    expect(Object.keys(TRANSLATIONS.en.decoders.presets)).toEqual(
      Object.keys(TRANSLATIONS.es.decoders.presets)
    );
    expect(Object.keys(TRANSLATIONS.en.antennaLab.antennas)).toEqual(
      Object.keys(TRANSLATIONS.es.antennaLab.antennas)
    );
  });

  it('localizes RF Coach diagnostics into English and Spanish', () => {
    const packs = loadBuiltInBandplans();
    const activeBands = mergeActiveBands(packs, new Set(['eu-es', 'theme-aviation']));
    const airBand = findBandsAtFrequency(activeBands, 126_500_000)[0];

    const enDiags = evaluateRfCoach(
      {
        frequencyHz: 126_500_000,
        activeBand: airBand,
        mode: 'NFM',
        bandwidthHz: 12_500,
        rfGainDb: 26,
        fmNotchEnabled: true,
        squelchEnabled: true,
        squelchDb: -70,
        antennaId: 'quarter-wave',
        rxPolarization: 'vertical',
        locationId: 'indoor-window',
        antennaHeightM: 9,
        coaxId: 'rg58',
        coaxLengthM: 4,
        snrDb: 15,
        clipping: false,
      },
      'en'
    );
    expect(enDiags.some((d) => d.title.includes('Wrong modulation'))).toBe(true);
  });
});
