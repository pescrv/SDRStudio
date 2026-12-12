import type { DecoderId } from '@/decoders/types';
import type { EngineMode, StationTab, StudioState, WorkspaceTab } from '@/engine/types';
import type { DemodMode } from '@/rf/types';

export type ExperienceMode = 'course' | 'pro';

export interface StationCapabilities {
  hasHf: boolean;
  hasOutdoorAccess: boolean;
  nearCoast: boolean;
}

export const DEFAULT_STATION_CAPABILITIES: StationCapabilities = {
  hasHf: false,
  hasOutdoorAccess: false,
  nearCoast: false,
};

export type ObjectiveAvailability = 'available' | 'sandbox-sim' | 'hardware-limited';

export type ObjectiveCategory =
  | 'core'
  | 'vhf-air'
  | 'antenna'
  | 'digital'
  | 'hf-maritime'
  | 'pro';

export interface RankDef {
  rank: number;
  minXp: number;
}

export const COURSE_RANKS: RankDef[] = [
  { rank: 1, minXp: 0 },
  { rank: 2, minXp: 100 },
  { rank: 3, minXp: 220 },
  { rank: 4, minXp: 360 },
  { rank: 5, minXp: 520 },
  { rank: 6, minXp: 700 },
];

export const PRO_UNLOCK_XP = 700;

export interface CourseProgressContext {
  state: StudioState;
  activeTab: WorkspaceTab;
  activeDecoderId: DecoderId;
  visitedDecoders: DecoderId[];
  openedStation: boolean;
  openedCoach: boolean;
  openedDsp: boolean;
  openedReplay: boolean;
}

export interface CourseGuideSetup {
  tab?: WorkspaceTab;
  freqHz?: number;
  mode?: DemodMode;
  bwHz?: number;
  decoderId?: DecoderId;
  openStation?: StationTab;
  openCoach?: boolean;
  openDsp?: boolean;
}

export interface CourseObjectiveLogic {
  id: string;
  xp: number;
  minRank: number;
  category: ObjectiveCategory;
  needsHf?: boolean;
  needsOutdoor?: boolean;
  needsCoast?: boolean;
  check: (ctx: CourseProgressContext) => boolean;
  guideSetup?: CourseGuideSetup;
}

export function getObjectiveAvailability(
  obj: CourseObjectiveLogic,
  caps: StationCapabilities,
  engineMode: EngineMode
): ObjectiveAvailability {
  const missingHf = Boolean(obj.needsHf && !caps.hasHf);
  const missingOutdoor = Boolean(obj.needsOutdoor && !caps.hasOutdoorAccess);
  const missingCoast = Boolean(obj.needsCoast && !caps.nearCoast);

  if (!missingHf && !missingOutdoor && !missingCoast) {
    return 'available';
  }
  return engineMode === 'sandbox' ? 'sandbox-sim' : 'hardware-limited';
}

