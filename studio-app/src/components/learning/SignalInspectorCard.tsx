import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { DemodMode, PolarizationType, ResolvedBand } from '@/rf/types';

interface SignalInspectorCardProps {
  frequencyHz: number;
  activeBand: ResolvedBand | null;
  nearestBand: ResolvedBand | null;
  onApplyBandPreset: (band: ResolvedBand, alsoMountAntenna: boolean) => void;
  onJumpToBand: (band: ResolvedBand) => void;
}

const POL_LABEL: Record<PolarizationType, string> = {
  vertical: 'Vertical',
  horizontal: 'Horizontal',
  rhcp: 'RHCP Circular',
  lhcp: 'LHCP Circular',
  mixed: 'Mixta',
};

export const SignalInspectorCard: React.FC<SignalInspectorCardProps> = ({
  frequencyHz,
  activeBand,
  nearestBand,
  onApplyBandPreset,
  onJumpToBand,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (!activeBand) {
    return (
      <div className="flex h-9 shrink-0 items-center justify-between border-t border-[#23262F] bg-[#111216] px-3 text-xs text-[#8C93A0]">
        <span className="truncate">
          Frecuencia {(frequencyHz / 1e6).toFixed(4)} MHz sin banda asignada en tus mapas activos
        </span>
        {nearestBand && (
          <button
            type="button"
            onClick={() => onJumpToBand(nearestBand)}
            className="rounded border border-[#23262F] bg-[#171920] px-2 py-0.5 text-[11px] font-medium text-[#CBD2DC] hover:bg-[#20232C] hover:text-white"
          >
            Ir a {nearestBand.shortLabel}
          </button>
        )}
      </div>
    );
  }

  const modeBadge: DemodMode = activeBand.recommended.mode;

  return (
    <div className="shrink-0 border-t border-[#23262F] bg-[#111216]">
      {/* Collapsed 36px summary strip */}
      <div className="flex h-9 items-center justify-between gap-3 px-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: activeBand.packColor }} />
          <span className="truncate font-medium text-[#F1F3F5]">{activeBand.name}</span>
          <span className="font-mono-tabular hidden sm:inline text-[11px] text-[#7B8393]">
            {activeBand.packCode} · {modeBadge} · {POL_LABEL[activeBand.rfProfile.polarization]}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onApplyBandPreset(activeBand, false)}
            className="h-6 rounded border border-[#23262F] bg-[#171920] px-2 text-[11px] font-medium text-[#CBD2DC] transition hover:bg-[#20232C] hover:text-white"
          >
            Aplicar ({modeBadge})
          </button>
          <button
            type="button"
            onClick={() => onApplyBandPreset(activeBand, true)}
            className="hidden md:inline-flex h-6 items-center rounded border border-[#23262F] bg-[#171920] px-2 text-[11px] font-medium text-[#CBD2DC] transition hover:bg-[#20232C] hover:text-white"
          >
            + Antena ideal
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="flex h-6 items-center gap-1 rounded border border-[#23262F] bg-[#171920] px-2 text-[11px] text-[#969CA8] hover:bg-[#20232C] hover:text-white"
          >
            <span>Guía</span>
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Expandable clean hairline detail drawer */}
      {expanded && (
        <div className="border-t border-[#23262F] bg-[#0D0E12]">
          <div className="grid divide-y sm:grid-cols-3 sm:divide-y-0 sm:divide-x divide-[#23262F] text-[11px]">
            <div className="p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">Señal</div>
              <p className="mt-1 leading-relaxed text-[#CBD2DC]">{activeBand.learning.whatYouHear}</p>
            </div>
            <div className="p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
                Antena y Polarización
              </div>
              <p className="mt-1 text-[#CBD2DC]">
                {POL_LABEL[activeBand.rfProfile.polarization]} ·{' '}
                {activeBand.rfProfile.recommendedAntennas.join(', ')}
              </p>
              {activeBand.rfProfile.coaxNote && (
                <p className="mt-1 text-[#8C93A0]">{activeBand.rfProfile.coaxNote}</p>
              )}
            </div>
            <div className="p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
                Ubicación y Consejo
              </div>
              <p className="mt-1 leading-relaxed text-[#CBD2DC]">{activeBand.rfProfile.idealLocation}</p>
              {activeBand.learning.harecTopic && (
                <p className="mt-1 text-[#7CC4FF]">HAREC: {activeBand.learning.harecTopic}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
