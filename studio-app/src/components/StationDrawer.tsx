import React, { useEffect, useMemo, useState } from 'react';
import { Check, Compass, Radio, RotateCcw, X } from 'lucide-react';
import type { StationCapabilities } from '@/course/curriculum';
import type { StationTab, StudioState } from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';
import {
  ANTENNA_CATALOG,
  COAX_CATALOG,
  LOCATION_PROFILES,
  calcAntennaDimensions,
  calcAntennaFreqMismatchDb,
  calcPolarizationLossDb,
  evaluateAntennaSystem,
  formatLengthMeters,
} from '@/rf/antennaPhysics';
import type {
  AntennaDef,
  AntennaId,
  BandplanPack,
  CoaxId,
  DemodMode,
  LocationId,
  PolarizationType,
  ResolvedBand,
} from '@/rf/types';
import { DspXrayPanel } from './learning/DspXrayPanel';

interface StationDrawerProps {
  open: boolean;
  activeTab: StationTab;
  onChangeTab: (tab: StationTab) => void;
  onClose: () => void;
  onRerunSetup: () => void;
  state: StudioState;
  frequencyHz: number;
  activeBand: ResolvedBand | null;
  regionPacks: BandplanPack[];
  activeRegionId: string;
  onSelectRegion: (regionId: string) => void;
  capabilities: StationCapabilities;
  onChangeCapabilities: (caps: StationCapabilities) => void;
  onTuneFreq: (freqHz: number, mode?: DemodMode, bwHz?: number) => void;
  onSelectAntenna: (id: AntennaId, defaultPol: PolarizationType) => void;
  onSetPolarization: (pol: PolarizationType) => void;
  onSetLocation: (loc: LocationId, defaultHeightM: number) => void;
  onSetHeight: (h: number) => void;
  onSetCoax: (coaxId: CoaxId, lengthM: number) => void;
}

const DEMO_FREQS = [
  { label: '7.100 MHz (40m)', hz: 7_100_000 },
  { label: '98.0 MHz (FM)', hz: 98_000_000 },
  { label: '145.800 MHz (ISS)', hz: 145_800_000 },
  { label: '446.094 MHz (PMR)', hz: 446_093_750 },
  { label: '869.525 MHz (LoRa)', hz: 869_525_000 },
  { label: '1090 MHz (ADS-B)', hz: 1_090_000_000 },
];

const RadiationPatternSvg: React.FC<{ type: AntennaDef['patternType']; active: boolean }> = ({
  type,
  active,
}) => {
  const stroke = active ? 'var(--accent)' : 'var(--ink-muted)';
  const fill = active ? 'var(--accent-soft)' : 'var(--bg-well)';
  return (
    <svg viewBox="0 0 80 60" className="h-10 w-12 shrink-0">
      <line x1="40" y1="4" x2="40" y2="56" stroke="var(--border-subtle)" strokeDasharray="2 2" />
      <line x1="6" y1="30" x2="74" y2="30" stroke="var(--border-subtle)" strokeDasharray="2 2" />
      {type === 'omni-donut' && (
        <>
          <ellipse cx="24" cy="30" rx="14" ry="15" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <ellipse cx="56" cy="30" rx="14" ry="15" fill={fill} stroke={stroke} strokeWidth="1.4" />
        </>
      )}
      {type === 'figure-eight' && (
        <>
          <ellipse cx="40" cy="17" rx="11" ry="12" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <ellipse cx="40" cy="43" rx="11" ry="12" fill={fill} stroke={stroke} strokeWidth="1.4" />
        </>
      )}
      {type === 'directional-beam' && (
        <>
          <path
            d="M 38 30 C 48 12, 74 16, 74 30 C 74 44, 48 48, 38 30 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.4"
          />
          <ellipse cx="30" cy="30" rx="6" ry="5" fill={fill} stroke={stroke} strokeWidth="1" />
        </>
      )}
      {type === 'hemispherical-rhcp' && (
        <path
          d="M 10 38 C 10 10, 70 10, 70 38 C 60 44, 20 44, 10 38 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
        />
      )}
      {type === 'wideband-cone' && (
        <path
          d="M 12 24 C 18 14, 62 14, 68 24 C 66 38, 52 44, 40 34 C 28 44, 14 38, 12 24 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.4"
        />
      )}
      {type === 'high-gain-horizon' && (
        <>
          <ellipse cx="20" cy="30" rx="18" ry="6" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <ellipse cx="60" cy="30" rx="18" ry="6" fill={fill} stroke={stroke} strokeWidth="1.4" />
        </>
      )}
    </svg>
  );
};

