import React, { useMemo, useState } from 'react';
import {
  Antenna,
  Cable,
  CheckCircle2,
  Compass,
  MapPin,
  Radio,
  Ruler,
  Signal,
} from 'lucide-react';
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
  LocationId,
  PolarizationType,
  ResolvedBand,
} from '@/rf/types';

interface AntennaLabProps {
  frequencyHz: number;
  activeBand: ResolvedBand | null;
  antennaId: AntennaId;
  rxPolarization: PolarizationType;
  locationId: LocationId;
  antennaHeightM: number;
  coaxId: CoaxId;
  coaxLengthM: number;
  onTuneFreq: (freqHz: number) => void;
  onSelectAntenna: (id: AntennaId, defaultPol: PolarizationType) => void;
  onSetPolarization: (pol: PolarizationType) => void;
  onSetLocation: (loc: LocationId, defaultHeightM: number) => void;
  onSetHeight: (h: number) => void;
  onSetCoax: (coaxId: CoaxId, lengthM: number) => void;
}

const DEMO_FREQS = [
  { label: '7.100 MHz (40m)', hz: 7_100_000 },
  { label: '98.0 MHz (FM)', hz: 98_000_000 },
  { label: '145.800 MHz (ISS/2m)', hz: 145_800_000 },
  { label: '446.094 MHz (PMR)', hz: 446_093_750 },
  { label: '869.525 MHz (LoRa)', hz: 869_525_000 },
  { label: '1090 MHz (ADS-B)', hz: 1_090_000_000 },
];

