import type { DecoderId } from '@/decoders/types';
import type { StudioState, WorkspaceTab } from '@/engine/types';
import type { DemodMode } from '@/rf/types';

export type ExperienceMode = 'course' | 'pro';

export interface CourseProgressContext {
  state: StudioState;
  activeTab: WorkspaceTab;
  activeDecoderId: DecoderId;
  visitedDecoders: DecoderId[];
  openedDsp: boolean;
  openedReplay: boolean;
}

export interface CourseGuideSetup {
  tab?: WorkspaceTab;
  freqHz?: number;
  mode?: DemodMode;
  bwHz?: number;
  decoderId?: DecoderId;
  openDsp?: boolean;
}

export interface CourseStepLogic {
  id: string;
  level: number;
  check: (ctx: CourseProgressContext) => boolean;
  guideSetup?: CourseGuideSetup;
}

export const COURSE_STEPS: CourseStepLogic[] = [
  // Level 1: First Contact
  {
    id: 'c1-fm',
    level: 1,
    guideSetup: { tab: 'radio', freqHz: 98_000_000, mode: 'WFM', bwHz: 200_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return f >= 87_500_000 && f <= 108_000_000;
    },
  },
  {
    id: 'c1-scan',
    level: 1,
    guideSetup: { tab: 'radio', freqHz: 126_500_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return state.audioEnabled || (f >= 118_000_000 && f <= 137_000_000);
    },
  },

  // Level 2: Modulation & Filter
  {
    id: 'c2-pmr',
    level: 2,
    guideSetup: { tab: 'radio', freqHz: 446_006_250, mode: 'NFM', bwHz: 12_500 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return (
        f >= 446_000_000 &&
        f <= 446_200_000 &&
        vfo.mode === 'NFM' &&
        vfo.bandwidthHz <= 15_000 &&
        vfo.squelchEnabled
      );
    },
  },
  {
    id: 'c2-air-am',
    level: 2,
    guideSetup: { tab: 'radio', freqHz: 126_500_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return f >= 118_000_000 && f <= 137_000_000 && vfo.mode === 'AM';
    },
  },

  // Level 3: RF Gain & SSB
  {
    id: 'c3-vhf-clean',
    level: 3,
    guideSetup: { tab: 'radio', freqHz: 145_800_000, mode: 'NFM', bwHz: 12_500 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return (
        f >= 108_000_000 &&
        f <= 150_000_000 &&
        state.fmNotchEnabled &&
        state.rfGainDb <= 36 &&
        !state.clipping
      );
    },
  },
  {
    id: 'c3-40m-lsb',
    level: 3,
    guideSetup: { tab: 'radio', freqHz: 7_100_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return f >= 7_000_000 && f <= 7_200_000 && vfo.mode === 'LSB' && vfo.bandwidthHz <= 3_500;
    },
  },

  // Level 4: Antennas, Polarization & Location
  {
    id: 'c4-iss-ant',
    level: 4,
    guideSetup: { tab: 'antenna', freqHz: 145_800_000, mode: 'NFM', bwHz: 12_500 },
    check: ({ state, activeTab }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      const orbitalAnt =
        state.antennaId === 'v-dipole-120' ||
        state.antennaId === 'qfh-rhcp' ||
        state.antennaId === 'yagi-directional';
      return (
        activeTab === 'antenna' &&
        Math.abs(f - 145_800_000) <= 25_000 &&
        vfo.mode === 'NFM' &&
        orbitalAnt
      );
    },
  },
  {
    id: 'c4-outdoor-coax',
    level: 4,
    guideSetup: { tab: 'antenna' },
    check: ({ state }) => {
      const outdoor = state.locationId === 'balcony' || state.locationId === 'rooftop';
      const betterCoax = state.coaxId === 'rg213' || state.coaxId === 'lmr400';
      return outdoor && betterCoax;
    },
  },

  // Level 5: Digital Decoders
  {
    id: 'c5-adsb',
    level: 5,
    guideSetup: { tab: 'decoders', decoderId: 'adsb', freqHz: 1_090_000_000, mode: 'RAW', bwHz: 2_000_000 },
    check: ({ state, activeTab, activeDecoderId }) => {
      const goodAdsbAnt = state.antennaId === 'adsb-collinear' || state.antennaId === 'quarter-wave';
      return (
        activeTab === 'decoders' &&
        activeDecoderId === 'adsb' &&
        goodAdsbAnt &&
        state.rxPolarization === 'vertical' &&
        state.locationId === 'rooftop' &&
        state.coaxId === 'lmr400'
      );
    },
  },
  {
    id: 'c5-second-proto',
    level: 5,
    guideSetup: { tab: 'decoders', decoderId: 'meteor', freqHz: 137_900_000, mode: 'RAW', bwHz: 120_000 },
    check: ({ activeTab, visitedDecoders }) => activeTab === 'decoders' && visitedDecoders.length >= 2,
  },

  // Level 6: Pro Mastery
  {
    id: 'c6-multivfo',
    level: 6,
    guideSetup: { tab: 'radio' },
    check: ({ state }) => state.vfos.length >= 2,
  },
  {
    id: 'c6-protool',
    level: 6,
    guideSetup: { tab: 'radio', openDsp: true },
    check: ({ state, openedDsp, openedReplay }) =>
      openedDsp ||
      openedReplay ||
      state.recording ||
      state.lastRecordingSummary !== null ||
      state.bridgeStatus === 'connected',
  },
];

