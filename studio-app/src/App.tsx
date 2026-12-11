import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Antenna, Compass, MapPin } from 'lucide-react';
import {
  findBandsAtFrequency,
  loadBuiltInBandplans,
  loadCustomBandplans,
  mergeActiveBands,
  saveCustomBandplans,
} from '@/rf/bandplanLoader';
import { getAntennaById, getLocationById } from '@/rf/antennaPhysics';
import { evaluateRfCoach } from '@/rf/rfCoach';
import type {
  AntennaDef,
  AntennaId,
  BandplanPack,
  CoachFixPatch,
  DemodMode,
  ResolvedBand,
} from '@/rf/types';
import { SdrppBridgeClient } from '@/engine/SdrppBridgeClient';
import { WebAudioMonitor, generateSyntheticFft } from '@/engine/SyntheticRfEngine';
import type { ColormapId, EngineMode, FftFrame, StudioState, VfoState, WorkspaceTab } from '@/engine/types';
import { TopBar } from '@/components/TopBar';
import { RfCoachBar } from '@/components/RfCoachBar';
import { SpectrumWaterfall } from '@/components/SpectrumWaterfall';
import { ControlDock } from '@/components/ControlDock';
import { BandplanManagerModal } from '@/components/BandplanManagerModal';
import { CommandPalette } from '@/components/CommandPalette';
import type { DecoderId, DecoderPreset } from '@/decoders/types';
import { DecodersHub } from '@/components/decoders/DecodersHub';
import { SignalInspectorCard } from '@/components/learning/SignalInspectorCard';
import { AntennaLab } from '@/components/learning/AntennaLab';
import { DspXrayPanel } from '@/components/learning/DspXrayPanel';
import { RadioQuests } from '@/components/learning/RadioQuests';

const VFO_PALETTE = ['#22D3EE', '#F59E0B', '#A78BFA', '#34D399', '#FB7185'];

const INITIAL_STATE: StudioState = {
  engineMode: 'sandbox',
  bridgeUrl: 'ws://127.0.0.1:5259',
  bridgeStatus: 'disconnected',
  bridgeError: null,
  bridgeSources: [],
  selectedSource: '',
  nativeDecoders: [],

  running: true,
  centerFreqHz: 145_800_000,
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
      bandwidthHz: 12_500,
      mode: 'NFM',
      color: '#22D3EE',
      squelchEnabled: true,
      squelchDb: -75,
      deemphasisUs: 50,
      notchEnabled: false,
      notchOffsetHz: 0,
    },
  ],
  selectedVfoId: 'vfo-radio',
  stepHz: 12_500,

  rfGainDb: 28,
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

  snrDb: 18.0,
  signalPeakDb: -60,
  noiseFloorDb: -95,
  clipping: false,
};

