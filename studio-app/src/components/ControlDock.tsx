import React, { useState } from 'react';
import {
  Activity,
  Antenna,
  Disc,
  Keyboard,
  Lock,
  Plus,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  canUseDemodControls,
  canUseProTools,
  canUseRfFrontEnd,
  type ExperienceMode,
} from '@/course/curriculum';
import { useI18n } from '@/i18n/I18nContext';
import type { FrequencyBookmark, StationTab, StudioState } from '@/engine/types';
import {
  calcAntennaDimensions,
  formatLengthMeters,
  getAntennaById,
} from '@/rf/antennaPhysics';
import type { DemodMode } from '@/rf/types';

interface ControlDockProps {
  state: StudioState;
  experienceMode: ExperienceMode;
  effectiveLevel: number;
  activeRegionCode: string;
  bookmarks: FrequencyBookmark[];
  isCurrentBookmarked: boolean;
  showDspXray: boolean;
  onToggleDspXray: () => void;
  onSwitchToPro: () => void;
  onOpenStation: (tab?: StationTab) => void;
  onToggleBookmark: () => void;
  onSelectBookmark: (bookmark: FrequencyBookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onQuickTuneFreq: (freqHz: number, mode?: DemodMode, bwHz?: number) => void;
  onToggleAudio: () => void;
  onSetVolume: (vol: number) => void;
  onSetDemodMode: (mode: DemodMode) => void;
  onSetBandwidth: (bwHz: number) => void;
  onSetStep: (stepHz: number) => void;
  onSetSquelch: (enabled: boolean, db: number) => void;
  onSetDeemphasis: (us: 0 | 50 | 75) => void;
  onToggleNotch: () => void;
  onSetGain: (gainDb: number) => void;
  onToggleAgc: () => void;
  onToggleFmNotch: () => void;
  onSetSampleRate: (srHz: number) => void;
  onSetFftSize: (size: number) => void;
  onSetFftRange: (minDb: number, maxDb: number) => void;
  onAddVfo: () => void;
  onSelectVfo: (vfoId: string) => void;
  onRemoveVfo: (vfoId: string) => void;
  onToggleRecord: () => void;
  onSetBridgeUrl: (url: string) => void;
  onConnectBridge: () => void;
  onDisconnectBridge: () => void;
  onSelectSource: (name: string) => void;
}

const MODES: DemodMode[] = ['WFM', 'NFM', 'AM', 'LSB', 'USB', 'CW', 'DSB', 'RAW'];

const STEPS = [
  { label: '100 Hz', hz: 100 },
  { label: '1 kHz', hz: 1000 },
  { label: '5 kHz', hz: 5000 },
  { label: '8.33 kHz', hz: 8333 },
  { label: '12.5 kHz', hz: 12500 },
  { label: '25 kHz', hz: 25000 },
  { label: '100 kHz', hz: 100000 },
];

const QUICK_PRESETS: Array<{ freqHz: number; mode: DemodMode; bwHz: number }> = [
  { freqHz: 98_000_000, mode: 'WFM', bwHz: 200_000 },
  { freqHz: 126_500_000, mode: 'AM', bwHz: 10_000 },
  { freqHz: 145_800_000, mode: 'NFM', bwHz: 12_500 },
  { freqHz: 446_006_250, mode: 'NFM', bwHz: 12_500 },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  state,
  experienceMode,
  effectiveLevel,
  activeRegionCode,
  bookmarks,
  isCurrentBookmarked,
  showDspXray,
  onToggleDspXray,
  onSwitchToPro,
  onOpenStation,
  onToggleBookmark,
  onSelectBookmark,
  onDeleteBookmark,
  onQuickTuneFreq,
  onToggleAudio,
  onSetVolume,
  onSetDemodMode,
  onSetBandwidth,
  onSetStep,
  onSetSquelch,
  onSetDeemphasis,
  onToggleNotch,
  onSetGain,
  onToggleAgc,
  onToggleFmNotch,
  onSetSampleRate,
  onSetFftSize,
  onSetFftRange,
  onAddVfo,
  onSelectVfo,
  onRemoveVfo,
  onToggleRecord,
  onSetBridgeUrl,
  onConnectBridge,
  onDisconnectBridge,
  onSelectSource,
}) => {
  const { t } = useI18n();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const tunedHz = state.centerFreqHz + (activeVfo?.offsetHz ?? 0);
  const ant = getAntennaById(state.antennaId);
  const antShort = t.antennaLab.antennas[ant.id]?.shortName ?? ant.shortName;
  const qWave = formatLengthMeters(calcAntennaDimensions(tunedHz).quarterWaveMonopoleM);

  const showDemod = canUseDemodControls(effectiveLevel);
  const showRf = canUseRfFrontEnd(effectiveLevel);
  const showPro = canUseProTools(effectiveLevel);

  const lockedHint =
    effectiveLevel < 2
      ? t.controlDock.lockedSummaryL2
      : effectiveLevel < 3
        ? t.controlDock.lockedSummaryL3
        : t.controlDock.lockedSummaryL6;

  return (
    <aside className="flex w-72 shrink-0 flex-col divide-y divide-[var(--border-subtle)] overflow-y-auto border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      {/* Compact Audio & Quick Start (Always crisp for beginners / small screens) */}
      {(effectiveLevel <= 2 || typeof window !== 'undefined') && (
        <section className="p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.topbar.volumeTitle}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleAudio}
                className={`flex h-6 items-center gap-1 rounded border px-2 text-[11px] font-medium transition ${
                  state.audioEnabled
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {state.audioEnabled ? (
                  <Volume2 className="h-3 w-3" />
                ) : (
                  <VolumeX className="h-3 w-3" />
                )}
                <span>{state.audioEnabled ? 'On' : 'Off'}</span>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={state.audioVolume}
                onChange={(e) => onSetVolume(parseFloat(e.target.value))}
                className="w-16"
              />
            </div>
          </div>

          {effectiveLevel <= 2 && (
            <div>
              <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.controlDock.quickStartTitle}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {t.controlDock.quickStarts.map((qs, idx) => {
                  const p = QUICK_PRESETS[idx];
                  const active =
                    Math.abs(state.centerFreqHz + (activeVfo?.offsetHz ?? 0) - p.freqHz) < 15_000;
                  return (
                    <button
                      key={qs.label}
                      type="button"
                      onClick={() => onQuickTuneFreq(p.freqHz, p.mode, p.bwHz)}
                      className={`rounded border p-2 text-left transition ${
                        active
                          ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{qs.label}</div>
                      <div
                        className={`font-mono-tabular text-[10px] ${
                          active ? 'opacity-80' : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {qs.freqMhz}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Demodulator Section (Level 2+) */}
      {showDemod && (
        <section className="p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.controlDock.demodTitle} · {activeVfo?.name}
            </h3>
            <span className="font-mono-tabular text-[11px] text-[var(--ink-secondary)]">
              {((state.centerFreqHz + (activeVfo?.offsetHz ?? 0)) / 1e6).toFixed(4)} MHz
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {MODES.map((m) => {
              const active = activeVfo?.mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSetDemodMode(m)}
                  className={`h-7 rounded border text-[11px] font-semibold transition ${
                    active
                      ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--ink-secondary)]">{t.controlDock.filterWidth}</span>
              <span className="font-mono-tabular text-[var(--ink-primary)]">
                {activeVfo.bandwidthHz >= 1000
                  ? `${(activeVfo.bandwidthHz / 1000).toFixed(1)} kHz`
                  : `${activeVfo.bandwidthHz} Hz`}
              </span>
            </div>
            <input
              type="range"
              min={300}
              max={activeVfo.mode === 'WFM' ? 250000 : activeVfo.mode === 'RAW' ? 2400000 : 32000}
              step={activeVfo.mode === 'WFM' ? 5000 : 250}
              value={activeVfo.bandwidthHz}
              onChange={(e) => onSetBandwidth(parseInt(e.target.value, 10))}
              className="w-full"
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[var(--ink-secondary)]">{t.controlDock.tuningStep}</span>
            <select
              value={state.stepHz}
              onChange={(e) => onSetStep(parseInt(e.target.value, 10))}
              className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 text-[11px] text-[var(--ink-primary)] outline-none"
            >
              {STEPS.map((s) => (
                <option key={s.hz} value={s.hz}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 space-y-1 border-t border-[var(--border-subtle)] pt-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <label className="flex cursor-pointer items-center gap-1.5 text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={activeVfo.squelchEnabled}
                  onChange={(e) => onSetSquelch(e.target.checked, activeVfo.squelchDb)}
                />
                {t.controlDock.squelch}
              </label>
              <span className="font-mono-tabular text-[var(--ink-secondary)]">
                {activeVfo.squelchDb} dBFS
              </span>
            </div>
            <input
              type="range"
              min={-120}
              max={-20}
              step={1}
              value={activeVfo.squelchDb}
              onChange={(e) => onSetSquelch(activeVfo.squelchEnabled, parseInt(e.target.value, 10))}
              className="w-full"
            />
          </div>

          {showPro && (
            <div className="mt-2.5 space-y-2 border-t border-[var(--border-subtle)] pt-2.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t.controlDock.deemphasis}</span>
                <div className="flex gap-1">
                  {([0, 50, 75] as const).map((us) => (
                    <button
                      key={us}
                      type="button"
                      onClick={() => onSetDeemphasis(us)}
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                        activeVfo.deemphasisUs === us
                          ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {us === 0 ? t.controlDock.deemphasisOff : `${us} µs`}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between text-[var(--ink-primary)]">
                <span>{t.controlDock.ifNotch}</span>
                <input type="checkbox" checked={activeVfo.notchEnabled} onChange={onToggleNotch} />
              </label>
            </div>
          )}
        </section>
      )}

      {/* Multi-VFO Section (Level 6 / Pro) */}
      {showPro && (
        <section className="p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.controlDock.multiVfo} ({state.vfos.length})
            </h3>
            <button
              type="button"
              onClick={onAddVfo}
              className="flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <Plus className="h-3 w-3" />
              {t.controlDock.addVfo}
            </button>
          </div>

          <div className="space-y-1">
            {state.vfos.map((v) => {
              const selected = v.id === state.selectedVfoId;
              return (
                <div
                  key={v.id}
                  className={`flex items-center justify-between rounded border px-2 py-1 text-[11px] transition ${
                    selected
                      ? 'border-[var(--active-bg)] bg-[var(--bg-well)] text-[var(--ink-primary)] font-medium'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectVfo(v.id)}
                    className="flex flex-1 items-center gap-2 text-left"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.color }} />
                    <span>{v.name}</span>
                    <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                      {((state.centerFreqHz + v.offsetHz) / 1e6).toFixed(3)} · {v.mode}
                    </span>
                  </button>
                  {state.vfos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveVfo(v.id)}
                      className="rounded p-0.5 text-[var(--ink-muted)] hover:text-[var(--danger-fg)]"
                      title={t.controlDock.removeVfoTitle}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* RF Front-end & Display Section (Level 3+) */}
      {showRf && (
        <section className="p-3">
          <h3 className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {t.controlDock.rfTitle}
          </h3>

          <div className="space-y-2.5 text-[11px]">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--ink-secondary)]">{t.controlDock.lnaGain}</span>
                <span
                  className={`font-mono-tabular ${
                    state.clipping ? 'font-semibold text-[var(--danger-fg)]' : 'text-[var(--ink-primary)]'
                  }`}
                >
                  {state.rfGainDb} dB {state.clipping ? '· CLIP' : ''}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                step={1}
                value={state.rfGainDb}
                onChange={(e) => onSetGain(parseInt(e.target.value, 10))}
                className="mt-1 w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <label className="flex cursor-pointer items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 py-1 text-[var(--ink-primary)]">
                <input type="checkbox" checked={state.agcEnabled} onChange={onToggleAgc} />
                <span>{t.controlDock.agc}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 py-1 text-[var(--ink-primary)]">
                <input type="checkbox" checked={state.fmNotchEnabled} onChange={onToggleFmNotch} />
                <span>{t.controlDock.fmNotch}</span>
              </label>
            </div>

            {showPro && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-secondary)]">{t.controlDock.sampleRate}</span>
                  <select
                    value={state.sampleRateHz}
                    onChange={(e) => onSetSampleRate(parseInt(e.target.value, 10))}
                    className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 text-[11px] text-[var(--ink-primary)]"
                  >
                    <option value={1024000}>1.024 MS/s</option>
                    <option value={2048000}>2.048 MS/s</option>
                    <option value={2400000}>2.400 MS/s</option>
                    <option value={4000000}>4.000 MS/s</option>
                    <option value={8000000}>8.000 MS/s</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-secondary)]">{t.controlDock.fftSize}</span>
                  <select
                    value={state.fftSize}
                    onChange={(e) => onSetFftSize(parseInt(e.target.value, 10))}
                    className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 text-[11px] text-[var(--ink-primary)]"
                  >
                    <option value={8192}>8 192</option>
                    <option value={32768}>32 768</option>
                    <option value={65536}>65 536</option>
                    <option value={131072}>131 072</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      {t.controlDock.floor} {state.fftMinDb} dB
                    </span>
                    <input
                      type="range"
                      min={-150}
                      max={-40}
                      step={5}
                      value={state.fftMinDb}
                      onChange={(e) => onSetFftRange(parseInt(e.target.value, 10), state.fftMaxDb)}
                      className="mt-1 w-full"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      {t.controlDock.ceiling} {state.fftMaxDb} dB
                    </span>
                    <input
                      type="range"
                      min={-50}
                      max={10}
                      step={5}
                      value={state.fftMaxDb}
                      onChange={(e) => onSetFftRange(state.fftMinDb, parseInt(e.target.value, 10))}
                      className="mt-1 w-full"
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Pro Inspection, IQ Recorder & Bridge (Level 6 / Pro) */}
      {showPro && (
        <>
          <section className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.controlDock.dspXray}
              </h3>
              <button
                type="button"
                onClick={onToggleDspXray}
                className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                  showDspXray
                    ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Activity className="h-3 w-3" />
                <span>{showDspXray ? t.controlDock.dspHide : t.controlDock.dspShow}</span>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Disc className={`h-3 w-3 ${state.recording ? 'text-[var(--accent)] animate-spin' : ''}`} />
                {t.controlDock.iqRecorder}
              </h3>
              <button
                type="button"
                onClick={onToggleRecord}
                className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                  state.recording
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {state.recording ? `${t.controlDock.stopRecord} (${state.recordingSeconds}s)` : t.controlDock.recordIq}
              </button>
            </div>
            {state.lastRecordingSummary && (
              <p className="text-[10px] text-[var(--success-fg)]">{state.lastRecordingSummary}</p>
            )}
          </section>

          <section className="p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.controlDock.bridgeTitle}
              </h3>
              <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                {state.bridgeStatus}
              </span>
            </div>

            <div className="flex gap-1.5">
              <input
                value={state.bridgeUrl}
                onChange={(e) => onSetBridgeUrl(e.target.value)}
                placeholder="ws://127.0.0.1:5259"
                className="font-mono-tabular h-7 min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-[11px] text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
              />
              {state.bridgeStatus === 'connected' ? (
                <button
                  type="button"
                  onClick={onDisconnectBridge}
                  className="h-7 rounded border border-[var(--danger-fg)]/40 bg-[var(--danger-bg)] px-2.5 text-[11px] font-medium text-[var(--danger-fg)]"
                >
                  {t.controlDock.disconnect}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectBridge}
                  className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  {t.controlDock.connect}
                </button>
              )}
            </div>

            {state.bridgeError && (
              <p className="mt-1.5 text-[10px] text-[var(--danger-fg)]">{state.bridgeError}</p>
            )}

            {state.bridgeSources.length > 0 && (
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[var(--ink-secondary)]">{t.controlDock.source}</span>
                <select
                  value={state.selectedSource}
                  onChange={(e) => onSelectSource(e.target.value)}
                  className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 text-[11px] text-[var(--ink-primary)]"
                >
                  {state.bridgeSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>
        </>
      )}

      {/* Compact Contextual Station & Saved Bookmarks */}
      <section className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {t.controlDock.stationTitle}
          </span>
          <span className="font-mono-tabular rounded bg-[var(--bg-well)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
            {activeRegionCode}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenStation('polarization')}
          className="flex w-full items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2.5 py-1.5 text-left text-[11px] transition hover:border-[var(--border-strong)]"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-medium text-[var(--ink-primary)] truncate">
              <Antenna className="h-3 w-3 shrink-0 text-[var(--accent)]" />
              <span className="truncate">{antShort}</span>
            </div>
            <div className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
              {state.rxPolarization.toUpperCase()} · λ/4 {qWave}
            </div>
          </div>
          <span className="shrink-0 text-[10px] font-medium text-[var(--accent)]">
            {t.controlDock.stationOpen}
          </span>
        </button>

        <div className="pt-1">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.bookmarks.title} ({bookmarks.length})
            </span>
            <button
              type="button"
              onClick={onToggleBookmark}
              className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium transition ${
                isCurrentBookmarked
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Star className={`h-2.5 w-2.5 ${isCurrentBookmarked ? 'fill-current' : ''}`} />
              <span>{isCurrentBookmarked ? t.bookmarks.saved : t.bookmarks.save}</span>
            </button>
          </div>
          {bookmarks.length === 0 ? (
            <p className="text-[10px] text-[var(--ink-muted)]">{t.bookmarks.empty}</p>
          ) : (
            <div className="flex flex-wrap gap-1">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] text-[var(--ink-primary)]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectBookmark(bm)}
                    className="px-1.5 py-0.5 hover:text-[var(--accent)]"
                  >
                    {bm.label} · {(bm.freqHz / 1e6).toFixed(3)}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBookmark(bm.id)}
                    title={t.bookmarks.deleteTitle}
                    className="border-l border-[var(--border-subtle)] px-1 py-0.5 text-[var(--ink-muted)] hover:text-[var(--danger-fg)]"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Progressive Course Unlock Footer Hint */}
      {experienceMode === 'course' && !showPro && (
        <section className="mt-auto p-3 bg-[var(--bg-chassis)]">
          <div className="flex items-start gap-2 text-[11px] text-[var(--ink-secondary)]">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
            <p className="leading-relaxed">{lockedHint}</p>
          </div>
          <button
            type="button"
            onClick={onSwitchToPro}
            className="mt-2 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
          >
            {t.controlDock.unlockAllPro}
          </button>
        </section>
      )}

      {/* Pro Keyboard Shortcuts Footer */}
      <section className="mt-auto p-2.5 bg-[var(--bg-panel)]">
        <button
          type="button"
          onClick={() => setShortcutsOpen((v) => !v)}
          title={t.controlDock.shortcutsTitle}
          className="flex w-full items-center justify-between text-[10px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <span className="flex items-center gap-1.5">
            <Keyboard className="h-3 w-3" />
            {t.shortcuts.title}
          </span>
          <span className="font-mono-tabular text-[var(--ink-muted)]">
            {shortcutsOpen ? '−' : '?'}
          </span>
        </button>
        {shortcutsOpen && (
          <div className="mt-2 space-y-1 border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--ink-secondary)]">
            <div className="flex justify-between">
              <span>{t.shortcuts.playPause}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">Space</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.mute}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">M</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.stepTune}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">[ / ]</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.demodModes}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">1–6</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.stationDrawer}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">S</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.bookmark}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">B</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.record}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">R</kbd>
            </div>
            <div className="flex justify-between">
              <span>{t.shortcuts.palette}</span>
              <kbd className="font-mono-tabular text-[var(--ink-primary)]">⌘K</kbd>
            </div>
          </div>
        )}
      </section>
    </aside>
  );
};