export const COURSE_OBJECTIVES: CourseObjectiveLogic[] = [
  // Rank 1 (0 XP -> 120 XP indoor, unlocks Rank 2 at 100 XP)
  {
    id: 'obj-fm-lock',
    minRank: 1,
    xp: 60,
    category: 'core',
    guideSetup: { tab: 'radio', freqHz: 98_000_000, mode: 'WFM', bwHz: 200_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return f >= 76_000_000 && f <= 108_000_000;
    },
  },
  {
    id: 'obj-audio-listen',
    minRank: 1,
    xp: 60,
    category: 'core',
    guideSetup: { tab: 'radio', freqHz: 126_500_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return state.audioEnabled || (f >= 118_000_000 && f <= 137_000_000);
    },
  },

  // Rank 2 (100 XP -> +140 XP indoor = 260 XP, unlocks Rank 3 at 220 XP)
  {
    id: 'obj-pmr-squelch',
    minRank: 2,
    xp: 70,
    category: 'core',
    guideSetup: { tab: 'radio', freqHz: 446_006_250, mode: 'NFM', bwHz: 12_500 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      const isPmrEu = f >= 446_000_000 && f <= 446_200_000;
      const isFrsUs = f >= 462_500_000 && f <= 467_800_000;
      const isJpLow = f >= 422_000_000 && f <= 429_900_000;
      return (
        (isPmrEu || isFrsUs || isJpLow) &&
        vfo.mode === 'NFM' &&
        vfo.bandwidthHz <= 15_000 &&
        vfo.squelchEnabled
      );
    },
  },
  {
    id: 'obj-airband-am',
    minRank: 2,
    xp: 70,
    category: 'vhf-air',
    guideSetup: { tab: 'radio', freqHz: 126_500_000, mode: 'AM', bwHz: 10_000 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return f >= 118_000_000 && f <= 137_000_000 && vfo.mode === 'AM';
    },
  },

  // Rank 3 (220 XP -> +140 XP indoor = 400 XP, unlocks Rank 4 at 360 XP)
  {
    id: 'obj-clean-vhf',
    minRank: 3,
    xp: 70,
    category: 'vhf-air',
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
    id: 'obj-rf-coach-green',
    minRank: 3,
    xp: 70,
    category: 'core',
    guideSetup: { tab: 'radio', openCoach: true },
    check: ({ state, openedCoach }) => openedCoach && !state.clipping && state.rfGainDb <= 38,
  },
  {
    id: 'obj-hf-40m-lsb',
    minRank: 3,
    xp: 90,
    category: 'hf-maritime',
    needsHf: true,
    guideSetup: { tab: 'radio', freqHz: 7_100_000, mode: 'LSB', bwHz: 2_700 },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      return f >= 7_000_000 && f <= 7_300_000 && vfo.mode === 'LSB' && vfo.bandwidthHz <= 3_500;
    },
  },

  // Rank 4 (360 XP -> +160 XP indoor = 560 XP, unlocks Rank 5 at 520 XP)
  {
    id: 'obj-station-open',
    minRank: 4,
    xp: 80,
    category: 'antenna',
    guideSetup: { openStation: 'polarization' },
    check: ({ openedStation }) => openedStation,
  },
  {
    id: 'obj-pol-match',
    minRank: 4,
    xp: 80,
    category: 'antenna',
    guideSetup: { tab: 'radio', freqHz: 145_800_000, openStation: 'polarization' },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      const vhfUhfWhip =
        state.antennaId === 'quarter-wave' ||
        state.antennaId === 'half-wave-dipole' ||
        state.antennaId === 'discone' ||
        state.antennaId === 'adsb-collinear' ||
        state.antennaId === 'yagi-directional';
      return f >= 118_000_000 && state.rxPolarization === 'vertical' && vhfUhfWhip;
    },
  },
  {
    id: 'obj-outdoor-iss',
    minRank: 4,
    xp: 100,
    category: 'antenna',
    needsOutdoor: true,
    guideSetup: {
      tab: 'radio',
      freqHz: 145_800_000,
      mode: 'NFM',
      bwHz: 12_500,
      openStation: 'polarization',
    },
    check: ({ state }) => {
      const vfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
      const f = state.centerFreqHz + (vfo?.offsetHz ?? 0);
      const orbitalAnt =
        state.antennaId === 'v-dipole-120' ||
        state.antennaId === 'qfh-rhcp' ||
        state.antennaId === 'yagi-directional';
      const outdoor = state.locationId === 'balcony' || state.locationId === 'rooftop';
      return (
        Math.abs(f - 145_800_000) <= 25_000 &&
        vfo.mode === 'NFM' &&
        orbitalAnt &&
        outdoor
      );
    },
  },

  // Rank 5 (520 XP -> +160 XP indoor = 720 XP >= 700 XP = Rank 6 Pro unlocked indoor!)
  {
    id: 'obj-adsb-radar',
    minRank: 5,
    xp: 80,
    category: 'digital',
    guideSetup: {
      tab: 'decoders',
      decoderId: 'adsb',
      freqHz: 1_090_000_000,
      mode: 'RAW',
      bwHz: 2_000_000,
    },
    check: ({ activeTab, activeDecoderId }) => activeTab === 'decoders' && activeDecoderId === 'adsb',
  },
  {
    id: 'obj-second-decoder',
    minRank: 5,
    xp: 80,
    category: 'digital',
    guideSetup: {
      tab: 'decoders',
      decoderId: 'aprs',
      freqHz: 144_800_000,
      mode: 'NFM',
      bwHz: 12_500,
    },
    check: ({ activeTab, visitedDecoders }) => activeTab === 'decoders' && visitedDecoders.length >= 2,
  },
  {
    id: 'obj-adsb-rooftop',
    minRank: 5,
    xp: 100,
    category: 'digital',
    needsOutdoor: true,
    guideSetup: {
      tab: 'decoders',
      decoderId: 'adsb',
      freqHz: 1_090_000_000,
      openStation: 'catalog',
    },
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
    id: 'obj-ais-maritime',
    minRank: 5,
    xp: 90,
    category: 'hf-maritime',
    needsCoast: true,
    guideSetup: {
      tab: 'decoders',
      decoderId: 'ais',
      freqHz: 162_025_000,
      mode: 'NFM',
      bwHz: 25_000,
    },
    check: ({ activeTab, activeDecoderId }) => activeTab === 'decoders' && activeDecoderId === 'ais',
  },
  {
    id: 'obj-ft8-weak',
    minRank: 5,
    xp: 90,
    category: 'hf-maritime',
    needsHf: true,
    guideSetup: {
      tab: 'decoders',
      decoderId: 'ft8',
      freqHz: 14_074_000,
      mode: 'USB',
      bwHz: 3_000,
    },
    check: ({ activeTab, activeDecoderId }) => activeTab === 'decoders' && activeDecoderId === 'ft8',
  },

  // Rank 6 (700 XP -> Pro graduation + Mastery)
  {
    id: 'obj-multi-vfo',
    minRank: 6,
    xp: 100,
    category: 'pro',
    guideSetup: { tab: 'radio' },
    check: ({ state }) => state.vfos.length >= 2,
  },
  {
    id: 'obj-pro-analysis',
    minRank: 6,
    xp: 100,
    category: 'pro',
    guideSetup: { openStation: 'dsp' },
    check: ({ state, openedDsp, openedReplay }) =>
      openedDsp ||
      openedReplay ||
      state.recording ||
      state.lastRecordingSummary !== null ||
      state.bridgeStatus === 'connected',
  },
];