export const App: React.FC = () => {
  const [state, setState] = useState<StudioState>(INITIAL_STATE);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('explorer');
  const [activeDecoderId, setActiveDecoderId] = useState<DecoderId>('adsb');
  const [latestFrame, setLatestFrame] = useState<FftFrame | null>(null);
  const [bandplanModalOpen, setBandplanModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const builtInPacks = useMemo(() => loadBuiltInBandplans(), []);
  const [customPacks, setCustomPacks] = useState<BandplanPack[]>(() => loadCustomBandplans());
  const allPacks = useMemo(() => [...builtInPacks, ...customPacks], [builtInPacks, customPacks]);
  const customPackIds = useMemo(() => new Set(customPacks.map((p) => p.id)), [customPacks]);

  const [enabledPackIds, setEnabledPackIds] = useState<Set<string>>(
    () => new Set(allPacks.filter((p) => p.defaultEnabled).map((p) => p.id))
  );

  const activeBands = useMemo(() => mergeActiveBands(allPacks, enabledPackIds), [allPacks, enabledPackIds]);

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
      evaluateRfCoach({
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
      }),
    [activeBand, activeVfo, state, tunedFreqHz]
  );

  const bridgeRef = useRef<SdrppBridgeClient | null>(null);
  const audioRef = useRef<WebAudioMonitor>(new WebAudioMonitor());
  const stateRef = useRef<StudioState>(state);
  stateRef.current = state;

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Bridge WebSocket instance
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

  // Synthetic RF engine tick (~30 fps)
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

  // Web Audio Monitor sync
  useEffect(() => {
    const squelched = activeVfo.squelchEnabled && state.signalPeakDb < activeVfo.squelchDb;
    audioRef.current.update(
      state.audioEnabled && state.running,
      state.audioVolume,
      state.snrDb,
      squelched,
      activeVfo.mode
    );
  }, [activeVfo.mode, activeVfo.squelchDb, activeVfo.squelchEnabled, state.audioEnabled, state.audioVolume, state.running, state.signalPeakDb, state.snrDb]);

  // IQ Recording timer
  useEffect(() => {
    if (!state.recording) return;
    const id = window.setInterval(() => {
      setState((prev) => ({ ...prev, recordingSeconds: prev.recordingSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.recording]);

  // Pre-seed initial waterfall history on startup or when center frequency jumps in sandbox mode
  const seedFrames = useMemo<FftFrame[]>(() => {
    if (state.engineMode !== 'sandbox') return [];
    const baseState = stateRef.current;
    const frames: FftFrame[] = [];
    const nowSec = performance.now() / 1000;
    for (let i = 0; i < 120; i++) {
      const t = nowSec - (120 - i) * 0.08;
      frames.push(generateSyntheticFft({ ...baseState, centerFreqHz: state.centerFreqHz }, t).frame);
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

        // Re-center waterfall neatly on new band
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

  const currentAntenna = getAntennaById(state.antennaId);
  const currentLocation = getLocationById(state.locationId);

  return (
    <div className="flex min-h-screen flex-col bg-[#080B11] text-slate-100">
      <TopBar
        state={state}
        activeTab={activeTab}
        activePackCount={enabledPackIds.size}
        onChangeTab={setActiveTab}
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

      <RfCoachBar diagnostics={diagnostics} onApplyFix={handleApplyFix} />

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-3 p-3">
        {/* Compact physical RF strip so users always see mounted Antenna/Polarization/Location */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0B1018]/80 px-3 py-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Antenna className="h-3.5 w-3.5 text-cyan-400" />
              <strong className="text-white">{currentAntenna.shortName}</strong>
            </span>
            <span className="flex items-center gap-1 text-slate-300">
              <Compass className="h-3.5 w-3.5 text-amber-400" />
              Polarización: <strong className="uppercase text-amber-300">{state.rxPolarization}</strong>
            </span>
            <span className="flex items-center gap-1 text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              {currentLocation.shortName} ({state.antennaHeightM} m)
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="font-mono-tabular text-slate-400">
              Pico: <strong className="text-white">{state.signalPeakDb} dBFS</strong> · Ruido:{' '}
              <strong className="text-slate-300">{state.noiseFloorDb} dBFS</strong>
            </span>
            {activeTab !== 'academy' && (
              <button
                type="button"
                onClick={() => setActiveTab('academy')}
                className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                Abrir Lab Antenas & λ
              </button>
            )}
          </div>
        </div>

        {/* Main Workspace Split */}
        <div className="flex flex-1 flex-col gap-3 lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {activeTab === 'decoders' && (
              <DecodersHub
                state={state}
                activeDecoderId={activeDecoderId}
                onSelectDecoder={handleSelectDecoder}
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
            )}

            {activeTab === 'academy' && (
              <AntennaLab
                frequencyHz={tunedFreqHz}
                activeBand={activeBand}
                antennaId={state.antennaId}
                rxPolarization={state.rxPolarization}
                locationId={state.locationId}
                antennaHeightM={state.antennaHeightM}
                coaxId={state.coaxId}
                coaxLengthM={state.coaxLengthM}
                onTuneFreq={handleTuneActive}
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
            )}

            <SpectrumWaterfall
              state={state}
              latestFrame={latestFrame}
              seedFrames={seedFrames}
              compact={activeTab === 'decoders' || activeTab === 'academy' || activeTab === 'pro'}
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
            />

            {activeTab === 'pro' && <DspXrayPanel state={state} />}

            {activeTab !== 'decoders' && (
              <SignalInspectorCard
                frequencyHz={tunedFreqHz}
                activeBand={activeBand}
                nearestBand={nearestBand}
                onApplyBandPreset={(band, alsoMount) => handleSelectBand(band, alsoMount)}
                onJumpToBand={(band) => handleSelectBand(band, false)}
              />
            )}

            {activeTab === 'academy' && (
              <>
                <DspXrayPanel state={state} />
                <RadioQuests
                  state={state}
                  onQuickJump={(freqHz, mode, bwHz) => {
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
                    }
                  }}
                />
              </>
            )}
          </div>

          <ControlDock
            state={state}
            activeTab={activeTab}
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
                  lastRecordingSummary: `Baseband guardado (${prev.recordingSeconds}s @ ${(prev.centerFreqHz / 1e6).toFixed(3)} MHz, ~${mb} MB IQ float32)`,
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
      </main>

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
        onClose={() => setPaletteOpen(false)}
        onSelectBand={(band) => handleSelectBand(band, false)}
        onSelectDecoder={(preset) => handleSelectDecoder(preset, false)}
        onSelectAntenna={(ant: AntennaDef) =>
          setState((prev) => ({ ...prev, antennaId: ant.id, rxPolarization: ant.nativePolarization }))
        }
        onChangeTab={setActiveTab}
      />
    </div>
  );
};
export default App;
