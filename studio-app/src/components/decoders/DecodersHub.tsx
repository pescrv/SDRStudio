import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Cpu,
  MessageSquare,
  Pause,
  Plane,
  Play,
  Radar,
  Radio,
  Satellite,
  Search,
  Sparkles,
  Waves,
} from 'lucide-react';
import {
  DECODER_CATALOG,
  generateAcarsLog,
  generateAdsbSnapshot,
  generateAisVessels,
  generateAprsLog,
  generateDmrLog,
  generateFt8Log,
  generateMeteorTelemetry,
  generatePocsagLog,
  generateVorTelemetry,
} from '@/decoders/DecoderEngine';
import type { DecoderId, DecoderPreset } from '@/decoders/types';
import type { StudioState } from '@/engine/types';

interface DecodersHubProps {
  state: StudioState;
  activeDecoderId: DecoderId;
  onSelectDecoder: (preset: DecoderPreset, alsoOptimizeAntenna?: boolean) => void;
  onToggleNativeDecoder?: (instance: string, enabled: boolean) => void;
}

export const DecodersHub: React.FC<DecodersHubProps> = ({
  state,
  activeDecoderId,
  onSelectDecoder,
  onToggleNativeDecoder,
}) => {
  const [pausedFeed, setPausedFeed] = useState(false);
  const [tick, setTick] = useState(0);
  const [selectedIcao, setSelectedIcao] = useState<string>('3451C8');
  const [tableFilter, setTableFilter] = useState('');
  const meteorCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (pausedFeed) return;
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 650);
    return () => window.clearInterval(id);
  }, [pausedFeed]);

  const timeSec = tick * 0.65;
  const activePreset = useMemo(
    () => DECODER_CATALOG.find((d) => d.id === activeDecoderId) ?? DECODER_CATALOG[0],
    [activeDecoderId]
  );

  const adsb = useMemo(() => generateAdsbSnapshot(state, timeSec), [state, timeSec]);
  const vor = useMemo(() => generateVorTelemetry(state, timeSec), [state, timeSec]);
  const meteor = useMemo(() => generateMeteorTelemetry(state, timeSec), [state, timeSec]);
  const acars = useMemo(() => generateAcarsLog(tick), [tick]);
  const dmr = useMemo(() => generateDmrLog(state, tick), [state, tick]);
  const pocsag = useMemo(() => generatePocsagLog(tick), [tick]);
  const ft8 = useMemo(() => generateFt8Log(tick), [tick]);
  const aprs = useMemo(() => generateAprsLog(tick), [tick]);
  const ais = useMemo(() => generateAisVessels(tick), [tick]);

  // Draw progressive Meteor-M2 Earth cloud scanlines
  useEffect(() => {
    if (activeDecoderId !== 'meteor') return;
    const canvas = meteorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.createImageData(w, h);
    const activeRows = Math.min(h, 48 + ((tick * 3) % (h - 48)));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        if (y > activeRows) {
          img.data[p] = 8;
          img.data[p + 1] = 12;
          img.data[p + 2] = 20;
          img.data[p + 3] = 255;
          continue;
        }
        const swirl =
          Math.sin(x * 0.045 + y * 0.03) * 0.5 +
          Math.cos(x * 0.02 - y * 0.05) * 0.35 +
          Math.sin((x + y) * 0.08) * 0.15;
        const isCloud = swirl > 0.15;
        const isLand = !isCloud && Math.sin(x * 0.025) + Math.cos(y * 0.04) > 0.25;
        const noise = meteor.viterbiLock ? 0 : (Math.sin(x * 13.7 + y * 7.1 + tick) * 55);

        if (isCloud) {
          const lum = Math.max(20, Math.min(255, 225 + swirl * 25 + noise));
          img.data[p] = lum;
          img.data[p + 1] = lum;
          img.data[p + 2] = Math.min(255, lum + 10);
        } else if (isLand) {
          img.data[p] = Math.max(0, 52 + noise * 0.5);
          img.data[p + 1] = Math.max(0, 96 + noise * 0.5);
          img.data[p + 2] = Math.max(0, 68 + noise * 0.5);
        } else {
          img.data[p] = Math.max(0, 14 + noise * 0.4);
          img.data[p + 1] = Math.max(0, 56 + noise * 0.4);
          img.data[p + 2] = Math.max(0, 108 + noise * 0.4);
        }
        img.data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [activeDecoderId, meteor.viterbiLock, tick]);

  const selectedFlight =
    adsb.aircraft.find((a) => a.icao === selectedIcao) ?? adsb.aircraft[0] ?? null;

  const iconForCategory = (cat: DecoderPreset['category']) => {
    switch (cat) {
      case 'aviation':
        return <Plane className="h-3.5 w-3.5 text-emerald-400" />;
      case 'digital-voice':
        return <MessageSquare className="h-3.5 w-3.5 text-cyan-400" />;
      case 'amateur-digital':
        return <Waves className="h-3.5 w-3.5 text-amber-400" />;
      case 'maritime-space':
        return <Satellite className="h-3.5 w-3.5 text-violet-400" />;
    }
  };

  const ft8SlotSec = new Date().getUTCSeconds() % 15;

  return (
    <div className="space-y-3">
      {/* Header + 9 All-in-One Decoder Cards */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0B1018] p-3.5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Radar className="h-4 w-4 text-emerald-400" />
              Suite Todo-en-Uno de Decodificadores Digitales & Señales Aéreas
            </h2>
            <p className="text-xs text-slate-400">
              Selecciona cualquier protocolo para sintonizar la frecuencia, ajustar el demodulador y abrir su panel especializado.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPausedFeed((p) => !p)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              {pausedFeed ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-400" />}
              {pausedFeed ? 'Reanudar feed' : 'Pausar feed'}
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
          {DECODER_CATALOG.map((dec) => {
            const active = dec.id === activeDecoderId;
            return (
              <button
                key={dec.id}
                type="button"
                onClick={() => onSelectDecoder(dec, false)}
                className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-emerald-400/70 bg-emerald-500/15 shadow-[0_0_18px_rgba(16,185,129,0.12)]'
                    : 'border-slate-800 bg-[#070A10] hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    {iconForCategory(dec.category)}
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {(dec.freqHz / 1e6).toFixed(dec.freqHz < 30e6 ? 3 : 2)}M
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-white leading-tight">{dec.shortName}</div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[9px]">
                  <span className="text-slate-400">{dec.mode}</span>
                  {dec.cppModule ? (
                    <span className="rounded bg-cyan-500/15 px-1 py-0.5 font-semibold text-cyan-300">C++</span>
                  ) : (
                    <span className="rounded bg-slate-800 px-1 py-0.5 text-slate-400">DSP</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Decoder Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-2 text-xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-emerald-300">{activePreset.name}</span>
            <span className="font-mono-tabular rounded bg-slate-900 px-2 py-0.5 text-[11px] text-cyan-300">
              {(activePreset.freqHz / 1e6).toFixed(3)} MHz · {activePreset.mode} · BW{' '}
              {(activePreset.bandwidthHz / 1000).toFixed(1)} kHz
            </span>
            {activePreset.cppModule && (
              <span className="flex items-center gap-1 rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                <Cpu className="h-3 w-3" />
                Módulo SDR++: {activePreset.cppModule}.so
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">{activePreset.summary} · {activePreset.protocolNote}</p>
        </div>

        <button
          type="button"
          onClick={() => onSelectDecoder(activePreset, true)}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 border border-emerald-500/40 hover:bg-emerald-500/30"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Optimizar Antena & Ubicación
        </button>
      </div>

      {/* Specialized Visualizer per Decoder */}
      {activeDecoderId === 'adsb' && (
        <div className="grid gap-3 xl:grid-cols-12">
          {/* ADS-B Radar Scope */}
          <div className="rounded-2xl border border-slate-800 bg-[#070B12] p-4 xl:col-span-5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-white">Radar Secundario 1090 MHz</span>
              <span className="font-mono-tabular rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                Alcance RF actual: {adsb.maxRangeKm} km · {adsb.aircraft.length} aeronaves
              </span>
            </div>

            <svg viewBox="0 0 360 360" className="mx-auto w-full max-w-[350px] select-none">
              <defs>
                <radialGradient id="radarBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#082032" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#05080F" stopOpacity="0.95" />
                </radialGradient>
              </defs>
              <circle cx="180" cy="180" r="165" fill="url(#radarBg)" stroke="#1E293B" strokeWidth="1.5" />

              {/* Range rings 100 / 200 / 300 km */}
              {[55, 110, 165].map((r, i) => (
                <g key={r}>
                  <circle cx="180" cy="180" r={r} fill="none" stroke="rgba(56,189,248,0.18)" strokeDasharray="3 3" />
                  <text x="184" y={180 - r + 11} fill="#64748B" fontSize="9">
                    {(i + 1) * 100} km
                  </text>
                </g>
              ))}

              {/* Crosshairs */}
              <line x1="180" y1="15" x2="180" y2="345" stroke="rgba(148,163,184,0.16)" />
              <line x1="15" y1="180" x2="345" y2="180" stroke="rgba(148,163,184,0.16)" />

              {/* Dynamic RX Range Ring based on antenna/location */}
              <circle
                cx="180"
                cy="180"
                r={(adsb.maxRangeKm / 300) * 165}
                fill="none"
                stroke="#10B981"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />

              {/* Radar Sweep */}
              {(() => {
                const sweepAngle = ((tick * 16) % 360) * (Math.PI / 180);
                const sx = 180 + Math.sin(sweepAngle) * 164;
                const sy = 180 - Math.cos(sweepAngle) * 164;
                return (
                  <line
                    x1="180"
                    y1="180"
                    x2={sx}
                    y2={sy}
                    stroke="rgba(34,211,238,0.55)"
                    strokeWidth="2"
                  />
                );
              })()}

              {/* Aircraft blips */}
              {adsb.aircraft.map((ac) => {
                const rad = (ac.bearingDeg * Math.PI) / 180;
                const distPx = Math.min(162, (ac.distanceKm / 300) * 165);
                const x = 180 + Math.sin(rad) * distPx;
                const y = 180 - Math.cos(rad) * distPx;
                const isSel = selectedFlight?.icao === ac.icao;
                return (
                  <g
                    key={ac.icao}
                    onClick={() => setSelectedIcao(ac.icao)}
                    className="cursor-pointer"
                  >
                    <g transform={`translate(${x}, ${y}) rotate(${ac.headingDeg})`}>
                      <polygon
                        points="0,-7 5,5 0,2 -5,5"
                        fill={isSel ? '#F59E0B' : '#22D3EE'}
                        stroke="#020617"
                        strokeWidth="1"
                      />
                    </g>
                    <text
                      x={x + 8}
                      y={y - 4}
                      fill={isSel ? '#FDE68A' : '#E2E8F0'}
                      fontSize="9"
                      fontWeight="bold"
                    >
                      {ac.callsign}
                    </text>
                    <text x={x + 8} y={y + 6} fill="#94A3B8" fontSize="8">
                      FL{Math.round(ac.altitudeFt / 100)}
                    </text>
                  </g>
                );
              })}

              {/* Center RX Station */}
              <circle cx="180" cy="180" r="4" fill="#F59E0B" />
              <text x="16" y="24" fill="#94A3B8" fontSize="9">N</text>
            </svg>
          </div>

          {/* Flight Table + Selected Flight Card */}
          <div className="flex flex-col gap-3 xl:col-span-7">
            {selectedFlight && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl border border-amber-500/30 bg-[#0B1018] p-3 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">Vuelo / ICAO</div>
                  <div className="font-bold text-amber-300">
                    {selectedFlight.callsign} <span className="font-mono-tabular text-slate-400">({selectedFlight.icao})</span>
                  </div>
                  <div className="text-[11px] text-slate-300">{selectedFlight.airline} · {selectedFlight.typeCode}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Altitud / V.S.</div>
                  <div className="font-mono-tabular font-bold text-white">{selectedFlight.altitudeFt.toLocaleString('es-ES')} ft</div>
                  <div className="text-[11px] text-slate-400">{selectedFlight.verticalFpm >= 0 ? `+${selectedFlight.verticalFpm}` : selectedFlight.verticalFpm} fpm</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Velocidad / Rumbo</div>
                  <div className="font-mono-tabular font-bold text-cyan-300">{selectedFlight.speedKt} kt · {selectedFlight.headingDeg}°</div>
                  <div className="text-[11px] text-slate-400">Squawk {selectedFlight.squawk}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Distancia / Señal</div>
                  <div className="font-mono-tabular font-bold text-emerald-300">{selectedFlight.distanceKm} km</div>
                  <div className="text-[11px] text-slate-400">RSSI {selectedFlight.rssiDb} dBFS</div>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1018]">
              <div className="max-h-[300px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-900/95 text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Callsign</th>
                      <th className="px-3 py-2">Aerolínea</th>
                      <th className="px-3 py-2">Altitud</th>
                      <th className="px-3 py-2">Vel.</th>
                      <th className="px-3 py-2">Rumbo</th>
                      <th className="px-3 py-2">Dist.</th>
                      <th className="px-3 py-2">RSSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {adsb.aircraft.map((ac) => (
                      <tr
                        key={ac.icao}
                        onClick={() => setSelectedIcao(ac.icao)}
                        className={`cursor-pointer transition ${
                          selectedFlight?.icao === ac.icao ? 'bg-amber-500/15 text-white' : 'hover:bg-slate-800/40 text-slate-300'
                        }`}
                      >
                        <td className="px-3 py-1.5 font-mono-tabular font-bold text-cyan-300">{ac.callsign}</td>
                        <td className="px-3 py-1.5">{ac.airline}</td>
                        <td className="px-3 py-1.5 font-mono-tabular">{ac.altitudeFt} ft</td>
                        <td className="px-3 py-1.5 font-mono-tabular">{ac.speedKt} kt</td>
                        <td className="px-3 py-1.5 font-mono-tabular">{ac.headingDeg}°</td>
                        <td className="px-3 py-1.5 font-mono-tabular text-emerald-300">{ac.distanceKm} km</td>
                        <td className="px-3 py-1.5 font-mono-tabular text-slate-400">{ac.rssiDb} dB</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeDecoderId === 'vor' && (
        <div className="grid gap-3 md:grid-cols-2 rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#070A10] p-4">
            <svg viewBox="0 0 220 220" className="h-52 w-52">
              <circle cx="110" cy="110" r="94" fill="#050810" stroke="#334155" strokeWidth="2" />
              <circle cx="110" cy="110" r="65" fill="none" stroke="rgba(148,163,184,0.2)" strokeDasharray="3 3" />
              {Array.from({ length: 12 }).map((_, idx) => {
                const a = (idx * 30 * Math.PI) / 180;
                return (
                  <line
                    key={idx}
                    x1={110 + Math.sin(a) * 84}
                    y1={110 - Math.cos(a) * 84}
                    x2={110 + Math.sin(a) * 94}
                    y2={110 - Math.cos(a) * 94}
                    stroke="#94A3B8"
                    strokeWidth="2"
                  />
                );
              })}
              <g transform={`rotate(${vor.radialDeg} 110 110)`}>
                <line x1="110" y1="24" x2="110" y2="196" stroke="#22D3EE" strokeWidth="3" />
                <polygon points="110,18 104,32 116,32" fill="#22D3EE" />
              </g>
              <circle cx="110" cy="110" r="7" fill="#F59E0B" />
              <text x="110" y="138" textAnchor="middle" fill="#E2E8F0" fontSize="11" fontWeight="bold">
                {vor.radialDeg}° {vor.toFrom}
              </text>
            </svg>
          </div>
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#070A10] p-3">
              <div className="text-slate-400">Estación VOR decodificada</div>
              <div className="mt-1 text-base font-bold text-white">
                {vor.stationId} — {vor.stationName}
              </div>
              <div className="font-mono-tabular mt-1 text-amber-300">Ident Morse: {vor.morsePattern}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-800 bg-[#070A10] p-3">
                <div className="text-slate-400">Bloqueo fase 30 Hz</div>
                <div className="font-mono-tabular mt-1 text-lg font-bold text-emerald-300">{vor.phaseLockPct}%</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070A10] p-3">
                <div className="text-slate-400">Pérdida polarización</div>
                <div className="font-mono-tabular mt-1 text-lg font-bold text-cyan-300">{vor.polMismatchDb} dB</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Consejo: las radioayudas VOR/ILS emiten en polarización <strong>horizontal</strong>; gira el dipolo en horizontal para máxima precisión radial.
            </p>
          </div>
        </div>
      )}

      {activeDecoderId === 'meteor' && (
        <div className="grid gap-3 md:grid-cols-12 rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
          <div className="md:col-span-5 flex flex-col items-center rounded-xl border border-slate-800 bg-[#070A10] p-3">
            <div className="mb-2 flex w-full items-center justify-between text-xs">
              <span className="font-bold text-white">Constelación OQPSK en vivo</span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  meteor.viterbiLock ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {meteor.viterbiLock ? 'VITERBI LOCK' : 'BUSCANDO SYNC'}
              </span>
            </div>

            <svg viewBox="-1.2 -1.2 2.4 2.4" className="h-52 w-52 rounded-lg border border-slate-800 bg-[#04070D]">
              <line x1="-1.2" y1="0" x2="1.2" y2="0" stroke="rgba(148,163,184,0.22)" strokeWidth="0.02" />
              <line x1="0" y1="-1.2" x2="0" y2="1.2" stroke="rgba(148,163,184,0.22)" strokeWidth="0.02" />
              {meteor.points.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.i}
                  cy={-pt.q}
                  r="0.045"
                  fill={meteor.viterbiLock ? '#22D3EE' : '#F59E0B'}
                  fillOpacity="0.85"
                />
              ))}
            </svg>

            <div className="mt-2 grid w-full grid-cols-3 gap-1.5 text-center text-[11px]">
              <div className="rounded bg-slate-900 px-2 py-1">
                <div className="text-slate-400">SNR</div>
                <div className="font-mono-tabular font-bold text-cyan-300">{meteor.snrDb} dB</div>
              </div>
              <div className="rounded bg-slate-900 px-2 py-1">
                <div className="text-slate-400">Doppler</div>
                <div className="font-mono-tabular font-bold text-amber-300">{meteor.dopplerHz} Hz</div>
              </div>
              <div className="rounded bg-slate-900 px-2 py-1">
                <div className="text-slate-400">Frames</div>
                <div className="font-mono-tabular font-bold text-emerald-300">{meteor.syncFrames}</div>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070A10] p-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-white">{meteor.satellite} — Vista LRPT en progreso</span>
              <span className="font-mono-tabular text-slate-400">Elevación {meteor.elevationDeg}°</span>
            </div>
            <canvas ref={meteorCanvasRef} width={440} height={210} className="w-full rounded-lg border border-slate-800" />
            <p className="mt-2 text-[11px] text-slate-400">
              Si ves los 4 puntos de la constelación nítidos, tu antena RHCP y ubicación exterior están decodificando imagen limpia; si se dispersan en círculo, revisa polarización o muros.
            </p>
          </div>
        </div>
      )}

      {(activeDecoderId === 'acars' ||
        activeDecoderId === 'dmr' ||
        activeDecoderId === 'pocsag' ||
        activeDecoderId === 'ft8' ||
        activeDecoderId === 'aprs' ||
        activeDecoderId === 'ais') && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            {activeDecoderId === 'ft8' ? (
              <div className="flex flex-1 items-center gap-3 text-xs">
                <span className="font-bold text-amber-300">Ciclo UTC 15s:</span>
                <div className="h-2 w-48 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                    style={{ width: `${((ft8SlotSec + 1) / 15) * 100}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-slate-300">{ft8SlotSec}s / 15s</span>
              </div>
            ) : (
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                {activeDecoderId === 'ais' ? <Anchor className="h-4 w-4 text-cyan-400" /> : <Radio className="h-4 w-4 text-cyan-400" />}
                Mensajes y tramas decodificadas en vivo
              </span>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={tableFilter}
                onChange={(e) => setTableFilter(e.target.value)}
                placeholder="Filtrar indicativo / texto..."
                className="rounded-lg border border-slate-800 bg-slate-900 py-1 pl-8 pr-3 text-xs text-white outline-none focus:border-cyan-500/50"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {activeDecoderId === 'acars' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">UTC</th>
                    <th className="px-3 py-2">Vuelo</th>
                    <th className="px-3 py-2">Matrícula</th>
                    <th className="px-3 py-2">Label</th>
                    <th className="px-3 py-2">Mensaje ACARS</th>
                    <th className="px-3 py-2">SNR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {acars
                    .filter((m) => !tableFilter || JSON.stringify(m).toLowerCase().includes(tableFilter.toLowerCase()))
                    .map((m) => (
                      <tr key={m.id} className="text-slate-300">
                        <td className="px-3 py-2 font-mono-tabular text-slate-400">{m.timeUtc}</td>
                        <td className="px-3 py-2 font-bold text-cyan-300">{m.flight}</td>
                        <td className="px-3 py-2 font-mono-tabular">{m.reg}</td>
                        <td className="px-3 py-2"><span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px]">{m.label}</span></td>
                        <td className="px-3 py-2 font-mono-tabular text-[11px]">{m.text}</td>
                        <td className="px-3 py-2 font-mono-tabular text-emerald-300">{m.snrDb} dB</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {activeDecoderId === 'dmr' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">UTC</th>
                    <th className="px-3 py-2">Modo</th>
                    <th className="px-3 py-2">Talkgroup</th>
                    <th className="px-3 py-2">Indicativo</th>
                    <th className="px-3 py-2">Slot / CC</th>
                    <th className="px-3 py-2">BER %</th>
                    <th className="px-3 py-2">RSSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {dmr
                    .filter((r) => !tableFilter || JSON.stringify(r).toLowerCase().includes(tableFilter.toLowerCase()))
                    .map((r) => (
                      <tr key={r.id} className="text-slate-300">
                        <td className="px-3 py-2 font-mono-tabular text-slate-400">{r.timeUtc}</td>
                        <td className="px-3 py-2 font-bold text-cyan-300">{r.protocol}</td>
                        <td className="px-3 py-2 font-semibold text-white">{r.talkgroup}</td>
                        <td className="px-3 py-2 font-mono-tabular text-amber-300">{r.callsign}</td>
                        <td className="px-3 py-2 font-mono-tabular">{r.slot} · CC{r.colorCode}</td>
                        <td className="px-3 py-2 font-mono-tabular text-emerald-300">{r.berPct}%</td>
                        <td className="px-3 py-2 font-mono-tabular">{r.rssiDb} dB</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {activeDecoderId === 'pocsag' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">UTC</th>
                    <th className="px-3 py-2">Protocolo</th>
                    <th className="px-3 py-2">CAPCODE</th>
                    <th className="px-3 py-2">Contenido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {pocsag
                    .filter((m) => !tableFilter || JSON.stringify(m).toLowerCase().includes(tableFilter.toLowerCase()))
                    .map((m) => (
                      <tr key={m.id} className="text-slate-300">
                        <td className="px-3 py-2 font-mono-tabular text-slate-400">{m.timeUtc}</td>
                        <td className="px-3 py-2 font-bold text-cyan-300">{m.protocol}</td>
                        <td className="px-3 py-2 font-mono-tabular text-amber-300">{m.capcode}</td>
                        <td className="px-3 py-2 font-mono-tabular text-[11px]">{m.message}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {activeDecoderId === 'ft8' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">UTC</th>
                    <th className="px-3 py-2">dB</th>
                    <th className="px-3 py-2">DT</th>
                    <th className="px-3 py-2">Freq AF</th>
                    <th className="px-3 py-2">Indicativo</th>
                    <th className="px-3 py-2">Grid</th>
                    <th className="px-3 py-2">Mensaje FT8</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ft8
                    .filter((r) => !tableFilter || JSON.stringify(r).toLowerCase().includes(tableFilter.toLowerCase()))
                    .map((r) => (
                      <tr key={r.id} className="text-slate-300">
                        <td className="px-3 py-2 font-mono-tabular text-slate-400">{r.utcSlot}</td>
                        <td className="px-3 py-2 font-mono-tabular font-bold text-emerald-300">{r.snrDb} dB</td>
                        <td className="px-3 py-2 font-mono-tabular">{r.dtSec}s</td>
                        <td className="px-3 py-2 font-mono-tabular text-cyan-300">{r.audioHz} Hz</td>
                        <td className="px-3 py-2 font-bold text-amber-300">{r.callsign}</td>
                        <td className="px-3 py-2 font-mono-tabular">{r.grid}</td>
                        <td className="px-3 py-2 font-mono-tabular text-white">{r.message}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {activeDecoderId === 'aprs' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">UTC</th>
                    <th className="px-3 py-2">Origen</th>
                    <th className="px-3 py-2">Tipo</th>
                    <th className="px-3 py-2">Ruta Digipeater</th>
                    <th className="px-3 py-2">Paquete AX.25</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {aprs
                    .filter((p) => !tableFilter || JSON.stringify(p).toLowerCase().includes(tableFilter.toLowerCase()))
                    .map((p) => (
                      <tr key={p.id} className="text-slate-300">
                        <td className="px-3 py-2 font-mono-tabular text-slate-400">{p.timeUtc}</td>
                        <td className="px-3 py-2 font-bold text-cyan-300">{p.source}</td>
                        <td className="px-3 py-2"><span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px]">{p.symbol}</span></td>
                        <td className="px-3 py-2 font-mono-tabular text-amber-300">{p.path}</td>
                        <td className="px-3 py-2 text-[11px]">{p.summary}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {activeDecoderId === 'ais' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">MMSI</th>
                    <th className="px-3 py-2">Buque</th>
                    <th className="px-3 py-2">Tipo</th>
                    <th className="px-3 py-2">Vel. SOG</th>
                    <th className="px-3 py-2">Rumbo COG</th>
                    <th className="px-3 py-2">Distancia</th>
                    <th className="px-3 py-2">Canal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ais
                    .filter((v) => !tableFilter || JSON.stringify(v).toLowerCase().includes(tableFilter.toLowerCase()))
                    .map((v) => (
                      <tr key={v.mmsi} className="text-slate-300">
                        <td className="px-3 py-2 font-mono-tabular text-slate-400">{v.mmsi}</td>
                        <td className="px-3 py-2 font-bold text-cyan-300">{v.name}</td>
                        <td className="px-3 py-2">{v.vesselType}</td>
                        <td className="px-3 py-2 font-mono-tabular">{v.sogKt} kt</td>
                        <td className="px-3 py-2 font-mono-tabular">{v.cogDeg}°</td>
                        <td className="px-3 py-2 font-mono-tabular text-emerald-300">{v.distanceKm.toFixed(1)} km</td>
                        <td className="px-3 py-2 font-mono-tabular">{v.channel}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Native C++ SDR++ Modules Bridge Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1018] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <Cpu className="h-3.5 w-3.5 text-cyan-400" />
          <span className="font-semibold">Plugins nativos C++ compilados en SDR++ Core:</span>
          <span className="text-[11px] text-slate-400">
            radio.so · vor_receiver.so · pager_decoder.so · meteor_demodulator.so · atv_decoder.so
          </span>
        </div>
        {state.nativeDecoders.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {state.nativeDecoders.map((nd) => (
              <button
                key={nd.instance}
                type="button"
                onClick={() => onToggleNativeDecoder && onToggleNativeDecoder(nd.instance, !nd.enabled)}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                  nd.enabled
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {nd.instance} ({nd.enabled ? 'ON' : 'OFF'})
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