const RadiationPatternSvg: React.FC<{ type: AntennaDef['patternType']; active: boolean }> = ({ type, active }) => {
  const stroke = active ? '#22D3EE' : '#94A3B8';
  const fill = active ? 'rgba(34,211,238,0.18)' : 'rgba(148,163,184,0.1)';
  return (
    <svg viewBox="0 0 80 60" className="h-12 w-16 shrink-0">
      <line x1="40" y1="4" x2="40" y2="56" stroke="rgba(148,163,184,0.2)" strokeDasharray="2 2" />
      <line x1="6" y1="30" x2="74" y2="30" stroke="rgba(148,163,184,0.2)" strokeDasharray="2 2" />
      {type === 'omni-donut' && (
        <>
          <ellipse cx="24" cy="30" rx="14" ry="15" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <ellipse cx="56" cy="30" rx="14" ry="15" fill={fill} stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {type === 'figure-eight' && (
        <>
          <ellipse cx="40" cy="17" rx="11" ry="12" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <ellipse cx="40" cy="43" rx="11" ry="12" fill={fill} stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {type === 'directional-beam' && (
        <>
          <path d="M 38 30 C 48 12, 74 16, 74 30 C 74 44, 48 48, 38 30 Z" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <ellipse cx="30" cy="30" rx="6" ry="5" fill={fill} stroke={stroke} strokeWidth="1" />
        </>
      )}
      {type === 'hemispherical-rhcp' && (
        <path d="M 10 38 C 10 10, 70 10, 70 38 C 60 44, 20 44, 10 38 Z" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {type === 'wideband-cone' && (
        <path d="M 12 24 C 18 14, 62 14, 68 24 C 66 38, 52 44, 40 34 C 28 44, 14 38, 12 24 Z" fill={fill} stroke={stroke} strokeWidth="1.5" />
      )}
      {type === 'high-gain-horizon' && (
        <>
          <ellipse cx="20" cy="30" rx="18" ry="6" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <ellipse cx="60" cy="30" rx="18" ry="6" fill={fill} stroke={stroke} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
};

export const AntennaLab: React.FC<AntennaLabProps> = ({
  frequencyHz,
  activeBand,
  antennaId,
  rxPolarization,
  locationId,
  antennaHeightM,
  coaxId,
  coaxLengthM,
  onTuneFreq,
  onSelectAntenna,
  onSetPolarization,
  onSetLocation,
  onSetHeight,
  onSetCoax,
}) => {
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

  return (
    <div className="space-y-4">
      {/* Section 1: Wavelength & Physical Antenna Size Calculator */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Ruler className="h-4 w-4 text-cyan-400" />
              1. Tamaño físico de la antena vs Longitud de onda (λ = c / f)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              A mayor frecuencia, más corta es la onda y más pequeña es una antena resonante. Compara bandas reales:
            </p>
          </div>
          <span className="font-mono-tabular rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-200">
            {(frequencyHz / 1e6).toFixed(3)} MHz → λ = {formatLengthMeters(dims.wavelengthM)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {DEMO_FREQS.map((df) => (
            <button
              key={df.hz}
              type="button"
              onClick={() => onTuneFreq(df.hz)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                Math.abs(frequencyHz - df.hz) < 10_000
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {df.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#070A10] p-3">
            <div className="text-[11px] text-slate-400">Longitud de onda completa (λ)</div>
            <div className="font-mono-tabular mt-1 text-lg font-bold text-white">
              {formatLengthMeters(dims.wavelengthM)}
            </div>
            <div className="mt-1 text-[10px] text-slate-500">c = 299.792.458 m/s</div>
          </div>

          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3">
            <div className="text-[11px] text-cyan-300">Monopolo Vertical λ/4 (telescópico)</div>
            <div className="font-mono-tabular mt-1 text-lg font-bold text-cyan-200">
              {formatLengthMeters(dims.quarterWaveMonopoleM)}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Con factor de velocidad 0.95</div>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
            <div className="text-[11px] text-amber-300">Dipolo Resonante λ/2 (total)</div>
            <div className="font-mono-tabular mt-1 text-lg font-bold text-amber-200">
              {formatLengthMeters(dims.halfWaveDipoleM)}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">
              2 brazos de {formatLengthMeters(dims.dipoleArmM)} cada uno
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3">
            <div className="text-[11px] text-indigo-300">Yagi Reflector / Director</div>
            <div className="font-mono-tabular mt-1 text-sm font-bold text-indigo-200">
              R: {formatLengthMeters(dims.yagiReflectorM)} · D: {formatLengthMeters(dims.yagiDirectorM)}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Reflector detrás, director delante</div>
          </div>
        </div>

        <p className="mt-2.5 rounded-lg border border-slate-800/90 bg-slate-900/50 px-3 py-2 text-xs text-slate-300">
          <strong className="text-cyan-300">Escala intuitiva:</strong> {dims.humanComparison}
        </p>
      </div>

      {/* Section 2: Polarization Visualizer + Location & Coax Simulator */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Polarization */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Compass className="h-4 w-4 text-amber-400" />
            2. Polarización (Vertical, Horizontal, Circular RHCP)
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            El plano eléctrico de la onda emitida debe coincidir con tu antena receptora. Si las cruzas (H vs V), pierdes
            hasta <strong className="text-rose-300">-20 dB (99% de potencia)</strong>.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3 items-center rounded-xl border border-slate-800 bg-[#070A10] p-3">
            <svg viewBox="0 0 180 120" className="h-28 w-full">
              <circle cx="90" cy="60" r="46" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
              {/* Tx Wave Plane */}
              {txPol === 'vertical' || txPol === 'mixed' ? (
                <line x1="90" y1="14" x2="90" y2="106" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
              ) : txPol === 'horizontal' ? (
                <line x1="44" y1="60" x2="136" y2="60" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
              ) : (
                <circle cx="90" cy="60" r="34" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeDasharray="6 4" />
              )}

              {/* Rx Antenna Element (rotated by tiltDeg when linear) */}
              {rxPolarization === 'rhcp' || rxPolarization === 'lhcp' ? (
                <circle cx="90" cy="60" r="24" fill="none" stroke="#22D3EE" strokeWidth="3" />
              ) : (
                <g
                  transform={`rotate(${
                    (rxPolarization === 'horizontal' ? 90 : 0) + tiltDeg
                  } 90 60)`}
                >
                  <line x1="90" y1="20" x2="90" y2="100" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" />
                  <circle cx="90" cy="60" r="5" fill="#0EA5E9" />
                </g>
              )}
              <text x="8" y="16" fill="#F59E0B" fontSize="9">
                TX: {txPol.toUpperCase()}
              </text>
              <text x="8" y="112" fill="#22D3EE" fontSize="9">
                RX: {rxPolarization.toUpperCase()}
              </text>
            </svg>

            <div className="space-y-2 text-xs">
              <div>
                <span className="text-[11px] text-slate-400">Señal recibida ({activeBand?.shortLabel ?? 'Banda'}):</span>
                <div className="font-semibold text-amber-300">{txPol.toUpperCase()}</div>
              </div>

              <div>
                <span className="text-[11px] text-slate-400">Tu polarización RX:</span>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {(['vertical', 'horizontal', 'rhcp', 'lhcp'] as const).map((pol) => (
                    <button
                      key={pol}
                      type="button"
                      onClick={() => onSetPolarization(pol)}
                      className={`rounded-md border px-2 py-1 text-[10px] font-bold uppercase ${
                        rxPolarization === pol
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {pol}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Inclinación manual</span>
                  <span>{tiltDeg}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={tiltDeg}
                  onChange={(e) => setTiltDeg(parseInt(e.target.value, 10))}
                  className="h-1 w-full accent-cyan-400"
                />
              </div>

              <div
                className={`rounded-lg px-2 py-1 font-mono-tabular text-xs font-bold ${
                  polLossDb <= -12
                    ? 'bg-rose-500/15 text-rose-300'
                    : polLossDb <= -2.5
                      ? 'bg-amber-500/15 text-amber-200'
                      : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                Pérdida por polarización: {polLossDb} dB
              </div>
            </div>
          </div>

          <ul className="mt-2.5 space-y-1 text-[11px] text-slate-400">
            <li>• <strong className="text-slate-200">Vertical:</strong> Walkies PMR446, aviación voz, barcos, repetidores FM 2m/70cm.</li>
            <li>• <strong className="text-slate-200">Horizontal:</strong> TDT UHF en tejados, VOR aeronáutico, DX VHF en SSB/CW y HF clásico.</li>
            <li>• <strong className="text-slate-200">Circular (RHCP):</strong> Satélites Meteor, GNSS/GPS y enlaces espaciales que giran en órbita (evita -3 dB vs lineal y nulos totales).</li>
          </ul>
        </div>

        {/* Location, Height, Horizon & Coax */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <MapPin className="h-4 w-4 text-emerald-400" />
            3. Ubicación, Altura, Horizonte Radio & Cable Coaxial
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            En VHF/UHF manda la línea de vista (<code className="text-cyan-300">d ≈ 4.12·√h</code>); en interior los muros atenúan
            y el PC mete ruido QRM.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {LOCATION_PROFILES.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSetLocation(loc.id, loc.defaultHeightM)}
                className={`rounded-xl border p-2 text-left transition ${
                  locationId === loc.id
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-white'
                    : 'border-slate-800 bg-[#070A10] text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">{loc.shortName}</div>
                <div className="mt-0.5 text-[10px] opacity-80">
                  Muro -{loc.wallAttenuationDb} dB · QRM +{loc.qrmNoiseDb} dB
                </div>
              </button>
            ))}
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#070A10] p-2.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Altura antena (h)</span>
                <span className="font-mono-tabular font-bold text-white">{antennaHeightM} m</span>
              </div>
              <input
                type="range"
                min={1}
                max={40}
                step={1}
                value={antennaHeightM}
                onChange={(e) => onSetHeight(parseInt(e.target.value, 10))}
                className="mt-1.5 h-1.5 w-full accent-emerald-400"
              />
              <div className="mt-1.5 text-[10px] text-emerald-300">
                Horizonte suelo: <strong>{sysEval.horizonOwnKm} km</strong> · Avión 10km: <strong>{sysEval.horizonAircraftKm} km</strong>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070A10] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1 text-slate-400">
                  <Cable className="h-3 w-3" /> Coaxial
                </span>
                <select
                  value={coaxId}
                  onChange={(e) => onSetCoax(e.target.value as CoaxId, coaxLengthM)}
                  className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-white"
                >
                  {COAX_CATALOG.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>Longitud: {coaxLengthM} m</span>
                <span className="font-mono-tabular text-amber-300">-{sysEval.coaxLossDb} dB</span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                step={1}
                value={coaxLengthM}
                onChange={(e) => onSetCoax(coaxId, parseInt(e.target.value, 10))}
                className="h-1 w-full accent-amber-400"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#070A10] px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Signal className="h-4 w-4 text-cyan-400" />
              <span className="text-slate-300">{sysEval.verdict}</span>
            </div>
            <span className="font-mono-tabular rounded-lg bg-cyan-500/20 px-2.5 py-0.5 font-bold text-cyan-200">
              Puntuación enlace: {sysEval.score}/100 ({sysEval.netSnrDeltaDb >= 0 ? '+' : ''}{sysEval.netSnrDeltaDb} dB)
            </span>
          </div>
        </div>
      </div>

      {/* Section 3: 9 Real Antennas Catalog with Radiation Patterns */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Antenna className="h-4 w-4 text-cyan-400" />
              4. Tipos de Antena & Patrones de Radiación (Prueba cómo cambia el waterfall en vivo)
            </h3>
            <p className="text-xs text-slate-400">
              Cada antena concentra su lóbulo de forma distinta. Monta cualquiera para comprobar su efecto real en {(frequencyHz / 1e6).toFixed(2)} MHz.
            </p>
          </div>
          <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs text-slate-300">
            Montada: <strong className="text-cyan-300">{ANTENNA_CATALOG.find((a) => a.id === antennaId)?.name}</strong>
          </span>
        </div>

        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {ANTENNA_CATALOG.map((ant) => {
            const selected = ant.id === antennaId;
            const effDb = calcAntennaFreqMismatchDb(ant, frequencyHz);
            const isSweet = frequencyHz >= ant.sweetSpotMinHz && frequencyHz <= ant.sweetSpotMaxHz;
            const isRecommendedByBand = activeBand?.rfProfile.recommendedAntennas.includes(ant.id) ?? false;

            return (
              <button
                key={ant.id}
                type="button"
                onClick={() => onSelectAntenna(ant.id, ant.nativePolarization)}
                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                  selected
                    ? 'border-cyan-400/70 bg-cyan-500/10'
                    : 'border-slate-800 bg-[#070A10] hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-white">{ant.shortName}</span>
                        {isRecommendedByBand && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                            Ideal banda
                          </span>
                        )}
                        {selected && <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <span>Pol: {ant.nativePolarization.toUpperCase()}</span>
                        <span>· {ant.gainDbi} dBi</span>
                        <span className={isSweet ? 'text-emerald-300 font-semibold' : effDb < -5 ? 'text-rose-300' : 'text-amber-300'}>
                          · En esta frec: {effDb >= 0 ? '+' : ''}{effDb} dB
                        </span>
                      </div>
                    </div>
                    <RadiationPatternSvg type={ant.patternType} active={selected} />
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{ant.summary}</p>
                </div>

                <div className="mt-2 border-t border-slate-800/80 pt-1.5 text-[10px] text-slate-400 space-y-0.5">
                  <div>
                    <Radio className="inline h-3 w-3 text-emerald-400 mr-1" />
                    <strong className="text-slate-300">Mejor para:</strong> {ant.bestFor}
                  </div>
                  <div>
                    <strong className="text-rose-300/90">Límite:</strong> {ant.limitation}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
