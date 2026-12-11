import React, { useState } from 'react';
import { AlertTriangle, Check, ChevronUp, Wrench } from 'lucide-react';
import { getAntennaById, getLocationById } from '@/rf/antennaPhysics';
import type { CoachDiagnostic, CoachFixPatch } from '@/rf/types';
import type { StudioState } from '@/engine/types';

interface StatusBarProps {
  state: StudioState;
  diagnostics: CoachDiagnostic[];
  activePackCodes: string[];
  onApplyFix: (patch: CoachFixPatch) => void;
  onOpenAntennaLab: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  state,
  diagnostics,
  activePackCodes,
  onApplyFix,
  onOpenAntennaLab,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);

  const ant = getAntennaById(state.antennaId);
  const loc = getLocationById(state.locationId);

  const actionable = diagnostics.filter((d) => d.severity === 'critical' || d.severity === 'warning');
  const primaryAlert = actionable[0] ?? diagnostics[0];
  const hasAlert = actionable.length > 0;

  return (
    <footer className="relative flex h-7 shrink-0 items-center justify-between gap-3 border-t border-[#23262F] bg-[#111216] px-3 text-[11px] text-[#969CA8] select-none">
      {/* Left: Physical setup & Active bandplan layers */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenAntennaLab}
          className="flex items-center gap-1.5 whitespace-nowrap text-[#CBD2DC] transition hover:text-white"
          title="Abrir configuración de Antena, Polarización y Ubicación"
        >
          <span>{ant.shortName}</span>
          <span className="text-[#5E6472]">·</span>
          <span className="uppercase">{state.rxPolarization}</span>
          <span className="text-[#5E6472]">·</span>
          <span>
            {loc.shortName} ({state.antennaHeightM}m)
          </span>
        </button>

        <div className="hidden md:flex items-center gap-1 text-[10px] text-[#5E6472] truncate">
          <span>Capas:</span>
          <span className="font-mono-tabular text-[#8C93A0]">{activePackCodes.join(' · ')}</span>
        </div>
      </div>

      {/* Right: Signal telemetry + Quiet RF Coach indicator */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-2 font-mono-tabular text-[11px]">
          <span>
            Pico <strong className="font-medium text-[#E2E8F0]">{state.signalPeakDb}</strong>
          </span>
          <span className="text-[#4A505E]">/</span>
          <span>
            Ruido <strong className="font-medium text-[#969CA8]">{state.noiseFloorDb} dBFS</strong>
          </span>
          <span className="text-[#4A505E]">·</span>
          <span>
            SNR <strong className="font-medium text-[#3B9EFF]">{state.snrDb.toFixed(1)} dB</strong>
          </span>
        </div>

        <div className="h-3.5 w-px bg-[#23262F]" />

        <div className="flex items-center gap-1.5">
          {hasAlert && primaryAlert ? (
            <>
              <button
                type="button"
                onClick={() => setPopoverOpen((p) => !p)}
                className={`flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                  primaryAlert.severity === 'critical'
                    ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                    : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span className="max-w-[200px] truncate">{primaryAlert.title}</span>
                {diagnostics.length > 1 && <span>({diagnostics.length})</span>}
              </button>
              {primaryAlert.fixPatch && primaryAlert.fixLabel && (
                <button
                  type="button"
                  onClick={() => onApplyFix(primaryAlert.fixPatch!)}
                  className="flex items-center gap-1 whitespace-nowrap rounded bg-[#20232C] px-1.5 py-0.5 text-[10px] font-medium text-[#F1F3F5] hover:bg-[#2A2F3B]"
                >
                  <Wrench className="h-2.5 w-2.5 text-[#3B9EFF]" />
                  {primaryAlert.fixLabel}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => setPopoverOpen((p) => !p)}
              className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-[#8C93A0] transition hover:bg-[#171920] hover:text-[#F1F3F5]"
            >
              <Check className="h-3 w-3 text-emerald-400" />
              <span>RF OK</span>
              <ChevronUp className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      </div>

      {/* Diagnostics upward popover */}
      {popoverOpen && (
        <div className="absolute right-3 bottom-8 z-40 w-96 rounded-lg border border-[#282C37] bg-[#14161D] p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-[#23262F] pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#CBD2DC]">
              Diagnóstico de Cadena RF
            </span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="text-[11px] text-[#7B8393] hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <div className="space-y-2">
            {diagnostics.map((diag) => (
              <div key={diag.id} className="rounded border border-[#23262F] bg-[#111216] p-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`font-medium ${
                      diag.severity === 'critical'
                        ? 'text-rose-300'
                        : diag.severity === 'warning'
                          ? 'text-amber-300'
                          : diag.severity === 'tip'
                            ? 'text-[#7CC4FF]'
                            : 'text-emerald-300'
                    }`}
                  >
                    {diag.title}
                  </span>
                  {diag.fixPatch && diag.fixLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyFix(diag.fixPatch!);
                        setPopoverOpen(false);
                      }}
                      className="shrink-0 rounded bg-[#20232C] px-2 py-0.5 text-[10px] font-medium text-[#F1F3F5] hover:bg-[#3B9EFF]/25"
                    >
                      {diag.fixLabel}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#969CA8]">{diag.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </footer>
  );
};
