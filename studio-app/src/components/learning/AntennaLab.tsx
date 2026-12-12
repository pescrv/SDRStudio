import React, { useMemo, useState } from 'react';
import { Activity, Check } from 'lucide-react';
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
  CoaxId,
  DemodMode,
  LocationId,
  PolarizationType,
  ResolvedBand,
} from '@/rf/types';
import type { StudioState } from '@/engine/types';
import { DspXrayPanel } from './DspXrayPanel';

interface AntennaLabProps {
  state: StudioState;
  frequencyHz: number;
  activeBand: ResolvedBand | null;
  antennaId: AntennaId;
  rxPolarization: PolarizationType;
  locationId: LocationId;
  antennaHeightM: number;
  coaxId: CoaxId;
  coaxLengthM: number;
  showSpectrumStrip: boolean;
  onToggleSpectrumStrip: () => void;
  onTuneFreq: (freqHz: number, mode?: DemodMode, bwHz?: number) => void;
  onSelectAntenna: (id: AntennaId, defaultPol: PolarizationType) => void;
  onSetPolarization: (pol: PolarizationType) => void;
  onSetLocation: (loc: LocationId, defaultHeightM: number) => void;
  onSetHeight: (h: number) => void;
  onSetCoax: (coaxId: CoaxId, lengthM: number) => void;
}

type BenchTopic = 'wavelength' | 'polarization' | 'catalog' | 'dsp';