export const StationDrawer: React.FC<StationDrawerProps> = ({
  open,
  activeTab,
  onChangeTab,
  onClose,
  onRerunSetup,
  state,
  frequencyHz,
  activeBand,
  regionPacks,
  activeRegionId,
  onSelectRegion,
  capabilities,
  onChangeCapabilities,
  onTuneFreq,
  onSelectAntenna,
  onSetPolarization,
  onSetLocation,
  onSetHeight,
  onSetCoax,
}) => {
  const { t } = useI18n();
  const [tiltDeg, setTiltDeg] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const dims = useMemo(() => calcAntennaDimensions(frequencyHz), [frequencyHz]);
  const txPol: PolarizationType = activeBand?.rfProfile.polarization ?? 'vertical';
  const polLossDb = useMemo(
    () => calcPolarizationLossDb(txPol, state.rxPolarization, tiltDeg),
    [state.rxPolarization, tiltDeg, txPol]
  );

  const sysEval = useMemo(
    () =>
      evaluateAntennaSystem({
        freqHz: frequencyHz,
        txPolarization: txPol,
        antennaId: state.antennaId,
        rxPolarization: state.rxPolarization,
        locationId: state.locationId,
        antennaHeightM: state.antennaHeightM,
        coaxId: state.coaxId,
        coaxLengthM: state.coaxLengthM,
      }),
    [
      frequencyHz,
      state.antennaHeightM,
      state.antennaId,
      state.coaxId,
      state.coaxLengthM,
      state.locationId,
      state.rxPolarization,
      txPol,
    ]
  );

  if (!open) return null;

  const humanScaleText = (() => {
    const q = dims.quarterWaveMonopoleM;
    if (q >= 15) return t.antennaLab.humanComparisons.huge(q.toFixed(1));
    if (q >= 2.0) return t.antennaLab.humanComparisons.mast(q.toFixed(2));
    if (q >= 0.45) return t.antennaLab.humanComparisons.arm((q * 100).toFixed(1));
    if (q >= 0.12) return t.antennaLab.humanComparisons.pencil((q * 100).toFixed(1));
    return t.antennaLab.humanComparisons.finger((q * 100).toFixed(1));
  })();

  const tabs: Array<{ id: StationTab; label: string }> = [
    { id: 'polarization', label: t.station.tabs.polarization },
    { id: 'catalog', label: t.station.tabs.catalog },
    { id: 'wavelength', label: t.station.tabs.wavelength },
    { id: 'dsp', label: t.station.tabs.dsp },
  ];

  const polOptions: Array<{ id: PolarizationType; label: string }> = [
    { id: 'vertical', label: t.inspector.polarization.vertical },
    { id: 'horizontal', label: t.inspector.polarization.horizontal },
    { id: 'rhcp', label: t.inspector.polarization.rhcp },
    { id: 'lhcp', label: t.inspector.polarization.lhcp },
    { id: 'mixed', label: t.inspector.polarization.mixed },
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/45" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-[460px] flex-col border-l border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-4 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-[var(--accent)]" />
              <h2 className="text-xs font-semibold text-[var(--ink-primary)]">{t.station.title}</h2>
              <span className="font-mono-tabular rounded bg-[var(--bg-well)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                {(frequencyHz / 1e6).toFixed(3)} MHz
              </span>
            </div>
            <p className="mt-0.5 truncate text-[10px] text-[var(--ink-muted)]">{t.station.subtitle}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRerunSetup}
              className="flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 text-[10px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              title={t.station.rerunSetup}
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">{t.station.rerunSetup}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              title={t.common.close}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Region 1-click Switcher + Capabilities */}
        <div className="space-y-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              <Compass className="h-3 w-3" />
              {t.station.regionLabel}
            </span>
            <div className="flex flex-wrap justify-end gap-1">
              {regionPacks.map((pack) => {
                const active = pack.id === activeRegionId;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => onSelectRegion(pack.id)}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition ${
                      active
                        ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                    title={pack.name}
                  >
                    {pack.code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.station.capabilitiesLabel}
            </span>
            <div className="flex flex-wrap justify-end gap-1">
              {(
                [
                  { key: 'hasHf', label: t.station.capHf },
                  { key: 'hasOutdoorAccess', label: t.station.capOutdoor },
                  { key: 'nearCoast', label: t.station.capCoast },
                ] as const
              ).map((c) => {
                const on = capabilities[c.key];
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() =>
                      onChangeCapabilities({ ...capabilities, [c.key]: !capabilities[c.key] })
                    }
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition ${
                      on
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {on ? '✓ ' : ''}
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live 4-Metric RF Link Budget Strip */}
        <div className="grid grid-cols-4 divide-x divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-center text-[10px]">
          <div className="px-2 py-1.5">
            <div className="text-[var(--ink-muted)]">{t.station.quarterWave}</div>
            <div className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
              {formatLengthMeters(dims.quarterWaveMonopoleM)}
            </div>
          </div>
          <div className="px-2 py-1.5">
            <div className="text-[var(--ink-muted)]">{t.station.polLoss}</div>
            <div
              className={`font-mono-tabular font-semibold ${
                polLossDb <= -6 ? 'text-[var(--warn-fg)]' : 'text-[var(--success-fg)]'
              }`}
            >
              {polLossDb} dB
            </div>
          </div>
          <div className="px-2 py-1.5">
            <div className="text-[var(--ink-muted)]">{t.station.coaxLoss}</div>
            <div className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
              -{sysEval.coaxLossDb} dB
            </div>
          </div>
          <div className="px-2 py-1.5">
            <div className="text-[var(--ink-muted)]">{t.station.netLink}</div>
            <div className="font-mono-tabular font-semibold text-[var(--accent)]">
              {sysEval.netSnrDeltaDb >= 0 ? '+' : ''}
              {sysEval.netSnrDeltaDb} dB
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-4 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1 text-[11px]">
          {tabs.map((tb) => {
            const active = activeTab === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => onChangeTab(tb.id)}
                className={`rounded py-1 font-medium transition ${
                  active
                    ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tb.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">
          {activeTab === 'polarization' && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  <span>{t.inspector.antennaAndPol}</span>
                  <span
                    className={`font-mono-tabular ${
                      polLossDb <= -6 ? 'text-[var(--warn-fg)]' : 'text-[var(--success-fg)]'
                    }`}
                  >
                    TX: {txPol.toUpperCase()} · {polLossDb} dB
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {polOptions.map((pol) => {
                    const active = state.rxPolarization === pol.id;
                    return (
                      <button
                        key={pol.id}
                        type="button"
                        onClick={() => onSetPolarization(pol.id)}
                        className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-[11px] transition ${
                          active
                            ? 'border-[var(--active-bg)] bg-[var(--active-bg)] font-medium text-[var(--active-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <span>{pol.label}</span>
                        {pol.id === txPol && <span className="text-[9px] opacity-75">TX</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--ink-secondary)]">{t.antennaLab.tilt}</span>
                    <span className="font-mono-tabular">{tiltDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={tiltDeg}
                    onChange={(e) => setTiltDeg(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t.antennaLab.locTitle}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {LOCATION_PROFILES.map((loc) => {
                    const active = state.locationId === loc.id;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => onSetLocation(loc.id, loc.defaultHeightM)}
                        className={`rounded border px-2.5 py-1.5 text-left text-[11px] transition ${
                          active
                            ? 'border-[var(--active-bg)] bg-[var(--active-bg)] font-medium text-[var(--active-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div>{t.antennaLab.locations[loc.id] ?? loc.shortName}</div>
                        <div className="font-mono-tabular text-[10px] opacity-75">
                          {t.antennaLab.wallLabel} {loc.wallAttenuationDb} dB · {t.antennaLab.qrmLabel} +{loc.qrmNoiseDb} dB
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--ink-secondary)]">{t.antennaLab.heightLabel}</span>
                    <span className="font-mono-tabular">
                      {state.antennaHeightM} m · {t.antennaLab.groundLabel} {sysEval.horizonOwnKm} km · {t.antennaLab.aircraftLabel} {sysEval.horizonAircraftKm} km
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={35}
                    step={1}
                    value={state.antennaHeightM}
                    onChange={(e) => onSetHeight(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t.antennaLab.coaxLabel}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {COAX_CATALOG.map((cx) => {
                    const active = state.coaxId === cx.id;
                    return (
                      <button
                        key={cx.id}
                        type="button"
                        onClick={() => onSetCoax(cx.id, state.coaxLengthM)}
                        className={`rounded border px-2 py-1.5 text-left text-[11px] transition ${
                          active
                            ? 'border-[var(--active-bg)] bg-[var(--active-bg)] font-medium text-[var(--active-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div>{cx.id.toUpperCase()}</div>
                        <div className="font-mono-tabular text-[10px] opacity-75">
                          {cx.lossDbPer10mAt100MHz} dB/10m
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--ink-secondary)]">{t.antennaLab.coaxLabel} (m)</span>
                    <span className="font-mono-tabular">{state.coaxLengthM} m</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={25}
                    step={1}
                    value={state.coaxLengthM}
                    onChange={(e) => onSetCoax(state.coaxId, Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === 'catalog' && (
            <div className="space-y-2">
              {ANTENNA_CATALOG.map((ant) => {
                const active = state.antennaId === ant.id;
                const copy = t.antennaLab.antennas[ant.id];
                const mismatchDb = calcAntennaFreqMismatchDb(ant, frequencyHz);
                const inSweetSpot =
                  frequencyHz >= ant.sweetSpotMinHz && frequencyHz <= ant.sweetSpotMaxHz;
                return (
                  <button
                    key={ant.id}
                    type="button"
                    onClick={() => onSelectAntenna(ant.id, ant.nativePolarization)}
                    className={`flex w-full items-start gap-3 rounded border p-2.5 text-left transition ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--bg-well)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <RadiationPatternSvg type={ant.patternType} active={active} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ink-primary)] truncate">
                          {copy?.shortName ?? ant.shortName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`font-mono-tabular rounded px-1.5 py-0.5 text-[10px] ${
                              inSweetSpot
                                ? 'bg-[var(--success-bg)] text-[var(--success-fg)]'
                                : 'bg-[var(--bg-panel)] text-[var(--ink-secondary)]'
                            }`}
                          >
                            {mismatchDb >= 0 ? '+' : ''}
                            {mismatchDb} dBi
                          </span>
                          {active && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                        </div>
                      </div>
                      <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                        {copy?.summary ?? ant.summary}
                      </p>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {ant.nativePolarization.toUpperCase()} · {(ant.minFreqHz / 1e6).toFixed(1)}–
                        {(ant.maxFreqHz / 1e6).toFixed(0)} MHz
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'wavelength' && (
            <div className="space-y-3">
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  λ = c / f ({(frequencyHz / 1e6).toFixed(4)} MHz)
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">λ (Full)</div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--ink-primary)]">
                      {formatLengthMeters(dims.wavelengthM)}
                    </div>
                  </div>
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2">
                    <div className="text-[10px] text-[var(--ink-muted)]">λ/2 Dipole</div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--ink-primary)]">
                      {formatLengthMeters(dims.halfWaveDipoleM)}
                    </div>
                  </div>
                  <div className="rounded border border-[var(--accent)] bg-[var(--bg-panel)] p-2">
                    <div className="text-[10px] text-[var(--accent-ink)]">λ/4 Whip</div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--accent)]">
                      {formatLengthMeters(dims.quarterWaveMonopoleM)}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {humanScaleText}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t.antennaLab.physicalScale}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_FREQS.map((df) => (
                    <button
                      key={df.hz}
                      type="button"
                      onClick={() => onTuneFreq(df.hz)}
                      className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2.5 py-1.5 text-[11px] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    >
                      <span>{df.label}</span>
                      <span className="font-mono-tabular text-[10px] text-[var(--accent)]">
                        {formatLengthMeters(calcAntennaDimensions(df.hz).quarterWaveMonopoleM)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dsp' && <DspXrayPanel state={state} />}
        </div>
      </aside>
    </div>
  );
};