export const TOTAL_POSSIBLE_XP = COURSE_OBJECTIVES.reduce((sum, obj) => sum + obj.xp, 0);

export function computeTotalXp(completedIds: string[]): number {
  const completedSet = new Set(completedIds);
  return COURSE_OBJECTIVES.reduce(
    (sum, obj) => (completedSet.has(obj.id) ? sum + obj.xp : sum),
    0
  );
}

export function computeUnlockedRank(totalXp: number): number {
  let rank = 1;
  for (const r of COURSE_RANKS) {
    if (totalXp >= r.minXp) {
      rank = r.rank;
    }
  }
  return rank;
}

export function getRankXpWindow(totalXp: number): {
  rank: number;
  currentRankMinXp: number;
  nextRankMinXp: number | null;
  xpIntoRank: number;
  xpSpan: number;
} {
  const rank = computeUnlockedRank(totalXp);
  const currentDef = COURSE_RANKS.find((r) => r.rank === rank) ?? COURSE_RANKS[0];
  const nextDef = COURSE_RANKS.find((r) => r.rank === rank + 1) ?? null;
  if (!nextDef) {
    return {
      rank,
      currentRankMinXp: currentDef.minXp,
      nextRankMinXp: null,
      xpIntoRank: totalXp - currentDef.minXp,
      xpSpan: 1,
    };
  }
  return {
    rank,
    currentRankMinXp: currentDef.minXp,
    nextRankMinXp: nextDef.minXp,
    xpIntoRank: totalXp - currentDef.minXp,
    xpSpan: Math.max(1, nextDef.minXp - currentDef.minXp),
  };
}

export function evaluateCourseProgress(
  existingCompletedIds: string[],
  ctx: CourseProgressContext
): {
  completedIds: string[];
  totalXp: number;
  unlockedLevel: number;
  graduated: boolean;
  newlyCompleted: string[];
} {
  const validIds = new Set(COURSE_OBJECTIVES.map((o) => o.id));
  const nextSet = new Set(existingCompletedIds.filter((id) => validIds.has(id)));
  const newlyCompleted: string[] = [];

  let changed = true;
  while (changed) {
    changed = false;
    const currentXp = computeTotalXp(Array.from(nextSet));
    const currentRank = computeUnlockedRank(currentXp);
    for (const obj of COURSE_OBJECTIVES) {
      if (obj.minRank <= currentRank && !nextSet.has(obj.id) && obj.check(ctx)) {
        nextSet.add(obj.id);
        newlyCompleted.push(obj.id);
        changed = true;
      }
    }
  }

  const completedIds = Array.from(nextSet);
  const totalXp = computeTotalXp(completedIds);
  const unlockedLevel = computeUnlockedRank(totalXp);
  const graduated = totalXp >= PRO_UNLOCK_XP;

  return { completedIds, totalXp, unlockedLevel, graduated, newlyCompleted };
}

export function getEffectiveUnlockLevel(mode: ExperienceMode, unlockedLevel: number): number {
  return mode === 'pro' ? 6 : Math.max(1, Math.min(6, unlockedLevel));
}

export const canUseDemodControls = (effectiveLevel: number) => effectiveLevel >= 2;
export const canUseRfFrontEnd = (effectiveLevel: number) => effectiveLevel >= 3;
export const canUseRfCoach = (effectiveLevel: number) => effectiveLevel >= 3;
export const canUseDecodersWorkspace = (effectiveLevel: number) => effectiveLevel >= 5;
export const canUseProTools = (effectiveLevel: number) => effectiveLevel >= 6;
export const canUseReplay = (effectiveLevel: number) => effectiveLevel >= 6;