const DEMO_FREQS = [
  { label: '7.100 MHz (40m)', hz: 7_100_000 },
  { label: '98.0 MHz (FM)', hz: 98_000_000 },
  { label: '145.800 MHz (2m)', hz: 145_800_000 },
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
    <svg viewBox="0 0 80 60" className="h-11 w-14 shrink-0">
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

export const AntennaLab: React.FC<AntennaLabProps> = ({
  state,
  frequencyHz,
  activeBand,
  antennaId,
  rxPolarization,
  locationId,
  antennaHeightM,
  coaxId,
  coaxLengthM,
  showSpectrumStrip,
  onToggleSpectrumStrip,
  onTuneFreq,
  onSelectAntenna,
  onSetPolarization,
  onSetLocation,
  onSetHeight,
  onSetCoax,
}) => {
  const { locale, t } = useI18n();
  const [topic, setTopic] = useState<BenchTopic>('polarization');
  const [tiltDeg, setTiltDeg] = useState(0);

  const dims = useMemo(() => calcAntennaDimensions(frequencyHz), [frequencyHz]);
  const txPol: PolarizationType = activeBand?.rfProfile.polarization ?? 'vertical';

  const polLossDb = useMemo(
    () => calcPolarizationLossDb(txPol, rxPolarization, tiltDeg),
    [rxPolarization, tiltDeg, txPol]
  );

  const sysEval = useMemo(
    () =>
      evaluateAntennaSystem({
        freqHz: frequencyHz,
        txPolarization: txPol,
        antennaId,
        rxPolarization,
        locationId,
        antennaHeightM,
        coaxId,
        coaxLengthM,
      }),
    [antennaHeightM, antennaId, coaxId, coaxLengthM, frequencyHz, locationId, rxPolarization, txPol]
  );

  const humanScaleText = useMemo(() => {
    const q = dims.quarterWaveMonopoleM;
    if (q >= 15) return t.antennaLab.humanComparisons.huge(q.toFixed(1));
    if (q >= 2.0) return t.antennaLab.humanComparisons.mast(q.toFixed(2));
    if (q >= 0.45) return t.antennaLab.humanComparisons.arm((q * 100).toFixed(1));
    if (q >= 0.12) return t.antennaLab.humanComparisons.pencil((q * 100).toFixed(1));
    return t.antennaLab.humanComparisons.finger((q * 100).toFixed(1));
  }, [dims.quarterWaveMonopoleM, t]);

  const verdictText =
    sysEval.score >= 82
      ? t.antennaLab.verdictOptimal
      : sysEval.score >= 55
        ? t.antennaLab.verdictGood
        : t.antennaLab.verdictPoor;

  const topics: Array<{ id: BenchTopic; label: string }> = [
    { id: 'wavelength', label: t.antennaLab.topics.wavelength },
    { id: 'polarization', label: t.antennaLab.topics.polarization },
    { id: 'catalog', label: t.antennaLab.topics.catalog },
    { id: 'dsp', label: t.antennaLab.topics.dsp },
  ];

  const currentTopicLabel = topics.find((x) => x.id === topic)?.label ?? '';

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-[var(--bg-chassis)]">
      {/* Left Topic & Live Physics Rail */}
      <aside className="flex w-52 shrink-0 flex-col justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 overflow-y-auto">
        <div>
          <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            {t.antennaLab.railTitle}
          </div>
          <nav className="space-y-0.5">
            {topics.map((tp) => {
              const active = topic === tp.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => setTopic(tp.id)}
                  className={`flex w-full items-center rounded px-2 py-1.5 text-left text-xs transition ${
                    active
                      ? 'bg-[var(--bg-well)] font-semibold text-[var(--ink-primary)] border-l-2 border-[var(--accent)]'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-chassis)] hover:text-[var(--ink-primary)] border-l-2 border-transparent'
                  }`}
                >
                  {tp.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Clean Live Physics Summary */}
        <div className="mt-4 divide-y divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[11px]">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[var(--ink-muted)]">{t.antennaLab.metrics.linkScore}</span>
            <span className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
              {sysEval.score}/100
            </span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[var(--ink-muted)]">{t.antennaLab.metrics.netBalance}</span>
            <span className="font-mono-tabular font-medium text-[var(--accent)]">
              {sysEval.netSnrDeltaDb >= 0 ? '+' : ''}
              {sysEval.netSnrDeltaDb} dB
            </span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[var(--ink-muted)]">{t.antennaLab.metrics.horizon}</span>
            <span className="font-mono-tabular text-[var(--ink-primary)]">
              {sysEval.horizonOwnKm} km
            </span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[var(--ink-muted)]">{t.antennaLab.metrics.currentLambda}</span>
            <span className="font-mono-tabular text-[var(--ink-primary)]">
              {formatLengthMeters(dims.wavelengthM)}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Engineering Bench Area */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        {/* 40px Subheader */}
        <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="truncate text-xs font-semibold text-[var(--ink-primary)]">
              {currentTopicLabel}
            </h2>
            <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
              {(frequencyHz / 1e6).toFixed(3)} MHz · λ = {formatLengthMeters(dims.wavelengthM)}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSpectrumStrip}
            className={`flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-medium transition ${
              showSpectrumStrip
                ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>{t.antennaLab.spectrumBtn}</span>
          </button>
        </div>

        {/* Topic Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {topic === 'wavelength' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {DEMO_FREQS.map((df) => {
                  const active = Math.abs(frequencyHz - df.hz) < 10_000;
                  return (
                    <button
                      key={df.hz}
                      type="button"
                      onClick={() => onTuneFreq(df.hz)}
                      className={`h-7 rounded border px-2.5 text-xs font-medium transition ${
                        active
                          ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {df.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid divide-y sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
                <div className="p-4">
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {t.antennaLab.lambdaTitle}
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
                    {formatLengthMeters(dims.wavelengthM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    c = {locale === 'en' ? '299,792,458' : '299.792.458'} m/s
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {t.antennaLab.monopoleTitle}
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[var(--accent)]">
                    {formatLengthMeters(dims.quarterWaveMonopoleM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    {t.antennaLab.velocityFactor}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {t.antennaLab.dipoleTitle}
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[var(--ink-primary)]">
                    {formatLengthMeters(dims.halfWaveDipoleM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    {t.antennaLab.twoArmsOf} {formatLengthMeters(dims.dipoleArmM)}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-[var(--ink-secondary)]">
                    {t.antennaLab.yagiTitle}
                  </div>
                  <div className="font-mono-tabular mt-1.5 text-base font-semibold text-[var(--ink-primary)]">
                    R: {formatLengthMeters(dims.yagiReflectorM)}
                    <br />
                    D: {formatLengthMeters(dims.yagiDirectorM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    {t.antennaLab.yagiSub}
                  </div>
                </div>
              </div>

              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-xs text-[var(--ink-primary)]">
                <span className="font-semibold">{t.antennaLab.physicalScale} </span>
                <span className="text-[var(--ink-secondary)]">{humanScaleText}</span>
              </div>
            </div>
          )}

          {topic === 'polarization' && (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Polarization Panel */}
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                    {t.antennaLab.polTitle}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">{t.antennaLab.polDesc}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3">
                  {/* Recessed dark precision instrument reticle */}
                  <svg
                    viewBox="0 0 180 120"
                    className="h-28 w-full rounded border border-[var(--scope-border)] bg-[var(--scope-bg)]"
                  >
                    <circle
                      cx="90"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="rgba(161,161,170,0.22)"
                      strokeDasharray="3 3"
                    />
                    {txPol === 'vertical' || txPol === 'mixed' ? (
                      <line
                        x1="90"
                        y1="16"
                        x2="90"
                        y2="104"
                        stroke="#A1A1AA"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    ) : txPol === 'horizontal' ? (
                      <line
                        x1="46"
                        y1="60"
                        x2="134"
                        y2="60"
                        stroke="#A1A1AA"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    ) : (
                      <circle
                        cx="90"
                        cy="60"
                        r="34"
                        fill="none"
                        stroke="#A1A1AA"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                      />
                    )}

                    {rxPolarization === 'rhcp' || rxPolarization === 'lhcp' ? (
                      <circle cx="90" cy="60" r="24" fill="none" stroke="#EA580C" strokeWidth="2.5" />
                    ) : (
                      <g
                        transform={`rotate(${(rxPolarization === 'horizontal' ? 90 : 0) + tiltDeg} 90 60)`}
                      >
                        <line
                          x1="90"
                          y1="20"
                          x2="90"
                          y2="100"
                          stroke="#EA580C"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                        />
                        <circle cx="90" cy="60" r="4" fill="#F2F1EC" />
                      </g>
                    )}
                    <text x="8" y="16" fill="#A1A1AA" fontSize="9">
                      TX: {txPol.toUpperCase()}
                    </text>
                    <text x="8" y="112" fill="#FB923C" fontSize="9">
                      RX: {rxPolarization.toUpperCase()}
                    </text>
                  </svg>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                        {t.antennaLab.signalPol} ({activeBand?.shortLabel ?? 'RF'})
                      </div>
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {txPol.toUpperCase()}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1">
                      {(['vertical', 'horizontal', 'rhcp', 'lhcp'] as const).map((pol) => (
                        <button
                          key={pol}
                          type="button"
                          onClick={() => onSetPolarization(pol)}
                          className={`h-6 rounded border text-[10px] font-semibold uppercase transition ${
                            rxPolarization === pol
                              ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {pol}
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-[var(--ink-secondary)]">
                        <span>{t.antennaLab.tilt}</span>
                        <span className="font-mono-tabular">{tiltDeg}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        step={5}
                        value={tiltDeg}
                        onChange={(e) => setTiltDeg(parseInt(e.target.value, 10))}
                        className="w-full"
                      />
                    </div>

                    <div className="font-mono-tabular text-xs font-semibold text-[var(--ink-primary)]">
                      {t.antennaLab.mismatchLoss}{' '}
                      <span className={polLossDb <= -12 ? 'text-[var(--danger-fg)]' : 'text-[var(--accent)]'}>
                        {polLossDb} dB
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Location, Height, Horizon & Coax Panel */}
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                    {t.antennaLab.locTitle}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">{t.antennaLab.locDesc}</p>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {LOCATION_PROFILES.map((loc) => {
                    const selected = locationId === loc.id;
                    const locLabel = t.antennaLab.locations[loc.id] ?? loc.shortName;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => onSetLocation(loc.id, loc.defaultHeightM)}
                        className={`rounded border p-2 text-left transition ${
                          selected
                            ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="text-xs font-medium">{locLabel}</div>
                        <div
                          className={`font-mono-tabular mt-0.5 text-[10px] ${
                            selected ? 'opacity-80' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {t.antennaLab.wallLabel} -{loc.wallAttenuationDb} dB · {t.antennaLab.qrmLabel} +
                          {loc.qrmNoiseDb} dB
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-2.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--ink-secondary)]">{t.antennaLab.heightLabel}</span>
                      <span className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
                        {antennaHeightM} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={40}
                      step={1}
                      value={antennaHeightM}
                      onChange={(e) => onSetHeight(parseInt(e.target.value, 10))}
                      className="mt-1.5 w-full"
                    />
                    <div className="font-mono-tabular mt-1 text-[10px] text-[var(--ink-muted)]">
                      {t.antennaLab.groundLabel} {sysEval.horizonOwnKm} km ·{' '}
                      {t.antennaLab.aircraftLabel} {sysEval.horizonAircraftKm} km
                    </div>
                  </div>

                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--ink-secondary)]">{t.antennaLab.coaxLabel}</span>
                      <select
                        value={coaxId}
                        onChange={(e) => onSetCoax(e.target.value as CoaxId, coaxLengthM)}
                        className="h-5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1 text-[10px] text-[var(--ink-primary)]"
                      >
                        {COAX_CATALOG.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.id.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-between font-mono-tabular text-[10px] text-[var(--ink-secondary)]">
                      <span>{coaxLengthM} m</span>
                      <span>-{sysEval.coaxLossDb} dB</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      step={1}
                      value={coaxLengthM}
                      onChange={(e) => onSetCoax(coaxId, parseInt(e.target.value, 10))}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-3 py-2 text-xs">
                  <span className="text-[var(--ink-primary)]">{verdictText}</span>
                  <span className="font-mono-tabular font-semibold text-[var(--accent)]">
                    {sysEval.score}/100
                  </span>
                </div>
              </div>
            </div>
          )}

          {topic === 'catalog' && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {ANTENNA_CATALOG.map((ant) => {
                const selected = ant.id === antennaId;
                const effDb = calcAntennaFreqMismatchDb(ant, frequencyHz);
                const isRecommendedByBand =
                  activeBand?.rfProfile.recommendedAntennas.includes(ant.id) ?? false;
                const antCopy = t.antennaLab.antennas[ant.id];

                return (
                  <button
                    key={ant.id}
                    type="button"
                    onClick={() => onSelectAntenna(ant.id, ant.nativePolarization)}
                    className={`flex flex-col justify-between rounded border p-3.5 text-left transition ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--bg-panel)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[var(--ink-primary)]">
                              {antCopy?.shortName ?? ant.shortName}
                            </span>
                            {selected && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                            {isRecommendedByBand && (
                              <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--accent-ink)]">
                                {t.antennaLab.idealBand}
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tabular mt-0.5 text-[10px] text-[var(--ink-muted)]">
                            {ant.nativePolarization.toUpperCase()} · {ant.gainDbi} dBi ·{' '}
                            {effDb >= 0 ? '+' : ''}
                            {effDb} dB {t.antennaLab.hereSuffix}
                          </div>
                        </div>
                        <RadiationPatternSvg type={ant.patternType} active={selected} />
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                        {antCopy?.summary ?? ant.summary}
                      </p>
                    </div>

                    <div className="mt-2.5 border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--ink-muted)] space-y-0.5">
                      <div>
                        <strong className="text-[var(--ink-primary)]">{t.antennaLab.bestForLabel}</strong>{' '}
                        {antCopy?.bestFor ?? ant.bestFor}
                      </div>
                      <div>
                        <strong className="text-[var(--ink-secondary)]">{t.antennaLab.limitLabel}</strong>{' '}
                        {antCopy?.limitation ?? ant.limitation}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {topic === 'dsp' && <DspXrayPanel state={state} />}
        </div>
      </div>
    </div>
  );
};
