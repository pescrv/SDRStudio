import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Antenna, Pause, Play, Search, Sliders } from 'lucide-react';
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
import { useI18n } from '@/i18n/I18nContext';
import type { DecoderCategory, DecoderId, DecoderPreset } from '@/decoders/types';
import type { StationTab, StudioState } from '@/engine/types';
import { calcAntennaDimensions, formatLengthMeters } from '@/rf/antennaPhysics';

interface DecodersHubProps {
  state: StudioState;
  activeDecoderId: DecoderId;
  showSpectrumStrip: boolean;
  onToggleSpectrumStrip: () => void;
  onSelectDecoder: (preset: DecoderPreset, alsoOptimizeAntenna?: boolean) => void;
  onOpenStation: (tab?: StationTab) => void;
  onToggleNativeDecoder?: (instance: string, enabled: boolean) => void;
}

const CATEGORIES: DecoderCategory[] = ['aviation', 'digital-voice', 'amateur-digital', 'maritime-space'];

export const DecodersHub: React.FC<DecodersHubProps> = ({
  state,
  activeDecoderId,
  showSpectrumStrip,
  onToggleSpectrumStrip,
  onSelectDecoder,
  onOpenStation,
  onToggleNativeDecoder,
}) => {
  const { locale, t } = useI18n();
  const [pausedFeed, setPausedFeed] = useState(false);
  const [tick, setTick] = useState(0);
  const [selectedIcao, setSelectedIcao] = useState<string>('3451C8');
  const [tableFilter, setTableFilter] = useState('');
  const meteorCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (pausedFeed) return;
    const id = window.setInterval(() => {
      setTick((v) => v + 1);
    }, 650);
    return () => window.clearInterval(id);
  }, [pausedFeed]);

  const timeSec = tick * 0.65;
  const activePreset = useMemo(
    () => DECODER_CATALOG.find((d) => d.id === activeDecoderId) ?? DECODER_CATALOG[0],
    [activeDecoderId]
  );
  const activeCopy = t.decoders.presets[activePreset.id];

  const adsb = useMemo(() => generateAdsbSnapshot(state, timeSec), [state, timeSec]);
  const vor = useMemo(() => generateVorTelemetry(state, timeSec), [state, timeSec]);
  const meteor = useMemo(() => generateMeteorTelemetry(state, timeSec), [state, timeSec]);
  const acars = useMemo(() => generateAcarsLog(tick), [tick]);
  const dmr = useMemo(() => generateDmrLog(state, tick), [state, tick]);
  const pocsag = useMemo(() => generatePocsagLog(tick), [tick]);
  const ft8 = useMemo(() => generateFt8Log(tick), [tick]);
  const aprs = useMemo(() => generateAprsLog(tick), [tick]);
  const ais = useMemo(() => generateAisVessels(tick), [tick]);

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
          img.data[p] = 17;
          img.data[p + 1] = 19;
          img.data[p + 2] = 21;
          img.data[p + 3] = 255;
          continue;
        }
        const swirl =
          Math.sin(x * 0.045 + y * 0.03) * 0.5 +
          Math.cos(x * 0.02 - y * 0.05) * 0.35 +
          Math.sin((x + y) * 0.08) * 0.15;
        const isCloud = swirl > 0.15;
        const isLand = !isCloud && Math.sin(x * 0.025) + Math.cos(y * 0.04) > 0.25;
        const noise = meteor.viterbiLock ? 0 : Math.sin(x * 13.7 + y * 7.1 + tick) * 55;

        if (isCloud) {
          const lum = Math.max(20, Math.min(255, 222 + swirl * 25 + noise));
          img.data[p] = lum;
          img.data[p + 1] = lum;
          img.data[p + 2] = Math.min(255, lum + 8);
        } else if (isLand) {
          img.data[p] = Math.max(0, 52 + noise * 0.5);
          img.data[p + 1] = Math.max(0, 92 + noise * 0.5);
          img.data[p + 2] = Math.max(0, 68 + noise * 0.5);
        } else {
          img.data[p] = Math.max(0, 14 + noise * 0.4);
          img.data[p + 1] = Math.max(0, 52 + noise * 0.4);
          img.data[p + 2] = Math.max(0, 98 + noise * 0.4);
        }
        img.data[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [activeDecoderId, meteor.viterbiLock, tick]);

  const selectedFlight = adsb.aircraft.find((a) => a.icao === selectedIcao) ?? adsb.aircraft[0] ?? null;
  const ft8SlotSec = new Date().getUTCSeconds() % 15;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-[var(--bg-chassis)]">
      {/* Left Protocol Rail */}
      <aside className="w-52 shrink-0 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 space-y-3.5">
        {CATEGORIES.map((cat) => {
          const items = DECODER_CATALOG.filter((d) => d.category === cat);
          return (
            <div key={cat}>
              <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.decoders.categories[cat]}
              </div>
              <div className="space-y-0.5">
                {items.map((dec) => {
                  const active = dec.id === activeDecoderId;
                  const decCopy = t.decoders.presets[dec.id];
                  return (
                    <button
                      key={dec.id}
                      type="button"
                      onClick={() => onSelectDecoder(dec, false)}
                      className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition ${
                        active
                          ? 'bg-[var(--bg-well)] font-semibold text-[var(--ink-primary)] border-l-2 border-[var(--accent)]'
                          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-chassis)] hover:text-[var(--ink-primary)] border-l-2 border-transparent'
                      }`}
                    >
                      <span className="truncate">{decCopy?.shortName ?? dec.shortName}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        {dec.cppModule && (
                          <span className="rounded bg-[var(--bg-chassis)] px-1 text-[9px] text-[var(--ink-muted)]">
                            C++
                          </span>
                        )}
                        <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                          {(dec.freqHz / 1e6).toFixed(dec.freqHz < 30e6 ? 2 : 1)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </aside>

      {/* Main Decoder Workspace */}
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        {/* Clean 40px Subheader */}
        <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <h2 className="truncate text-xs font-semibold text-[var(--ink-primary)]">
              {activeCopy?.name ?? activePreset.name}
            </h2>
            <span className="font-mono-tabular hidden sm:inline text-[11px] text-[var(--ink-muted)]">
              {(activePreset.freqHz / 1e6).toFixed(3)} MHz · {activePreset.mode} ·{' '}
              {(activePreset.bandwidthHz / 1000).toFixed(1)} kHz
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenStation('catalog')}
              className="hidden lg:flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              title={t.topbar.stationTitle}
            >
              <Antenna className="h-3 w-3 text-[var(--accent)]" />
              <span className="font-mono-tabular">
                {t.decoders.quarterWavePrefix}{' '}
                {formatLengthMeters(calcAntennaDimensions(activePreset.freqHz).quarterWaveMonopoleM)}
              </span>
              <span className="text-[var(--ink-muted)]">· {t.decoders.stationHint}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectDecoder(activePreset, true)}
              className="flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              <Sliders className="h-3 w-3 text-[var(--accent)]" />
              <span>{t.decoders.optimizeAntenna}</span>
            </button>
            <button
              type="button"
              onClick={() => setPausedFeed((p) => !p)}
              className="flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              {pausedFeed ? (
                <Play className="h-3 w-3 text-[var(--accent)]" />
              ) : (
                <Pause className="h-3 w-3" />
              )}
              <span>{pausedFeed ? t.decoders.resumeFeed : t.decoders.pauseFeed}</span>
            </button>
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
              <span>{t.decoders.spectrumBtn}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Decoder Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          <p className="mb-3 text-xs text-[var(--ink-secondary)]">
            {activeCopy?.summary ?? activePreset.summary}{' '}
            <span className="text-[var(--ink-muted)]">
              · {activeCopy?.protocolNote ?? activePreset.protocolNote}
            </span>
          </p>

          {activeDecoderId === 'adsb' && (
            <div className="grid gap-4 xl:grid-cols-12">
              {/* ADS-B Radar Scope inside Dark Hardware Bezel */}
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 xl:col-span-5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {t.decoders.adsb.radarTitle}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-medium text-[var(--accent)]">
                    {adsb.maxRangeKm} km · {adsb.aircraft.length} {t.decoders.adsb.flightsSuffix}
                  </span>
                </div>

                <svg viewBox="0 0 360 360" className="mx-auto w-full max-w-[330px] select-none">
                  <circle cx="180" cy="180" r="165" fill="#111315" stroke="#26292E" strokeWidth="1.5" />

                  {[55, 110, 165].map((r, i) => (
                    <g key={r}>
                      <circle
                        cx="180"
                        cy="180"
                        r={r}
                        fill="none"
                        stroke="rgba(161,161,170,0.16)"
                        strokeDasharray="3 3"
                      />
                      <text x="184" y={180 - r + 11} fill="#71717A" fontSize="9">
                        {(i + 1) * 100} km
                      </text>
                    </g>
                  ))}

                  <line x1="180" y1="15" x2="180" y2="345" stroke="rgba(161,161,170,0.12)" />
                  <line x1="15" y1="180" x2="345" y2="180" stroke="rgba(161,161,170,0.12)" />

                  <circle
                    cx="180"
                    cy="180"
                    r={(adsb.maxRangeKm / 300) * 165}
                    fill="none"
                    stroke="#EA580C"
                    strokeOpacity="0.7"
                    strokeWidth="1.2"
                    strokeDasharray="5 4"
                  />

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
                        stroke="rgba(234,88,12,0.5)"
                        strokeWidth="1.5"
                      />
                    );
                  })()}

                  {adsb.aircraft.map((ac) => {
                    const rad = (ac.bearingDeg * Math.PI) / 180;
                    const distPx = Math.min(162, (ac.distanceKm / 300) * 165);
                    const x = 180 + Math.sin(rad) * distPx;
                    const y = 180 - Math.cos(rad) * distPx;
                    const isSel = selectedFlight?.icao === ac.icao;
                    return (
                      <g key={ac.icao} onClick={() => setSelectedIcao(ac.icao)} className="cursor-pointer">
                        <g transform={`translate(${x}, ${y}) rotate(${ac.headingDeg})`}>
                          <polygon
                            points="0,-6 4.5,4.5 0,2 -4.5,4.5"
                            fill={isSel ? '#EA580C' : '#E5E7EB'}
                            stroke="#111315"
                            strokeWidth="1"
                          />
                        </g>
                        <text
                          x={x + 7}
                          y={y - 3}
                          fill={isSel ? '#FB923C' : '#E5E7EB'}
                          fontSize="9"
                          fontWeight="600"
                        >
                          {ac.callsign}
                        </text>
                        <text x={x + 7} y={y + 6} fill="#71717A" fontSize="8">
                          FL{Math.round(ac.altitudeFt / 100)}
                        </text>
                      </g>
                    );
                  })}

                  <circle cx="180" cy="180" r="3.5" fill="#EA580C" />
                  <text x="16" y="24" fill="#71717A" fontSize="9">
                    N
                  </text>
                </svg>
              </div>

              {/* Flight Telemetry + Table */}
              <div className="flex flex-col gap-3 xl:col-span-7">
                {selectedFlight && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-xs">
                    <div className="p-2.5">
                      <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                        {t.decoders.adsb.flight}
                      </div>
                      <div className="font-mono-tabular mt-0.5 font-semibold text-[var(--ink-primary)]">
                        {selectedFlight.callsign}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {selectedFlight.airline} · {selectedFlight.typeCode}
                      </div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                        {t.decoders.adsb.altitude}
                      </div>
                      <div className="font-mono-tabular mt-0.5 font-semibold text-[var(--ink-primary)]">
                        {selectedFlight.altitudeFt.toLocaleString(locale === 'en' ? 'en-US' : 'es-ES')} ft
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {selectedFlight.verticalFpm >= 0
                          ? `+${selectedFlight.verticalFpm}`
                          : selectedFlight.verticalFpm}{' '}
                        fpm
                      </div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                        {t.decoders.adsb.speed}
                      </div>
                      <div className="font-mono-tabular mt-0.5 font-semibold text-[var(--ink-primary)]">
                        {selectedFlight.speedKt} kt · {selectedFlight.headingDeg}°
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        Sqk {selectedFlight.squawk}
                      </div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                        {t.decoders.adsb.link}
                      </div>
                      <div className="font-mono-tabular mt-0.5 font-semibold text-[var(--accent)]">
                        {selectedFlight.distanceKm} km
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)]">
                        {selectedFlight.rssiDb} dBFS
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
                  <div className="max-h-[310px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                        <tr>
                          {t.decoders.adsb.cols.map((col) => (
                            <th key={col} className="px-3 py-2 font-medium">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {adsb.aircraft.map((ac) => (
                          <tr
                            key={ac.icao}
                            onClick={() => setSelectedIcao(ac.icao)}
                            className={`cursor-pointer transition ${
                              selectedFlight?.icao === ac.icao
                                ? 'bg-[var(--bg-well)] text-[var(--ink-primary)] font-medium'
                                : 'text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]'
                            }`}
                          >
                            <td className="px-3 py-1.5 font-mono-tabular font-semibold text-[var(--accent)]">
                              {ac.callsign}
                            </td>
                            <td className="px-3 py-1.5">{ac.airline}</td>
                            <td className="px-3 py-1.5 font-mono-tabular">{ac.altitudeFt} ft</td>
                            <td className="px-3 py-1.5 font-mono-tabular">{ac.speedKt} kt</td>
                            <td className="px-3 py-1.5 font-mono-tabular">{ac.headingDeg}°</td>
                            <td className="px-3 py-1.5 font-mono-tabular">{ac.distanceKm} km</td>
                            <td className="px-3 py-1.5 font-mono-tabular text-[var(--ink-secondary)]">
                              {ac.rssiDb} dB
                            </td>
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
            <div className="grid gap-4 md:grid-cols-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <div className="flex items-center justify-center rounded border border-[var(--scope-border)] bg-[var(--scope-bg)] p-4">
                <svg viewBox="0 0 220 220" className="h-52 w-52">
                  <circle cx="110" cy="110" r="94" fill="#111315" stroke="#26292E" strokeWidth="1.5" />
                  <circle
                    cx="110"
                    cy="110"
                    r="65"
                    fill="none"
                    stroke="rgba(161,161,170,0.18)"
                    strokeDasharray="3 3"
                  />
                  {Array.from({ length: 12 }).map((_, idx) => {
                    const a = (idx * 30 * Math.PI) / 180;
                    return (
                      <line
                        key={idx}
                        x1={110 + Math.sin(a) * 84}
                        y1={110 - Math.cos(a) * 84}
                        x2={110 + Math.sin(a) * 94}
                        y2={110 - Math.cos(a) * 94}
                        stroke="#71717A"
                        strokeWidth="1.5"
                      />
                    );
                  })}
                  <g transform={`rotate(${vor.radialDeg} 110 110)`}>
                    <line x1="110" y1="24" x2="110" y2="196" stroke="#EA580C" strokeWidth="2.5" />
                    <polygon points="110,18 104,32 116,32" fill="#EA580C" />
                  </g>
                  <circle cx="110" cy="110" r="5.5" fill="#F2F1EC" />
                  <text x="110" y="138" textAnchor="middle" fill="#F2F1EC" fontSize="11" fontWeight="600">
                    {vor.radialDeg}° {vor.toFrom}
                  </text>
                </svg>
              </div>
              <div className="space-y-3 text-xs">
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3">
                  <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                    {t.decoders.vor.station}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
                    {vor.stationId} — {vor.stationName}
                  </div>
                  <div className="font-mono-tabular mt-1 text-[var(--accent)]">
                    Morse: {vor.morsePattern}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3">
                    <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                      {t.decoders.vor.phaseLock}
                    </div>
                    <div className="font-mono-tabular mt-1 text-base font-semibold text-[var(--ink-primary)]">
                      {vor.phaseLockPct}%
                    </div>
                  </div>
                  <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3">
                    <div className="text-[10px] uppercase text-[var(--ink-muted)]">
                      {t.decoders.vor.polarization}
                    </div>
                    <div className="font-mono-tabular mt-1 text-base font-semibold text-[var(--ink-primary)]">
                      {vor.polMismatchDb} dB
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)]">{t.decoders.vor.note}</p>
              </div>
            </div>
          )}

          {activeDecoderId === 'meteor' && (
            <div className="grid gap-4 md:grid-cols-12 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <div className="md:col-span-5 flex flex-col items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3">
                <div className="mb-2 flex w-full items-center justify-between text-xs">
                  <span className="font-medium text-[var(--ink-primary)]">
                    {t.decoders.meteor.constellation}
                  </span>
                  <span
                    className={`font-mono-tabular text-[10px] font-semibold ${
                      meteor.viterbiLock ? 'text-[var(--success-fg)]' : 'text-[var(--warn-fg)]'
                    }`}
                  >
                    {meteor.viterbiLock ? t.decoders.meteor.lock : t.decoders.meteor.search}
                  </span>
                </div>

                <svg
                  viewBox="-1.2 -1.2 2.4 2.4"
                  className="h-52 w-52 rounded border border-[var(--scope-border)] bg-[var(--scope-bg)]"
                >
                  <line x1="-1.2" y1="0" x2="1.2" y2="0" stroke="rgba(161,161,170,0.2)" strokeWidth="0.02" />
                  <line x1="0" y1="-1.2" x2="0" y2="1.2" stroke="rgba(161,161,170,0.2)" strokeWidth="0.02" />
                  {meteor.points.map((pt, idx) => (
                    <circle
                      key={idx}
                      cx={pt.i}
                      cy={-pt.q}
                      r="0.042"
                      fill={meteor.viterbiLock ? '#EA580C' : '#FBBF24'}
                      fillOpacity="0.9"
                    />
                  ))}
                </svg>

                <div className="mt-2 grid w-full grid-cols-3 divide-x divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-center text-[11px]">
                  <div className="py-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">SNR</div>
                    <div className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
                      {meteor.snrDb} dB
                    </div>
                  </div>
                  <div className="py-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">Doppler</div>
                    <div className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
                      {meteor.dopplerHz} Hz
                    </div>
                  </div>
                  <div className="py-1">
                    <div className="text-[10px] text-[var(--ink-muted)]">Frames</div>
                    <div className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
                      {meteor.syncFrames}
                    </div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--ink-primary)]">{meteor.satellite}</span>
                  <span className="font-mono-tabular text-[var(--ink-secondary)]">
                    {t.decoders.meteor.elevation} {meteor.elevationDeg}°
                  </span>
                </div>
                <canvas
                  ref={meteorCanvasRef}
                  width={440}
                  height={210}
                  className="w-full rounded border border-[var(--scope-border)]"
                />
                <p className="mt-2 text-[11px] text-[var(--ink-secondary)]">
                  {t.decoders.meteor.note}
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
            <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2">
                {activeDecoderId === 'ft8' ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-medium text-[var(--ink-primary)]">
                      {t.decoders.ft8Slot}
                    </span>
                    <div className="h-1.5 w-44 overflow-hidden rounded-full bg-[var(--bg-well)]">
                      <div
                        className="h-full bg-[var(--accent)] transition-all"
                        style={{ width: `${((ft8SlotSec + 1) / 15) * 100}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular text-[var(--ink-secondary)]">
                      {ft8SlotSec}s / 15s
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[var(--ink-primary)]">
                    {t.decoders.decodedFrames}
                  </span>
                )}

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <input
                    value={tableFilter}
                    onChange={(e) => setTableFilter(e.target.value)}
                    placeholder={t.common.searchPlaceholder}
                    className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] pl-8 pr-2.5 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                {activeDecoderId === 'acars' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                      <tr>
                        {t.decoders.tables.acars.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {acars
                        .filter((m) => !tableFilter || JSON.stringify(m).toLowerCase().includes(tableFilter.toLowerCase()))
                        .map((m) => (
                          <tr key={m.id} className="text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]">
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-muted)]">{m.timeUtc}</td>
                            <td className="px-3 py-2 font-semibold text-[var(--accent)]">{m.flight}</td>
                            <td className="px-3 py-2 font-mono-tabular">{m.reg}</td>
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-secondary)]">{m.label}</td>
                            <td className="px-3 py-2 font-mono-tabular text-[11px]">{m.text}</td>
                            <td className="px-3 py-2 font-mono-tabular">{m.snrDb} dB</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                {activeDecoderId === 'dmr' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                      <tr>
                        {t.decoders.tables.dmr.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {dmr
                        .filter((r) => !tableFilter || JSON.stringify(r).toLowerCase().includes(tableFilter.toLowerCase()))
                        .map((r) => (
                          <tr key={r.id} className="text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]">
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-muted)]">{r.timeUtc}</td>
                            <td className="px-3 py-2 font-semibold text-[var(--accent)]">{r.protocol}</td>
                            <td className="px-3 py-2 font-medium">{r.talkgroup}</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.callsign}</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.slot} · CC{r.colorCode}</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.berPct}%</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.rssiDb} dB</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                {activeDecoderId === 'pocsag' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                      <tr>
                        {t.decoders.tables.pocsag.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {pocsag
                        .filter((m) => !tableFilter || JSON.stringify(m).toLowerCase().includes(tableFilter.toLowerCase()))
                        .map((m) => (
                          <tr key={m.id} className="text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]">
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-muted)]">{m.timeUtc}</td>
                            <td className="px-3 py-2 font-semibold text-[var(--accent)]">{m.protocol}</td>
                            <td className="px-3 py-2 font-mono-tabular">{m.capcode}</td>
                            <td className="px-3 py-2 font-mono-tabular text-[11px]">{m.message}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                {activeDecoderId === 'ft8' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                      <tr>
                        {t.decoders.tables.ft8.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {ft8
                        .filter((r) => !tableFilter || JSON.stringify(r).toLowerCase().includes(tableFilter.toLowerCase()))
                        .map((r) => (
                          <tr key={r.id} className="text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]">
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-muted)]">{r.utcSlot}</td>
                            <td className="px-3 py-2 font-mono-tabular font-semibold">{r.snrDb} dB</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.dtSec}s</td>
                            <td className="px-3 py-2 font-mono-tabular text-[var(--accent)]">{r.audioHz} Hz</td>
                            <td className="px-3 py-2 font-semibold">{r.callsign}</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.grid}</td>
                            <td className="px-3 py-2 font-mono-tabular">{r.message}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                {activeDecoderId === 'aprs' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                      <tr>
                        {t.decoders.tables.aprs.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {aprs
                        .filter((p) => !tableFilter || JSON.stringify(p).toLowerCase().includes(tableFilter.toLowerCase()))
                        .map((p) => (
                          <tr key={p.id} className="text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]">
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-muted)]">{p.timeUtc}</td>
                            <td className="px-3 py-2 font-semibold text-[var(--accent)]">{p.source}</td>
                            <td className="px-3 py-2 text-[var(--ink-secondary)]">{p.symbol}</td>
                            <td className="px-3 py-2 font-mono-tabular">{p.path}</td>
                            <td className="px-3 py-2 text-[11px]">{p.summary}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}

                {activeDecoderId === 'ais' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[10px] uppercase text-[var(--ink-muted)]">
                      <tr>
                        {t.decoders.tables.ais.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {ais
                        .filter((v) => !tableFilter || JSON.stringify(v).toLowerCase().includes(tableFilter.toLowerCase()))
                        .map((v) => (
                          <tr key={v.mmsi} className="text-[var(--ink-primary)] hover:bg-[var(--bg-chassis)]">
                            <td className="px-3 py-2 font-mono-tabular text-[var(--ink-muted)]">{v.mmsi}</td>
                            <td className="px-3 py-2 font-semibold text-[var(--accent)]">{v.name}</td>
                            <td className="px-3 py-2">{v.vesselType}</td>
                            <td className="px-3 py-2 font-mono-tabular">{v.sogKt} kt</td>
                            <td className="px-3 py-2 font-mono-tabular">{v.cogDeg}°</td>
                            <td className="px-3 py-2 font-mono-tabular">{v.distanceKm.toFixed(1)} km</td>
                            <td className="px-3 py-2 font-mono-tabular">{v.channel}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Quiet Native C++ Plugins Footer */}
        <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 text-[11px] text-[var(--ink-muted)]">
          <span className="truncate">
            {t.decoders.nativeModules}{' '}
            <span className="font-mono-tabular text-[var(--ink-secondary)]">
              radio · vor_receiver · pager_decoder · meteor_demodulator · atv_decoder
            </span>
          </span>
          {state.nativeDecoders.length > 0 && (
            <div className="flex gap-1.5">
              {state.nativeDecoders.map((nd) => (
                <button
                  key={nd.instance}
                  type="button"
                  onClick={() => onToggleNativeDecoder && onToggleNativeDecoder(nd.instance, !nd.enabled)}
                  className={`rounded border px-1.5 py-0.5 text-[10px] ${
                    nd.enabled
                      ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {nd.instance}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
