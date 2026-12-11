import React, { useMemo, useState } from 'react';
import { Activity, Check } from 'lucide-react';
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
import { RadioQuests } from './RadioQuests';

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

type BenchTopic = 'wavelength' | 'polarization' | 'catalog' | 'dsp' | 'quests';

const TOPICS: Array<{ id: BenchTopic; label: string }> = [
  { id: 'wavelength', label: 'Longitud de Onda (λ)' },
  { id: 'polarization', label: 'Polarización y Ubicación' },
  { id: 'catalog', label: 'Catálogo de Antenas (9)' },
  { id: 'dsp', label: 'Pipeline DSP' },
  { id: 'quests', label: 'Misiones Prácticas' },
];

const DEMO_FREQS = [
  { label: '7.100 MHz (40m)', hz: 7_100_000 },
  { label: '98.0 MHz (FM)', hz: 98_000_000 },
  { label: '145.800 MHz (2m)', hz: 145_800_000 },
  { label: '446.094 MHz (PMR)', hz: 446_093_750 },
  { label: '869.525 MHz (LoRa)', hz: 869_525_000 },
  { label: '1090 MHz (ADS-B)', hz: 1_090_000_000 },
];

const RadiationPatternSvg: React.FC<{ type: AntennaDef['patternType']; active: boolean }> = ({ type, active }) => {
  const stroke = active ? '#3B9EFF' : '#6E7685';
  const fill = active ? 'rgba(59,158,255,0.16)' : 'rgba(148,163,184,0.08)';
  return (
    <svg viewBox="0 0 80 60" className="h-11 w-14 shrink-0">
      <line x1="40" y1="4" x2="40" y2="56" stroke="rgba(148,163,184,0.18)" strokeDasharray="2 2" />
      <line x1="6" y1="30" x2="74" y2="30" stroke="rgba(148,163,184,0.18)" strokeDasharray="2 2" />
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
          <path d="M 38 30 C 48 12, 74 16, 74 30 C 74 44, 48 48, 38 30 Z" fill={fill} stroke={stroke} strokeWidth="1.4" />
          <ellipse cx="30" cy="30" rx="6" ry="5" fill={fill} stroke={stroke} strokeWidth="1" />
        </>
      )}
      {type === 'hemispherical-rhcp' && (
        <path d="M 10 38 C 10 10, 70 10, 70 38 C 60 44, 20 44, 10 38 Z" fill={fill} stroke={stroke} strokeWidth="1.4" />
      )}
      {type === 'wideband-cone' && (
        <path d="M 12 24 C 18 14, 62 14, 68 24 C 66 38, 52 44, 40 34 C 28 44, 14 38, 12 24 Z" fill={fill} stroke={stroke} strokeWidth="1.4" />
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
  const [topic, setTopic] = useState<BenchTopic>('wavelength');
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

  const currentTopicLabel = TOPICS.find((t) => t.id === topic)?.label ?? '';

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-[#090A0D]">
      {/* Left 212px Topic & Live Summary Rail */}
      <aside className="flex w-52 shrink-0 flex-col justify-between border-r border-[#23262F] bg-[#111216] p-2.5 overflow-y-auto">
        <div>
          <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#5E6472]">
            Laboratorio RF
          </div>
          <nav className="space-y-0.5">
            {TOPICS.map((t) => {
              const active = topic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopic(t.id)}
                  className={`flex w-full items-center rounded px-2 py-1.5 text-left text-xs transition ${
                    active
                      ? 'bg-[#20232C] font-medium text-[#F1F3F5] border-l-2 border-[#3B9EFF]'
                      : 'text-[#969CA8] hover:bg-[#171920] hover:text-[#E2E8F0] border-l-2 border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Clean Live Physics Summary */}
        <div className="mt-4 divide-y divide-[#23262F] rounded border border-[#23262F] bg-[#0D0E12] text-[11px]">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[#6E7685]">Enlace</span>
            <span className="font-mono-tabular font-semibold text-[#F1F3F5]">{sysEval.score}/100</span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[#6E7685]">Balance neto</span>
            <span className="font-mono-tabular text-[#7CC4FF]">
              {sysEval.netSnrDeltaDb >= 0 ? '+' : ''}
              {sysEval.netSnrDeltaDb} dB
            </span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[#6E7685]">Horizonte</span>
            <span className="font-mono-tabular text-[#CBD2DC]">{sysEval.horizonOwnKm} km</span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span className="text-[#6E7685]">λ actual</span>
            <span className="font-mono-tabular text-[#CBD2DC]">{formatLengthMeters(dims.wavelengthM)}</span>
          </div>
        </div>
      </aside>

      {/* Main Bench Area */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        {/* 40px Subheader */}
        <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[#23262F] bg-[#111216] px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="truncate text-xs font-semibold text-[#F1F3F5]">{currentTopicLabel}</h2>
            <span className="font-mono-tabular text-[11px] text-[#7B8393]">
              {(frequencyHz / 1e6).toFixed(3)} MHz · λ = {formatLengthMeters(dims.wavelengthM)}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSpectrumStrip}
            className={`flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-medium transition ${
              showSpectrumStrip
                ? 'border-[#3B9EFF]/50 bg-[#3B9EFF]/15 text-[#7CC4FF]'
                : 'border-[#23262F] bg-[#171920] text-[#969CA8] hover:text-white'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>Espectro</span>
          </button>
        </div>

        {/* Topic Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {topic === 'wavelength' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {DEMO_FREQS.map((df) => (
                  <button
                    key={df.hz}
                    type="button"
                    onClick={() => onTuneFreq(df.hz)}
                    className={`h-7 rounded border px-2.5 text-xs font-medium transition ${
                      Math.abs(frequencyHz - df.hz) < 10_000
                        ? 'border-[#3B9EFF]/60 bg-[#3B9EFF]/15 text-[#7CC4FF]'
                        : 'border-[#23262F] bg-[#111216] text-[#969CA8] hover:text-white'
                    }`}
                  >
                    {df.label}
                  </button>
                ))}
              </div>

              <div className="grid divide-y sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x divide-[#23262F] rounded-lg border border-[#23262F] bg-[#111216]">
                <div className="p-4">
                  <div className="text-[11px] text-[#8C93A0]">Longitud de onda (λ = c / f)</div>
                  <div className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#F1F3F5]">
                    {formatLengthMeters(dims.wavelengthM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#5E6472]">c = 299.792.458 m/s</div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-[#8C93A0]">Monopolo Vertical λ/4</div>
                  <div className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#7CC4FF]">
                    {formatLengthMeters(dims.quarterWaveMonopoleM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#5E6472]">Factor de velocidad 0.95</div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-[#8C93A0]">Dipolo Resonante λ/2</div>
                  <div className="font-mono-tabular mt-1.5 text-2xl font-semibold text-[#F1F3F5]">
                    {formatLengthMeters(dims.halfWaveDipoleM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#5E6472]">
                    2 brazos de {formatLengthMeters(dims.dipoleArmM)}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-[#8C93A0]">Elementos Yagi-Uda</div>
                  <div className="font-mono-tabular mt-1.5 text-base font-semibold text-[#F1F3F5]">
                    R: {formatLengthMeters(dims.yagiReflectorM)}
                    <br />
                    D: {formatLengthMeters(dims.yagiDirectorM)}
                  </div>
                  <div className="mt-1 text-[11px] text-[#5E6472]">Reflector / Director</div>
                </div>
              </div>

              <div className="rounded-lg border border-[#23262F] bg-[#111216] p-3.5 text-xs text-[#CBD2DC]">
                <span className="font-semibold text-[#F1F3F5]">Escala física: </span>
                {dims.humanComparison}
              </div>
            </div>
          )}

          {topic === 'polarization' && (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Polarization Panel */}
              <div className="rounded-lg border border-[#23262F] bg-[#111216] p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#CBD2DC]">
                    Polarización Electromagnética
                  </h3>
                  <p className="mt-1 text-xs text-[#8C93A0]">
                    Cruzar polarización lineal (H vs V) u circular opuesta (RHCP vs LHCP) atenúa hasta -20 dB.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 items-center rounded border border-[#23262F] bg-[#090A0D] p-3">
                  <svg viewBox="0 0 180 120" className="h-28 w-full">
                    <circle cx="90" cy="60" r="46" fill="none" stroke="rgba(148,163,184,0.16)" strokeDasharray="3 3" />
                    {txPol === 'vertical' || txPol === 'mixed' ? (
                      <line x1="90" y1="14" x2="90" y2="106" stroke="#8C93A0" strokeWidth="2.5" strokeLinecap="round" />
                    ) : txPol === 'horizontal' ? (
                      <line x1="44" y1="60" x2="136" y2="60" stroke="#8C93A0" strokeWidth="2.5" strokeLinecap="round" />
                    ) : (
                      <circle cx="90" cy="60" r="34" fill="none" stroke="#8C93A0" strokeWidth="2" strokeDasharray="5 4" />
                    )}

                    {rxPolarization === 'rhcp' || rxPolarization === 'lhcp' ? (
                      <circle cx="90" cy="60" r="24" fill="none" stroke="#3B9EFF" strokeWidth="2.5" />
                    ) : (
                      <g transform={`rotate(${(rxPolarization === 'horizontal' ? 90 : 0) + tiltDeg} 90 60)`}>
                        <line x1="90" y1="20" x2="90" y2="100" stroke="#3B9EFF" strokeWidth="3.5" strokeLinecap="round" />
                        <circle cx="90" cy="60" r="4" fill="#F1F3F5" />
                      </g>
                    )}
                    <text x="8" y="16" fill="#8C93A0" fontSize="9">
                      TX: {txPol.toUpperCase()}
                    </text>
                    <text x="8" y="112" fill="#3B9EFF" fontSize="9">
                      RX: {rxPolarization.toUpperCase()}
                    </text>
                  </svg>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-[#6E7685]">Señal ({activeBand?.shortLabel ?? 'Banda'})</div>
                      <div className="font-semibold text-[#F1F3F5]">{txPol.toUpperCase()}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-1">
                      {(['vertical', 'horizontal', 'rhcp', 'lhcp'] as const).map((pol) => (
                        <button
                          key={pol}
                          type="button"
                          onClick={() => onSetPolarization(pol)}
                          className={`h-6 rounded border text-[10px] font-semibold uppercase transition ${
                            rxPolarization === pol
                              ? 'border-[#3B9EFF]/60 bg-[#3B9EFF]/18 text-[#7CC4FF]'
                              : 'border-[#23262F] bg-[#171920] text-[#8C93A0] hover:text-white'
                          }`}
                        >
                          {pol}
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] text-[#8C93A0]">
                        <span>Inclinación</span>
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

                    <div className="font-mono-tabular text-xs font-semibold text-[#F1F3F5]">
                      Pérdida: <span className={polLossDb <= -12 ? 'text-rose-400' : 'text-[#7CC4FF]'}>{polLossDb} dB</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Location, Height, Horizon & Coax Panel */}
              <div className="rounded-lg border border-[#23262F] bg-[#111216] p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#CBD2DC]">
                    Ubicación, Altura & Cable Coaxial
                  </h3>
                  <p className="mt-1 text-xs text-[#8C93A0]">
                    Horizonte radioeléctrico <code className="text-[#CBD2DC]">d ≈ 4.12·√h</code> y atenuación de muros/QRM.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {LOCATION_PROFILES.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => onSetLocation(loc.id, loc.defaultHeightM)}
                      className={`rounded border p-2 text-left transition ${
                        locationId === loc.id
                          ? 'border-[#3B9EFF]/60 bg-[#3B9EFF]/15 text-[#F1F3F5]'
                          : 'border-[#23262F] bg-[#090A0D] text-[#8C93A0] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-medium">{loc.shortName}</div>
                      <div className="font-mono-tabular mt-0.5 text-[10px] text-[#6E7685]">
                        Muro -{loc.wallAttenuationDb} dB · QRM +{loc.qrmNoiseDb} dB
                      </div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded border border-[#23262F] bg-[#090A0D] p-2.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#8C93A0]">Altura (h)</span>
                      <span className="font-mono-tabular font-semibold text-[#F1F3F5]">{antennaHeightM} m</span>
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
                    <div className="font-mono-tabular mt-1 text-[10px] text-[#8C93A0]">
                      Suelo {sysEval.horizonOwnKm} km · Avión {sysEval.horizonAircraftKm} km
                    </div>
                  </div>

                  <div className="rounded border border-[#23262F] bg-[#090A0D] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#8C93A0]">Coaxial</span>
                      <select
                        value={coaxId}
                        onChange={(e) => onSetCoax(e.target.value as CoaxId, coaxLengthM)}
                        className="h-5 rounded border border-[#23262F] bg-[#171920] px-1 text-[10px] text-[#F1F3F5]"
                      >
                        {COAX_CATALOG.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.id.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-between font-mono-tabular text-[10px] text-[#8C93A0]">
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

                <div className="flex items-center justify-between rounded border border-[#23262F] bg-[#090A0D] px-3 py-2 text-xs">
                  <span className="text-[#CBD2DC]">{sysEval.verdict}</span>
                  <span className="font-mono-tabular font-semibold text-[#7CC4FF]">{sysEval.score}/100</span>
                </div>
              </div>
            </div>
          )}

          {topic === 'catalog' && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {ANTENNA_CATALOG.map((ant) => {
                const selected = ant.id === antennaId;
                const effDb = calcAntennaFreqMismatchDb(ant, frequencyHz);
                const isRecommendedByBand = activeBand?.rfProfile.recommendedAntennas.includes(ant.id) ?? false;

                return (
                  <button
                    key={ant.id}
                    type="button"
                    onClick={() => onSelectAntenna(ant.id, ant.nativePolarization)}
                    className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#3B9EFF]/70 bg-[#171B24]'
                        : 'border-[#23262F] bg-[#111216] hover:bg-[#161820]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#F1F3F5]">{ant.shortName}</span>
                            {selected && <Check className="h-3.5 w-3.5 text-[#3B9EFF]" />}
                            {isRecommendedByBand && (
                              <span className="rounded bg-[#20232C] px-1.5 py-0.5 text-[9px] font-medium text-[#7CC4FF]">
                                Ideal banda
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tabular mt-0.5 text-[10px] text-[#8C93A0]">
                            {ant.nativePolarization.toUpperCase()} · {ant.gainDbi} dBi · {effDb >= 0 ? '+' : ''}
                            {effDb} dB aquí
                          </div>
                        </div>
                        <RadiationPatternSvg type={ant.patternType} active={selected} />
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-[#CBD2DC]">{ant.summary}</p>
                    </div>

                    <div className="mt-2.5 border-t border-[#23262F] pt-2 text-[10px] text-[#8C93A0] space-y-0.5">
                      <div>
                        <strong className="text-[#CBD2DC]">Uso:</strong> {ant.bestFor}
                      </div>
                      <div>
                        <strong className="text-[#969CA8]">Límite:</strong> {ant.limitation}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {topic === 'dsp' && <DspXrayPanel state={state} />}

          {topic === 'quests' && <RadioQuests state={state} onQuickJump={onTuneFreq} />}
        </div>
      </div>
    </div>
  );
};