export function computeUnlockedLevel(completedIds: string[]): number {
  const completedSet = new Set(completedIds);
  for (let lvl = 1; lvl <= 5; lvl++) {
    const stepsForLvl = COURSE_STEPS.filter((s) => s.level === lvl);
    if (!stepsForLvl.every((s) => completedSet.has(s.id))) {
      return lvl;
    }
  }
  return 6;
}

export function evaluateCourseProgress(
  existingCompletedIds: string[],
  ctx: CourseProgressContext
): {
  completedIds: string[];
  unlockedLevel: number;
  graduated: boolean;
  newlyCompleted: string[];
} {
  const nextSet = new Set(existingCompletedIds);
  const newlyCompleted: string[] = [];

  // Re-evaluate sequentially by level so unlocking Level L+1 immediately checks Level L+1 too if already satisfied
  let changed = true;
  while (changed) {
    changed = false;
    const currentUnlocked = computeUnlockedLevel(Array.from(nextSet));
    for (const step of COURSE_STEPS) {
      if (step.level <= currentUnlocked && !nextSet.has(step.id) && step.check(ctx)) {
        nextSet.add(step.id);
        newlyCompleted.push(step.id);
        changed = true;
      }
    }
  }

  const completedIds = Array.from(nextSet);
  const unlockedLevel = computeUnlockedLevel(completedIds);
  const graduated = COURSE_STEPS.every((s) => nextSet.has(s.id));

  return { completedIds, unlockedLevel, graduated, newlyCompleted };
}

export function getEffectiveUnlockLevel(mode: ExperienceMode, unlockedLevel: number): number {
  return mode === 'pro' ? 6 : Math.max(1, Math.min(6, unlockedLevel));
}

export const canUseDemodControls = (effectiveLevel: number) => effectiveLevel >= 2;
export const canUseRfFrontEnd = (effectiveLevel: number) => effectiveLevel >= 3;
export const canUseRfCoach = (effectiveLevel: number) => effectiveLevel >= 3;
export const canUseAntennaWorkspace = (effectiveLevel: number) => effectiveLevel >= 4;
export const canUseDecodersWorkspace = (effectiveLevel: number) => effectiveLevel >= 5;
export const canUseProTools = (effectiveLevel: number) => effectiveLevel >= 6;
export const canUseReplay = (effectiveLevel: number) => effectiveLevel >= 6;
