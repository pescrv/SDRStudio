import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  canUseDecodersWorkspace,
  canUseDemodControls,
  canUseProTools,
  canUseReplay,
  computeTotalXp,
  computeUnlockedRank,
  COURSE_OBJECTIVES,
  DEFAULT_STATION_CAPABILITIES,
  evaluateCourseProgress,
  getEffectiveUnlockLevel,
  PRO_UNLOCK_XP,
  type CourseGuideSetup,
  type ExperienceMode,
  type StationCapabilities,
} from '@/course/curriculum';
import { DECODER_CATALOG } from '@/decoders/DecoderEngine';
import type { DecoderId, DecoderPreset } from '@/decoders/types';
import { SdrppBridgeClient } from '@/engine/SdrppBridgeClient';
import { WebAudioMonitor, generateSyntheticFft } from '@/engine/SyntheticRfEngine';
import type {
  ColormapId,
  EngineMode,
  FftFrame,
  FrequencyBookmark,
  StationTab,
  StudioState,
  VfoState,
  WorkspaceTab,
} from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';
import {
  findBandsAtFrequency,
  loadBuiltInBandplans,
  loadCustomBandplans,
  mergeActiveBands,
  saveCustomBandplans,
} from '@/rf/bandplanLoader';
import { evaluateRfCoach } from '@/rf/rfCoach';
import type {
  AntennaDef,
  AntennaId,
  BandplanPack,
  CoachFixPatch,
  DemodMode,
  ResolvedBand,
} from '@/rf/types';
import { BandplanManagerModal } from '@/components/BandplanManagerModal';
import { CommandPalette } from '@/components/CommandPalette';
import { ControlDock } from '@/components/ControlDock';
import { CourseRail } from '@/components/CourseRail';
import { FirstLaunchModal } from '@/components/FirstLaunchModal';
import { SpectrumWaterfall } from '@/components/SpectrumWaterfall';
import { StationDrawer } from '@/components/StationDrawer';
import { StatusBar } from '@/components/StatusBar';
import { TopBar, type ThemeMode } from '@/components/TopBar';
import { DecodersHub } from '@/components/decoders/DecodersHub';
import { DspXrayPanel } from '@/components/learning/DspXrayPanel';
import { SignalInspectorCard } from '@/components/learning/SignalInspectorCard';

const VFO_PALETTE = ['#EA580C', '#38BDF8', '#4ADE80', '#FBBF24', '#F472B6'];

const THEME_KEY = 'sdrstudio.theme';
const MODE_KEY = 'sdrstudio.experienceMode';
const ONBOARDED_KEY = 'sdrstudio.onboarded.v1';
const CAPABILITIES_KEY = 'sdrstudio.capabilities.v1';
const REGION_KEY = 'sdrstudio.region.v1';
const BOOKMARKS_KEY = 'sdrstudio.bookmarks.v1';
const COURSE_KEY = 'sdrstudio.course.v2';

interface SavedCourseState {
  completedStepIds: string[];
  totalXp: number;
  unlockedLevel: number;
  graduated: boolean;
}

function loadSavedTheme(): ThemeMode {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  }
  return 'light';
}

function loadSavedExperienceMode(): ExperienceMode {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(MODE_KEY);
    if (saved === 'course' || saved === 'pro') return saved;
  }
  return 'pro';
}

function loadShouldShowOnboarding(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.search.includes('skipOnboarding=1')) return false;
  return window.localStorage.getItem(ONBOARDED_KEY) !== 'true';
}

function loadSavedCapabilities(): StationCapabilities {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(CAPABILITIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StationCapabilities>;
        return {
          hasHf: Boolean(parsed.hasHf),
          hasOutdoorAccess: Boolean(parsed.hasOutdoorAccess),
          nearCoast: Boolean(parsed.nearCoast),
        };
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return DEFAULT_STATION_CAPABILITIES;
}

function inferDefaultRegionId(): string {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(REGION_KEY);
    if (saved) return saved;
    const lang = (window.navigator?.language ?? '').toLowerCase();
    if (lang === 'es-es') return 'eu-es';
    if (lang === 'en-gb') return 'uk-ofcom';
    if (lang === 'en-us') return 'us-fcc';
    if (lang.startsWith('ja')) return 'jp-mic';
    if (lang.startsWith('es-') || lang === 'pt-br') return 'latam';
    if (
      lang.startsWith('fr') ||
      lang.startsWith('de') ||
      lang.startsWith('it') ||
      lang.startsWith('nl') ||
      lang.startsWith('pl') ||
      lang.startsWith('pt')
    ) {
      return 'eu-cept';
    }
  }
  return 'eu-es';
}

function loadSavedBookmarks(): FrequencyBookmark[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as FrequencyBookmark[];
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return [];
}

function loadSavedCourseState(): SavedCourseState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(COURSE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedCourseState>;
        const validIds = new Set(COURSE_OBJECTIVES.map((o) => o.id));
        const ids = Array.isArray(parsed.completedStepIds)
          ? parsed.completedStepIds.filter((x): x is string => typeof x === 'string' && validIds.has(x))
          : [];
        const totalXp = computeTotalXp(ids);
        return {
          completedStepIds: ids,
          totalXp,
          unlockedLevel: computeUnlockedRank(totalXp),
          graduated: totalXp >= PRO_UNLOCK_XP,
        };
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return { completedStepIds: [], totalXp: 0, unlockedLevel: 1, graduated: false };
}

const INITIAL_STATE: StudioState = {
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

  snrDb: 18.0,
  signalPeakDb: -60,
  noiseFloorDb: -95,
  clipping: false,
};

