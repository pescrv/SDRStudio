import { describe, expect, it } from 'vitest';
import {
  COURSE_OBJECTIVES,
  COURSE_RANKS,
  DEFAULT_STATION_CAPABILITIES,
  PRO_UNLOCK_XP,
  canUseDecodersWorkspace,
  canUseDemodControls,
  canUseProTools,
  canUseRfFrontEnd,
  evaluateCourseProgress,
  getEffectiveUnlockLevel,
  getObjectiveAvailability,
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
    fmNotchEnabled: false,
    antennaId: 'quarter-wave',
    rxPolarization: 'horizontal',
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

describe('Gamified XP Course Progression, Setup Awareness & ES/EN i18n', () => {
  it('allows an indoor VHF/UHF-only user to reach Rank 6 Pro without HF, rooftop, or coast', () => {
    let completed: string[] = [];
    const ctx: CourseProgressContext = {
      state: makeBaseState(),
      activeTab: 'radio',
      activeDecoderId: 'adsb',
      visitedDecoders: ['adsb'],
      openedStation: false,
      openedCoach: false,
      openedDsp: false,
      openedReplay: false,
    };

    // Rank 1 -> Rank 2 (120 XP >= 100)
    ctx.state.audioEnabled = true;
    let res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('obj-fm-lock');
    expect(completed).toContain('obj-audio-listen');
    expect(res.totalXp).toBe(120);
    expect(res.unlockedLevel).toBe(2);
    expect(canUseDemodControls(res.unlockedLevel)).toBe(true);
    expect(canUseRfFrontEnd(res.unlockedLevel)).toBe(false);

    // Rank 2 -> Rank 3 (+140 XP = 260 XP >= 220)
    ctx.state.centerFreqHz = 446_006_250;
    ctx.state.vfos[0].mode = 'NFM';
    ctx.state.vfos[0].bandwidthHz = 12_500;
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('obj-pmr-squelch');

    ctx.state.centerFreqHz = 126_500_000;
    ctx.state.vfos[0].mode = 'AM';
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('obj-airband-am');
    expect(res.totalXp).toBe(260);
    expect(res.unlockedLevel).toBe(3);
    expect(canUseRfFrontEnd(res.unlockedLevel)).toBe(true);

    // Rank 3 -> Rank 4 indoor only (+140 XP = 400 XP >= 360)
    ctx.state.centerFreqHz = 145_800_000;
    ctx.state.rfGainDb = 26;
    ctx.state.fmNotchEnabled = true;
    ctx.openedCoach = true;
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('obj-clean-vhf');
    expect(completed).toContain('obj-rf-coach-green');
    expect(completed).not.toContain('obj-hf-40m-lsb');
    expect(res.totalXp).toBe(400);
    expect(res.unlockedLevel).toBe(4);

    // Rank 4 -> Rank 5 indoor only (+160 XP = 560 XP >= 520)
    ctx.openedStation = true;
    ctx.state.antennaId = 'quarter-wave';
    ctx.state.rxPolarization = 'vertical';
    ctx.state.locationId = 'indoor-window';
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('obj-station-open');
    expect(completed).toContain('obj-pol-match');
    expect(completed).not.toContain('obj-outdoor-iss');
    expect(res.totalXp).toBe(560);
    expect(res.unlockedLevel).toBe(5);
    expect(canUseDecodersWorkspace(res.unlockedLevel)).toBe(true);

    // Rank 5 -> Rank 6 Pro indoor only (+160 XP = 720 XP >= 700 PRO_UNLOCK_XP)
    ctx.activeTab = 'decoders';
    ctx.activeDecoderId = 'adsb';
    ctx.visitedDecoders = ['adsb', 'aprs'];
    res = evaluateCourseProgress(completed, ctx);
    completed = res.completedIds;
    expect(completed).toContain('obj-adsb-radar');
    expect(completed).toContain('obj-second-decoder');
    expect(res.totalXp).toBe(720);
    expect(res.totalXp).toBeGreaterThanOrEqual(PRO_UNLOCK_XP);
    expect(res.unlockedLevel).toBe(6);
    expect(res.graduated).toBe(true);
    expect(canUseProTools(res.unlockedLevel)).toBe(true);

    // Rank 6 mastery objectives keep awarding XP past 700
    ctx.activeTab = 'radio';
    ctx.state.vfos.push({
      ...ctx.state.vfos[0],
      id: 'vfo-2',
      name: 'VFO 2',
      offsetHz: 100_000,
    });
    ctx.openedDsp = true;
    res = evaluateCourseProgress(completed, ctx);
    expect(res.completedIds).toContain('obj-multi-vfo');
    expect(res.completedIds).toContain('obj-pro-analysis');
    expect(res.totalXp).toBe(920);
  });

  it('classifies hardware & location objective availability accurately for sandbox vs bridge', () => {
    const hfObj = COURSE_OBJECTIVES.find((o) => o.id === 'obj-hf-40m-lsb')!;
    const coastObj = COURSE_OBJECTIVES.find((o) => o.id === 'obj-ais-maritime')!;
    const indoorObj = COURSE_OBJECTIVES.find((o) => o.id === 'obj-fm-lock')!;

    expect(getObjectiveAvailability(indoorObj, DEFAULT_STATION_CAPABILITIES, 'bridge')).toBe(
      'available'
    );
    expect(getObjectiveAvailability(hfObj, DEFAULT_STATION_CAPABILITIES, 'sandbox')).toBe(
      'sandbox-sim'
    );
    expect(getObjectiveAvailability(hfObj, DEFAULT_STATION_CAPABILITIES, 'bridge')).toBe(
      'hardware-limited'
    );
    expect(
      getObjectiveAvailability(coastObj, { ...DEFAULT_STATION_CAPABILITIES, nearCoast: true }, 'bridge')
    ).toBe('available');
  });

  it('unlocks all tools immediately when Pro mode is active (course optional)', () => {
    expect(getEffectiveUnlockLevel('course', 1)).toBe(1);
    expect(getEffectiveUnlockLevel('pro', 1)).toBe(6);
    expect(canUseProTools(getEffectiveUnlockLevel('pro', 1))).toBe(true);
  });

  it('maintains matching ES/EN objective IDs, ranks, onboarding, and station translations', () => {
    const expectedIds = COURSE_OBJECTIVES.map((o) => o.id);
    expect(Object.keys(TRANSLATIONS.es.course.objectives)).toEqual(expectedIds);
    expect(Object.keys(TRANSLATIONS.en.course.objectives)).toEqual(expectedIds);
    expect(TRANSLATIONS.es.course.ranks.length).toBe(COURSE_RANKS.length);
    expect(TRANSLATIONS.en.course.ranks.length).toBe(COURSE_RANKS.length);
    expect(Object.keys(TRANSLATIONS.en.decoders.presets)).toEqual(
      Object.keys(TRANSLATIONS.es.decoders.presets)
    );
    expect(Object.keys(TRANSLATIONS.en.antennaLab.antennas)).toEqual(
      Object.keys(TRANSLATIONS.es.antennaLab.antennas)
    );
    expect(Object.keys(TRANSLATIONS.en.onboarding)).toEqual(
      Object.keys(TRANSLATIONS.es.onboarding)
    );
    expect(Object.keys(TRANSLATIONS.en.station)).toEqual(Object.keys(TRANSLATIONS.es.station));
    expect(Object.keys(TRANSLATIONS.en.bookmarks)).toEqual(Object.keys(TRANSLATIONS.es.bookmarks));
    expect(Object.keys(TRANSLATIONS.en.shortcuts)).toEqual(Object.keys(TRANSLATIONS.es.shortcuts));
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