export const App: React.FC = () => {
  const { locale } = useI18n();
  const [state, setState] = useState<StudioState>(INITIAL_STATE);
  const [theme, setTheme] = useState<ThemeMode>(loadSavedTheme);
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(loadSavedExperienceMode);
  const [setupModalOpen, setSetupModalOpen] = useState<boolean>(loadShouldShowOnboarding);
  const [capabilities, setCapabilities] = useState<StationCapabilities>(loadSavedCapabilities);
  const [activeRegionId, setActiveRegionId] = useState<string>(inferDefaultRegionId);
  const [bookmarks, setBookmarks] = useState<FrequencyBookmark[]>(loadSavedBookmarks);
  const [courseState, setCourseState] = useState<SavedCourseState>(loadSavedCourseState);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('radio');
  const [activeDecoderId, setActiveDecoderId] = useState<DecoderId>('adsb');
  const [visitedDecoders, setVisitedDecoders] = useState<DecoderId[]>(['adsb']);
  const [showDecoderSpectrum, setShowDecoderSpectrum] = useState(false);
  const [showDspXray, setShowDspXray] = useState(false);
  const [stationDrawerOpen, setStationDrawerOpen] = useState(false);
  const [stationDrawerTab, setStationDrawerTab] = useState<StationTab>('polarization');
  const [openedStation, setOpenedStation] = useState(false);
  const [openedCoach, setOpenedCoach] = useState(false);
  const [openedDsp, setOpenedDsp] = useState(false);
  const [openedReplay, setOpenedReplay] = useState(false);

  const [latestFrame, setLatestFrame] = useState<FftFrame | null>(null);
  const [bandplanModalOpen, setBandplanModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const effectiveLevel = getEffectiveUnlockLevel(experienceMode, courseState.unlockedLevel);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(MODE_KEY, experienceMode);
    if (experienceMode === 'course') {
      if (activeTab === 'decoders' && !canUseDecodersWorkspace(courseState.unlockedLevel)) {
        setActiveTab('radio');
      }
    }
  }, [activeTab, courseState.unlockedLevel, experienceMode]);

  useEffect(() => {
    window.localStorage.setItem(CAPABILITIES_KEY, JSON.stringify(capabilities));
  }, [capabilities]);

  useEffect(() => {
    window.localStorage.setItem(REGION_KEY, activeRegionId);
  }, [activeRegionId]);

  useEffect(() => {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    window.localStorage.setItem(COURSE_KEY, JSON.stringify(courseState));
  }, [courseState]);

  const builtInPacks = useMemo(() => loadBuiltInBandplans(), []);
  const [customPacks, setCustomPacks] = useState<BandplanPack[]>(() => loadCustomBandplans());
  const allPacks = useMemo(() => [...builtInPacks, ...customPacks], [builtInPacks, customPacks]);
  const regionPacks = useMemo(() => allPacks.filter((p) => p.kind === 'region'), [allPacks]);
  const customPackIds = useMemo(() => new Set(customPacks.map((p) => p.id)), [customPacks]);

  const [enabledPackIds, setEnabledPackIds] = useState<Set<string>>(() => {
    const initialRegion = regionPacks.some((r) => r.id === activeRegionId)
      ? activeRegionId
      : 'global';
    const next = new Set<string>(['global', initialRegion]);
    for (const p of allPacks) {
      if (p.kind === 'theme' && p.defaultEnabled) next.add(p.id);
    }
    return next;
  });

  const activeRegionCode = useMemo(
    () => regionPacks.find((p) => p.id === activeRegionId)?.code ?? activeRegionId.toUpperCase(),
    [activeRegionId, regionPacks]
  );

  const handleSelectRegion = useCallback(
    (regionId: string) => {
      setActiveRegionId(regionId);
      setEnabledPackIds((prev) => {
        const next = new Set<string>(prev);
        for (const r of regionPacks) {
          if (r.id !== 'global') next.delete(r.id);
        }
        next.add('global');
        next.add(regionId);
        return next;
      });
    },
    [regionPacks]
  );

  const activeBands = useMemo(() => mergeActiveBands(allPacks, enabledPackIds), [allPacks, enabledPackIds]);
  const activePackCodes = useMemo(
    () => allPacks.filter((p) => enabledPackIds.has(p.id)).map((p) => p.code),
    [allPacks, enabledPackIds]
  );

  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const tunedFreqHz = state.centerFreqHz + (activeVfo?.offsetHz ?? 0);

  const matchingBands = useMemo(() => findBandsAtFrequency(activeBands, tunedFreqHz), [activeBands, tunedFreqHz]);
  const activeBand: ResolvedBand | null = matchingBands[0] ?? null;

  const nearestBand = useMemo<ResolvedBand | null>(() => {
    if (activeBand || activeBands.length === 0) return null;
    let best = activeBands[0];
    let bestDist = Infinity;
    for (const b of activeBands) {
      const center = b.centerHz ?? (b.startHz + b.endHz) / 2;
      const d = Math.abs(center - tunedFreqHz);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }, [activeBand, activeBands, tunedFreqHz]);

  const diagnostics = useMemo(
    () =>
      evaluateRfCoach(
        {
          frequencyHz: tunedFreqHz,
          activeBand,
          mode: activeVfo.mode,
          bandwidthHz: activeVfo.bandwidthHz,
          rfGainDb: state.rfGainDb,
          fmNotchEnabled: state.fmNotchEnabled,
          squelchEnabled: activeVfo.squelchEnabled,
          squelchDb: activeVfo.squelchDb,
          antennaId: state.antennaId,
          rxPolarization: state.rxPolarization,
          locationId: state.locationId,
          antennaHeightM: state.antennaHeightM,
          coaxId: state.coaxId,
          coaxLengthM: state.coaxLengthM,
          snrDb: state.snrDb,
          clipping: state.clipping,
        },
        locale
      ),
    [activeBand, activeVfo, locale, state, tunedFreqHz]
  );

  // Automatic practical XP objective verification (continues past Pro 700 XP into Rank 6 & bonuses)
  useEffect(() => {
    const res = evaluateCourseProgress(courseState.completedStepIds, {
      state,
      activeTab,
      activeDecoderId,
      visitedDecoders,
      openedStation,
      openedCoach,
      openedDsp,
      openedReplay,
    });
    if (
      res.newlyCompleted.length > 0 ||
      res.totalXp !== courseState.totalXp ||
      res.unlockedLevel !== courseState.unlockedLevel ||
      res.graduated !== courseState.graduated
    ) {
      setCourseState({
        completedStepIds: res.completedIds,
        totalXp: res.totalXp,
        unlockedLevel: res.unlockedLevel,
        graduated: res.graduated,
      });
    }
  }, [
    activeDecoderId,
    activeTab,
    courseState.completedStepIds,
    courseState.graduated,
    courseState.totalXp,
    courseState.unlockedLevel,
    openedCoach,
    openedDsp,
    openedReplay,
    openedStation,
    state,
    visitedDecoders,
  ]);

  const bridgeRef = useRef<SdrppBridgeClient | null>(null);
  const audioRef = useRef<WebAudioMonitor>(new WebAudioMonitor());
  const stateRef = useRef<StudioState>(state);
  stateRef.current = state;

  useEffect(() => {
    const client = new SdrppBridgeClient({
      onStatus: (bridgeStatus, bridgeError) => {
        setState((prev) => ({ ...prev, bridgeStatus, bridgeError }));
      },
      onFft: (frame) => {
        setLatestFrame(frame);
        setState((prev) => {
          const vfo = prev.vfos.find((v) => v.id === prev.selectedVfoId) ?? prev.vfos[0];
          const srStart = frame.centerFreqHz - frame.sampleRateHz / 2;
          const vfoFreq = frame.centerFreqHz + (vfo?.offsetHz ?? 0);
          const idx = Math.max(
            0,
            Math.min(frame.bins.length - 1, Math.round(((vfoFreq - srStart) / frame.sampleRateHz) * frame.bins.length))
          );
          const peak = frame.bins[idx] ?? -90;
          const sorted = Float32Array.from(frame.bins).sort();
          const noise = sorted[Math.floor(sorted.length * 0.25)] ?? -100;
          return {
            ...prev,
            centerFreqHz: frame.centerFreqHz,
            sampleRateHz: frame.sampleRateHz,
            fftMinDb: frame.minDb,
            fftMaxDb: frame.maxDb,
            signalPeakDb: Number(peak.toFixed(1)),
            noiseFloorDb: Number(noise.toFixed(1)),
            snrDb: Math.max(0, Number((peak - noise).toFixed(1))),
          };
        });
      },
      onState: (remote) => {
        setState((prev) => ({
          ...prev,
          running: remote.running,
          centerFreqHz: remote.centerFreq,
          sampleRateHz: remote.sampleRate,
          viewBandwidthHz: remote.viewBandwidth || remote.sampleRate,
          viewOffsetHz: remote.viewOffset || 0,
          fftMinDb: remote.fftMin,
          fftMaxDb: remote.fftMax,
          bridgeSources: remote.sources ?? [],
          selectedSource: remote.sources?.[0] ?? prev.selectedSource,
          nativeDecoders: remote.decoders ?? prev.nativeDecoders,
          vfos:
            remote.vfos && remote.vfos.length > 0
              ? remote.vfos.map((rv, idx) => ({
                  id: rv.name,
                  name: rv.name,
                  offsetHz: rv.offset,
                  bandwidthHz: rv.bandwidth,
                  mode: (idx === 0 && remote.radio?.mode ? remote.radio.mode : prev.vfos[0]?.mode) ?? 'NFM',
                  color: VFO_PALETTE[idx % VFO_PALETTE.length],
                  squelchEnabled: true,
                  squelchDb: remote.radio?.squelchLevel ?? -75,
                  deemphasisUs: 50,
                  notchEnabled: false,
                  notchOffsetHz: 0,
                }))
              : prev.vfos,
          selectedVfoId: remote.selectedVfo || prev.selectedVfoId,
        }));
      },
    });
    bridgeRef.current = client;
    return () => {
      client.disconnect();
      audioRef.current.stop();
    };
  }, []);

  useEffect(() => {
    if (state.engineMode !== 'sandbox' || !state.running) return;
    const timer = window.setInterval(() => {
      const current = stateRef.current;
      const tSec = performance.now() / 1000;
      const res = generateSyntheticFft(current, tSec);
      setLatestFrame(res.frame);
      setState((prev) => ({
        ...prev,
        snrDb: res.snrDb,
        signalPeakDb: res.peakDb,
        noiseFloorDb: res.noiseFloorDb,
        clipping: res.clipping,
      }));
    }, 33);
    return () => window.clearInterval(timer);
  }, [state.engineMode, state.running]);

  useEffect(() => {
    const squelched = activeVfo.squelchEnabled && state.signalPeakDb < activeVfo.squelchDb;
    audioRef.current.update(
      state.audioEnabled && state.running,
      state.audioVolume,
      state.snrDb,
      squelched,
      activeVfo.mode
    );
  }, [
    activeVfo.mode,
    activeVfo.squelchDb,
    activeVfo.squelchEnabled,
    state.audioEnabled,
    state.audioVolume,
    state.running,
    state.signalPeakDb,
    state.snrDb,
  ]);

  useEffect(() => {
    if (!state.recording) return;
    const id = window.setInterval(() => {
      setState((prev) => ({ ...prev, recordingSeconds: prev.recordingSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.recording]);

  const seedFrames = useMemo<FftFrame[]>(() => {
    if (state.engineMode !== 'sandbox') return [];
    const baseState = stateRef.current;
    const frames: FftFrame[] = [];
    const nowSec = performance.now() / 1000;
    for (let i = 0; i < 120; i++) {
      const tSec = nowSec - (120 - i) * 0.08;
      frames.push(generateSyntheticFft({ ...baseState, centerFreqHz: state.centerFreqHz }, tSec).frame);
    }
    return frames;
  }, [state.centerFreqHz, state.engineMode]);

  const sendBridgeIfConnected = useCallback((method: string, params: Record<string, unknown>) => {
    if (stateRef.current.engineMode === 'bridge' && bridgeRef.current?.isConnected()) {
      void bridgeRef.current.call(method, params).catch(() => {});
    }
  }, []);

  const handleTuneVfo = useCallback(
    (vfoId: string, targetFreqHz: number) => {
      const freq = Math.max(10_000, Math.min(2_200_000_000, Math.round(targetFreqHz)));
      setState((prev) => {
        const halfSr = prev.sampleRateHz / 2;
        const deltaFromCenter = freq - prev.centerFreqHz;
        const fitsInCurrentSpan = Math.abs(deltaFromCenter) <= halfSr * 0.85;

        if (fitsInCurrentSpan) {
          return {
            ...prev,
            vfos: prev.vfos.map((v) => (v.id === vfoId ? { ...v, offsetHz: deltaFromCenter } : v)),
          };
        }

        return {
          ...prev,
          centerFreqHz: freq,
          viewOffsetHz: 0,
          vfos: prev.vfos.map((v) => (v.id === vfoId ? { ...v, offsetHz: 0 } : v)),
        };
      });
      sendBridgeIfConnected('tuner.setFrequency', { freq, vfo: vfoId });
    },
    [sendBridgeIfConnected]
  );

  const handleTuneActive = useCallback(
    (freqHz: number) => {
      handleTuneVfo(stateRef.current.selectedVfoId, freqHz);
    },
    [handleTuneVfo]
  );

  const handleTuneWithPreset = useCallback(
    (freqHz: number, mode?: DemodMode, bwHz?: number) => {
      handleTuneActive(freqHz);
      if (mode || bwHz) {
        setState((prev) => ({
          ...prev,
          vfos: prev.vfos.map((v) =>
            v.id === prev.selectedVfoId
              ? {
                  ...v,
                  mode: mode ?? v.mode,
                  bandwidthHz: bwHz ?? v.bandwidthHz,
                }
              : v
          ),
        }));
        if (mode) sendBridgeIfConnected('radio.setMode', { mode });
        if (bwHz) sendBridgeIfConnected('radio.setBandwidth', { bandwidth: bwHz });
      }
    },
    [handleTuneActive, sendBridgeIfConnected]
  );

  const handleSelectBand = useCallback(
    (band: ResolvedBand, alsoMountAntenna = false) => {
      const targetHz = band.centerHz ?? Math.round((band.startHz + band.endHz) / 2);
      handleTuneActive(targetHz);
      setState((prev) => {
        const nextAnt = (alsoMountAntenna ? band.rfProfile.recommendedAntennas[0] : prev.antennaId) as AntennaId;
        const nextPol = alsoMountAntenna ? band.rfProfile.polarization : prev.rxPolarization;
        return {
          ...prev,
          stepHz: band.recommended.stepHz,
          antennaId: nextAnt,
          rxPolarization: nextPol,
          vfos: prev.vfos.map((v) =>
            v.id === prev.selectedVfoId
              ? {
                  ...v,
                  mode: band.recommended.mode,
                  bandwidthHz: band.recommended.bandwidthHz,
                  squelchDb: band.recommended.squelchDb ?? v.squelchDb,
                  deemphasisUs: band.recommended.deemphasisUs ?? v.deemphasisUs,
                }
              : v
          ),
        };
      });
      sendBridgeIfConnected('radio.setMode', { mode: band.recommended.mode });
      sendBridgeIfConnected('radio.setBandwidth', { bandwidth: band.recommended.bandwidthHz });
    },
    [handleTuneActive, sendBridgeIfConnected]
  );

  const handleSelectDecoder = useCallback(
    (preset: DecoderPreset, alsoOptimizeAntenna = false) => {
      setActiveDecoderId(preset.id);
      setVisitedDecoders((prev) => (prev.includes(preset.id) ? prev : [...prev, preset.id]));
      handleTuneActive(preset.freqHz);
      setState((prev) => ({
        ...prev,
        stepHz: preset.stepHz,
        antennaId: alsoOptimizeAntenna ? preset.recommendedAntenna : prev.antennaId,
        rxPolarization: alsoOptimizeAntenna ? preset.txPolarization : prev.rxPolarization,
        locationId: alsoOptimizeAntenna && preset.id === 'adsb' ? 'rooftop' : prev.locationId,
        coaxId: alsoOptimizeAntenna && preset.id === 'adsb' ? 'lmr400' : prev.coaxId,
        vfos: prev.vfos.map((v) =>
          v.id === prev.selectedVfoId
            ? {
                ...v,
                mode: preset.mode,
                bandwidthHz: Math.min(prev.sampleRateHz * 0.9, preset.bandwidthHz),
              }
            : v
        ),
      }));
      sendBridgeIfConnected('radio.setMode', { mode: preset.mode });
      sendBridgeIfConnected('radio.setBandwidth', { bandwidth: preset.bandwidthHz });
    },
    [handleTuneActive, sendBridgeIfConnected]
  );

  const handleApplyFix = useCallback(
    (patch: CoachFixPatch) => {
      setState((prev) => ({
        ...prev,
        rfGainDb: patch.rfGainDb ?? prev.rfGainDb,
        fmNotchEnabled: patch.fmNotchEnabled ?? prev.fmNotchEnabled,
        antennaId: patch.antennaId ?? prev.antennaId,
        rxPolarization: patch.rxPolarization ?? prev.rxPolarization,
        locationId: patch.locationId ?? prev.locationId,
        stepHz: patch.stepHz ?? prev.stepHz,
        vfos: prev.vfos.map((v) =>
          v.id === prev.selectedVfoId
            ? {
                ...v,
                mode: patch.mode ?? v.mode,
                bandwidthHz: patch.bandwidthHz ?? v.bandwidthHz,
                squelchEnabled: patch.squelchEnabled ?? v.squelchEnabled,
                squelchDb: patch.squelchDb ?? v.squelchDb,
              }
            : v
        ),
      }));
      if (patch.mode) sendBridgeIfConnected('radio.setMode', { mode: patch.mode });
      if (patch.bandwidthHz) sendBridgeIfConnected('radio.setBandwidth', { bandwidth: patch.bandwidthHz });
    },
    [sendBridgeIfConnected]
  );

  const handleOpenStation = useCallback((tab: StationTab = 'polarization') => {
    setStationDrawerTab(tab);
    setStationDrawerOpen(true);
    setOpenedStation(true);
    if (tab === 'dsp') setOpenedDsp(true);
  }, []);

  const isCurrentBookmarked = useMemo(
    () => bookmarks.some((b) => Math.abs(b.freqHz - tunedFreqHz) <= 2_000),
    [bookmarks, tunedFreqHz]
  );

  const handleToggleBookmark = useCallback(() => {
    setBookmarks((prev) => {
      const existing = prev.find((b) => Math.abs(b.freqHz - tunedFreqHz) <= 2_000);
      if (existing) {
        return prev.filter((b) => b.id !== existing.id);
      }
      const next: FrequencyBookmark = {
        id: `bm-${Date.now()}`,
        label: activeBand?.shortLabel ?? `${(tunedFreqHz / 1e6).toFixed(3)} MHz`,
        freqHz: tunedFreqHz,
        mode: activeVfo.mode,
        bandwidthHz: activeVfo.bandwidthHz,
      };
      return [next, ...prev];
    });
  }, [activeBand, activeVfo.bandwidthHz, activeVfo.mode, tunedFreqHz]);

  const handleSelectBookmark = useCallback(
    (bm: FrequencyBookmark) => {
      handleTuneWithPreset(bm.freqHz, bm.mode, bm.bandwidthHz);
      setActiveTab('radio');
    },
    [handleTuneWithPreset]
  );

  const handleDeleteBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleCompleteOnboarding = useCallback(
    (mode: ExperienceMode, regionId: string, caps: StationCapabilities) => {
      setExperienceMode(mode);
      handleSelectRegion(regionId);
      setCapabilities(caps);
      window.localStorage.setItem(ONBOARDED_KEY, 'true');
      setSetupModalOpen(false);
    },
    [handleSelectRegion]
  );

  const handleGuideMe = useCallback(
    (setup: CourseGuideSetup) => {
      if (setup.tab) {
        setActiveTab(setup.tab);
      }
      if (setup.decoderId) {
        const preset = DECODER_CATALOG.find((d) => d.id === setup.decoderId);
        if (preset) {
          handleSelectDecoder(preset, false);
        }
      } else if (setup.freqHz) {
        handleTuneWithPreset(setup.freqHz, setup.mode, setup.bwHz);
      }
      if (setup.openStation) {
        handleOpenStation(setup.openStation);
      }
      if (setup.openCoach) {
        setOpenedCoach(true);
      }
      if (setup.openDsp) {
        setShowDspXray(true);
        setOpenedDsp(true);
      }
    },
    [handleOpenStation, handleSelectDecoder, handleTuneWithPreset]
  );

  const handleSkipStep = useCallback((stepId: string) => {
    setCourseState((prev) => {
      if (prev.completedStepIds.includes(stepId)) return prev;
      const nextIds = [...prev.completedStepIds, stepId];
      const totalXp = computeTotalXp(nextIds);
      return {
        completedStepIds: nextIds,
        totalXp,
        unlockedLevel: computeUnlockedRank(totalXp),
        graduated: totalXp >= PRO_UNLOCK_XP,
      };
    });
  }, []);

  const handleSwitchTabGuarded = useCallback(
    (tab: WorkspaceTab) => {
      if (tab === 'decoders' && !canUseDecodersWorkspace(effectiveLevel)) return;
      setActiveTab(tab);
    },
    [effectiveLevel]
  );

  // Pro workstation keyboard shortcuts
  useEffect(() => {
    const MODES_HOTKEY: DemodMode[] = ['WFM', 'NFM', 'AM', 'LSB', 'USB', 'CW'];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (paletteOpen || setupModalOpen || bandplanModalOpen) return;

      if (e.key === ' ') {
        e.preventDefault();
        setState((prev) => {
          const next = !prev.running;
          sendBridgeIfConnected(next ? 'source.start' : 'source.stop', {});
          return { ...prev, running: next };
        });
      } else if (e.key.toLowerCase() === 'm') {
        setState((prev) => ({ ...prev, audioEnabled: !prev.audioEnabled }));
      } else if (e.key === '[' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const mult = e.shiftKey ? 10 : 1;
        const curVfo = stateRef.current.vfos.find((v) => v.id === stateRef.current.selectedVfoId) ?? stateRef.current.vfos[0];
        const curHz = stateRef.current.centerFreqHz + (curVfo?.offsetHz ?? 0);
        handleTuneActive(curHz - stateRef.current.stepHz * mult);
      } else if (e.key === ']' || e.key === 'ArrowRight') {
        e.preventDefault();
        const mult = e.shiftKey ? 10 : 1;
        const curVfo = stateRef.current.vfos.find((v) => v.id === stateRef.current.selectedVfoId) ?? stateRef.current.vfos[0];
        const curHz = stateRef.current.centerFreqHz + (curVfo?.offsetHz ?? 0);
        handleTuneActive(curHz + stateRef.current.stepHz * mult);
      } else if (e.key.toLowerCase() === 's') {
        setStationDrawerOpen((prev) => {
          const next = !prev;
          if (next) setOpenedStation(true);
          return next;
        });
      } else if (e.key.toLowerCase() === 'b') {
        handleToggleBookmark();
      } else if (e.key.toLowerCase() === 'r' && canUseProTools(effectiveLevel)) {
        setState((prev) => {
          if (!prev.recording) {
            return { ...prev, recording: true, recordingSeconds: 0, lastRecordingSummary: null };
          }
          const mb = ((prev.recordingSeconds * prev.sampleRateHz * 8) / (1024 * 1024)).toFixed(1);
          return {
            ...prev,
            recording: false,
            lastRecordingSummary: `IQ saved (${prev.recordingSeconds}s @ ${(prev.centerFreqHz / 1e6).toFixed(3)} MHz, ~${mb} MB)`,
          };
        });
      } else if (/^[1-6]$/.test(e.key) && canUseDemodControls(effectiveLevel)) {
        const mode = MODES_HOTKEY[Number(e.key) - 1];
        if (mode) {
          setState((prev) => ({
            ...prev,
            vfos: prev.vfos.map((v) => (v.id === prev.selectedVfoId ? { ...v, mode } : v)),
          }));
          sendBridgeIfConnected('radio.setMode', { mode });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    bandplanModalOpen,
    effectiveLevel,
    handleToggleBookmark,
    handleTuneActive,
    paletteOpen,
    sendBridgeIfConnected,
    setupModalOpen,
  ]);

  const handleChangeEngineMode = (mode: EngineMode) => {
    setState((prev) => ({ ...prev, engineMode: mode }));
    if (mode === 'bridge') {
      bridgeRef.current?.connect(stateRef.current.bridgeUrl);
    } else {
      bridgeRef.current?.disconnect();
    }
  };

  const handleTogglePack = (packId: string) => {
    setEnabledPackIds((prev) => {
      const next = new Set(prev);
      if (next.has(packId)) next.delete(packId);
      else next.add(packId);
      return next;
    });
  };

  const handleImportPack = (pack: BandplanPack) => {
    setCustomPacks((prev) => {
      const next = [...prev.filter((p) => p.id !== pack.id), pack];
      saveCustomBandplans(next);
      return next;
    });
    setEnabledPackIds((prev) => {
      const next = new Set(prev);
      next.add(pack.id);
      return next;
    });
  };

  const handleRemoveCustomPack = (packId: string) => {
    setCustomPacks((prev) => {
      const next = prev.filter((p) => p.id !== packId);
      saveCustomBandplans(next);
      return next;
    });
    setEnabledPackIds((prev) => {
      const next = new Set(prev);
      next.delete(packId);
      return next;
    });
  };

  const renderSpectrum = (compact: boolean) => (
    <SpectrumWaterfall
      state={state}
      latestFrame={latestFrame}
      seedFrames={seedFrames}
      compact={compact}
      canUseReplay={canUseReplay(effectiveLevel)}
      activeBands={activeBands}
      onTuneVfo={handleTuneVfo}
      onSetVfoBandwidth={(vfoId, bwHz) => {
        setState((prev) => ({
          ...prev,
          vfos: prev.vfos.map((v) => (v.id === vfoId ? { ...v, bandwidthHz: bwHz } : v)),
        }));
        sendBridgeIfConnected('vfo.setBandwidth', { vfo: vfoId, bandwidth: bwHz });
      }}
      onSelectVfo={(selectedVfoId) => setState((prev) => ({ ...prev, selectedVfoId }))}
      onSelectBand={(band) => handleSelectBand(band, false)}
      onSetViewSpan={(viewBandwidthHz, viewOffsetHz) =>
        setState((prev) => ({ ...prev, viewBandwidthHz, viewOffsetHz }))
      }
      onSetColormap={(colormap: ColormapId) => setState((prev) => ({ ...prev, colormap }))}
      onTogglePhosphor={() =>
        setState((prev) => ({ ...prev, phosphorPersistence: !prev.phosphorPersistence }))
      }
      onTogglePeakHold={() => setState((prev) => ({ ...prev, peakHold: !prev.peakHold }))}
      onSetFftRange={(fftMinDb, fftMaxDb) => {
        setState((prev) => ({ ...prev, fftMinDb, fftMaxDb }));
        sendBridgeIfConnected('fft.setRange', { min: fftMinDb, max: fftMaxDb });
      }}
      onToggleReplayView={() => setOpenedReplay(true)}
    />
  );

  const isProDspVisible = showDspXray && canUseProTools(effectiveLevel);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-chassis)] text-[var(--ink-primary)]">
      <TopBar
        state={state}
        activeTab={activeTab}
        experienceMode={experienceMode}
        effectiveLevel={effectiveLevel}
        unlockedLevel={courseState.unlockedLevel}
        totalXp={courseState.totalXp}
        activeRegionCode={activeRegionCode}
        theme={theme}
        activePackCount={enabledPackIds.size}
        onChangeTab={handleSwitchTabGuarded}
        onChangeExperienceMode={setExperienceMode}
        onOpenStation={() => handleOpenStation('polarization')}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onTuneFreq={handleTuneActive}
        onTogglePlay={() => {
          const next = !state.running;
          setState((prev) => ({ ...prev, running: next }));
          sendBridgeIfConnected(next ? 'source.start' : 'source.stop', {});
        }}
        onToggleAudio={() => setState((prev) => ({ ...prev, audioEnabled: !prev.audioEnabled }))}
        onSetVolume={(audioVolume) => setState((prev) => ({ ...prev, audioVolume }))}
        onChangeEngineMode={handleChangeEngineMode}
        onOpenBandplans={() => setBandplanModalOpen(true)}
        onOpenCommandPalette={() => setPaletteOpen(true)}
      />

      {/* Edge-to-Edge Main Workspace + Progressive Right Inspector Rail */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <main className="flex flex-1 min-w-0 min-h-0 flex-col overflow-hidden">
          {activeTab === 'radio' && (
            <>
              {renderSpectrum(isProDspVisible)}
              {isProDspVisible && (
                <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-2.5">
                  <DspXrayPanel state={state} />
                </div>
              )}
              <SignalInspectorCard
                frequencyHz={tunedFreqHz}
                rxPolarization={state.rxPolarization}
                activeBand={activeBand}
                nearestBand={nearestBand}
                isBookmarked={isCurrentBookmarked}
                onToggleBookmark={handleToggleBookmark}
                onApplyBandPreset={(band, alsoMount) => handleSelectBand(band, alsoMount)}
                onJumpToBand={(band) => handleSelectBand(band, false)}
                onOpenStation={handleOpenStation}
              />
            </>
          )}

          {activeTab === 'decoders' && (
            <>
              <DecodersHub
                state={state}
                activeDecoderId={activeDecoderId}
                showSpectrumStrip={showDecoderSpectrum}
                onToggleSpectrumStrip={() => setShowDecoderSpectrum((v) => !v)}
                onSelectDecoder={handleSelectDecoder}
                onOpenStation={handleOpenStation}
                onToggleNativeDecoder={(instance, enabled) => {
                  setState((prev) => ({
                    ...prev,
                    nativeDecoders: prev.nativeDecoders.map((nd) =>
                      nd.instance === instance ? { ...nd, enabled } : nd
                    ),
                  }));
                  sendBridgeIfConnected('decoders.setEnabled', { instance, enabled });
                }}
              />
              {showDecoderSpectrum && (
                <div className="flex h-64 shrink-0 flex-col border-t border-[var(--border-subtle)]">
                  {renderSpectrum(true)}
                </div>
              )}
            </>
          )}
        </main>

        <ControlDock
          state={state}
          experienceMode={experienceMode}
          effectiveLevel={effectiveLevel}
          activeRegionCode={activeRegionCode}
          bookmarks={bookmarks}
          isCurrentBookmarked={isCurrentBookmarked}
          showDspXray={showDspXray}
          onToggleDspXray={() => {
            setShowDspXray((prev) => {
              const next = !prev;
              if (next) setOpenedDsp(true);
              return next;
            });
          }}
          onSwitchToPro={() => setExperienceMode('pro')}
          onOpenStation={handleOpenStation}
          onToggleBookmark={handleToggleBookmark}
          onSelectBookmark={handleSelectBookmark}
          onDeleteBookmark={handleDeleteBookmark}
          onQuickTuneFreq={handleTuneWithPreset}
          onToggleAudio={() => setState((prev) => ({ ...prev, audioEnabled: !prev.audioEnabled }))}
          onSetVolume={(audioVolume) => setState((prev) => ({ ...prev, audioVolume }))}
          onSetDemodMode={(mode: DemodMode) => {
            setState((prev) => ({
              ...prev,
              vfos: prev.vfos.map((v) => (v.id === prev.selectedVfoId ? { ...v, mode } : v)),
            }));
            sendBridgeIfConnected('radio.setMode', { mode });
          }}
          onSetBandwidth={(bandwidthHz) => {
            setState((prev) => ({
              ...prev,
              vfos: prev.vfos.map((v) => (v.id === prev.selectedVfoId ? { ...v, bandwidthHz } : v)),
            }));
            sendBridgeIfConnected('radio.setBandwidth', { bandwidth: bandwidthHz });
          }}
          onSetStep={(stepHz) => setState((prev) => ({ ...prev, stepHz }))}
          onSetSquelch={(enabled, db) => {
            setState((prev) => ({
              ...prev,
              vfos: prev.vfos.map((v) =>
                v.id === prev.selectedVfoId ? { ...v, squelchEnabled: enabled, squelchDb: db } : v
              ),
            }));
            sendBridgeIfConnected('radio.setSquelch', { level: db });
          }}
          onSetDeemphasis={(us) =>
            setState((prev) => ({
              ...prev,
              vfos: prev.vfos.map((v) => (v.id === prev.selectedVfoId ? { ...v, deemphasisUs: us } : v)),
            }))
          }
          onToggleNotch={() =>
            setState((prev) => ({
              ...prev,
              vfos: prev.vfos.map((v) =>
                v.id === prev.selectedVfoId ? { ...v, notchEnabled: !v.notchEnabled } : v
              ),
            }))
          }
          onSetGain={(rfGainDb) => setState((prev) => ({ ...prev, rfGainDb }))}
          onToggleAgc={() => setState((prev) => ({ ...prev, agcEnabled: !prev.agcEnabled }))}
          onToggleFmNotch={() => setState((prev) => ({ ...prev, fmNotchEnabled: !prev.fmNotchEnabled }))}
          onSetSampleRate={(sampleRateHz) =>
            setState((prev) => ({ ...prev, sampleRateHz, viewBandwidthHz: sampleRateHz, viewOffsetHz: 0 }))
          }
          onSetFftSize={(fftSize) => setState((prev) => ({ ...prev, fftSize }))}
          onSetFftRange={(fftMinDb, fftMaxDb) => {
            setState((prev) => ({ ...prev, fftMinDb, fftMaxDb }));
            sendBridgeIfConnected('fft.setRange', { min: fftMinDb, max: fftMaxDb });
          }}
          onAddVfo={() => {
            setState((prev) => {
              const idx = prev.vfos.length;
              const newVfo: VfoState = {
                id: `vfo-${Date.now()}`,
                name: `VFO ${idx + 1}`,
                offsetHz: ((idx % 2 === 0 ? 1 : -1) * prev.viewBandwidthHz) / 6,
                bandwidthHz: 12_500,
                mode: 'NFM',
                color: VFO_PALETTE[idx % VFO_PALETTE.length],
                squelchEnabled: true,
                squelchDb: -75,
                deemphasisUs: 50,
                notchEnabled: false,
                notchOffsetHz: 0,
              };
              return {
                ...prev,
                vfos: [...prev.vfos, newVfo],
                selectedVfoId: newVfo.id,
              };
            });
          }}
          onSelectVfo={(selectedVfoId) => setState((prev) => ({ ...prev, selectedVfoId }))}
          onRemoveVfo={(vfoId) => {
            setState((prev) => {
              const remaining = prev.vfos.filter((v) => v.id !== vfoId);
              if (remaining.length === 0) return prev;
              return {
                ...prev,
                vfos: remaining,
                selectedVfoId: prev.selectedVfoId === vfoId ? remaining[0].id : prev.selectedVfoId,
              };
            });
          }}
          onToggleRecord={() => {
            setState((prev) => {
              if (!prev.recording) {
                return { ...prev, recording: true, recordingSeconds: 0, lastRecordingSummary: null };
              }
              const mb = ((prev.recordingSeconds * prev.sampleRateHz * 8) / (1024 * 1024)).toFixed(1);
              return {
                ...prev,
                recording: false,
                lastRecordingSummary: `IQ saved (${prev.recordingSeconds}s @ ${(prev.centerFreqHz / 1e6).toFixed(3)} MHz, ~${mb} MB)`,
              };
            });
          }}
          onSetBridgeUrl={(bridgeUrl) => setState((prev) => ({ ...prev, bridgeUrl }))}
          onConnectBridge={() => {
            setState((prev) => ({ ...prev, engineMode: 'bridge' }));
            bridgeRef.current?.connect(stateRef.current.bridgeUrl);
          }}
          onDisconnectBridge={() => {
            bridgeRef.current?.disconnect();
            setState((prev) => ({ ...prev, engineMode: 'sandbox' }));
          }}
          onSelectSource={(selectedSource) => {
            setState((prev) => ({ ...prev, selectedSource }));
            sendBridgeIfConnected('source.select', { name: selectedSource });
          }}
        />
      </div>

      {experienceMode === 'course' && (
        <CourseRail
          completedStepIds={courseState.completedStepIds}
          totalXp={courseState.totalXp}
          unlockedLevel={courseState.unlockedLevel}
          graduated={courseState.graduated}
          engineMode={state.engineMode}
          capabilities={capabilities}
          onChangeCapabilities={setCapabilities}
          onGuideMe={handleGuideMe}
          onSkipStep={handleSkipStep}
          onSwitchToPro={() => setExperienceMode('pro')}
        />
      )}

      <StatusBar
        state={state}
        diagnostics={diagnostics}
        activePackCodes={activePackCodes}
        effectiveLevel={effectiveLevel}
        onApplyFix={handleApplyFix}
        onOpenStation={handleOpenStation}
        onOpenCoach={() => setOpenedCoach(true)}
      />

      <StationDrawer
        open={stationDrawerOpen}
        activeTab={stationDrawerTab}
        onChangeTab={(tab) => {
          setStationDrawerTab(tab);
          if (tab === 'dsp') setOpenedDsp(true);
        }}
        onClose={() => setStationDrawerOpen(false)}
        onRerunSetup={() => {
          setStationDrawerOpen(false);
          setSetupModalOpen(true);
        }}
        state={state}
        frequencyHz={tunedFreqHz}
        activeBand={activeBand}
        regionPacks={regionPacks}
        activeRegionId={activeRegionId}
        onSelectRegion={handleSelectRegion}
        capabilities={capabilities}
        onChangeCapabilities={setCapabilities}
        onTuneFreq={handleTuneWithPreset}
        onSelectAntenna={(antennaId, defaultPol) =>
          setState((prev) => ({ ...prev, antennaId, rxPolarization: defaultPol }))
        }
        onSetPolarization={(rxPolarization) => setState((prev) => ({ ...prev, rxPolarization }))}
        onSetLocation={(locationId, defaultHeightM) =>
          setState((prev) => ({ ...prev, locationId, antennaHeightM: defaultHeightM }))
        }
        onSetHeight={(antennaHeightM) => setState((prev) => ({ ...prev, antennaHeightM }))}
        onSetCoax={(coaxId, coaxLengthM) => setState((prev) => ({ ...prev, coaxId, coaxLengthM }))}
      />

      <FirstLaunchModal
        open={setupModalOpen}
        initialMode={experienceMode}
        initialRegionId={activeRegionId}
        regionPacks={regionPacks}
        initialCapabilities={capabilities}
        onComplete={handleCompleteOnboarding}
      />

      <BandplanManagerModal
        open={bandplanModalOpen}
        packs={allPacks}
        customPackIds={customPackIds}
        enabledPackIds={enabledPackIds}
        activeBands={activeBands}
        onClose={() => setBandplanModalOpen(false)}
        onTogglePack={handleTogglePack}
        onImportPack={handleImportPack}
        onRemoveCustomPack={handleRemoveCustomPack}
        onSelectBand={(band) => handleSelectBand(band, false)}
      />

      <CommandPalette
        open={paletteOpen}
        bands={activeBands}
        bookmarks={bookmarks}
        onClose={() => setPaletteOpen(false)}
        onSelectBand={(band) => handleSelectBand(band, false)}
        onSelectBookmark={handleSelectBookmark}
        onSelectDecoder={(preset) => {
          setExperienceMode('pro');
          handleSelectDecoder(preset, false);
        }}
        onSelectAntenna={(ant: AntennaDef) =>
          setState((prev) => ({ ...prev, antennaId: ant.id, rxPolarization: ant.nativePolarization }))
        }
        onChangeTab={(tab) => {
          if (tab !== 'radio') {
            setExperienceMode('pro');
          }
          setActiveTab(tab);
        }}
        onOpenStation={handleOpenStation}
        onRerunSetup={() => setSetupModalOpen(true)}
        onChangeExperienceMode={setExperienceMode}
      />
    </div>
  );
};
export default App;
