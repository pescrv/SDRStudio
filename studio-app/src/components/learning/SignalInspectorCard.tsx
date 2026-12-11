import React from 'react';
import {
  Antenna,
  BookOpen,
  Compass,
  Lightbulb,
  MapPin,
  Radio,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { AntennaId, DemodMode, PolarizationType, ResolvedBand } from '@/rf/types';

interface SignalInspectorCardProps {
  frequencyHz: number;
  activeBand: ResolvedBand | null;
  nearestBand: ResolvedBand | null;
  onApplyBandPreset: (band: ResolvedBand, alsoMountAntenna: boolean) => void;
  onJumpToBand: (band: ResolvedBand) => void;
}

const POL_LABEL: Record<PolarizationType, string> = {
  vertical: 'Vertical (V)',
  horizontal: 'Horizontal (H)',
  rhcp: 'Circular Derecha (RHCP)',
  lhcp: 'Circular Izquierda (LHCP)',
  mixed: 'Mixta / Variable',
};

export const SignalInspectorCard: React.FC<SignalInspectorCardProps> = ({
  frequencyHz,
  activeBand,
  nearestBand,
  onApplyBandPreset,
  onJumpToBand,
}) => {
  if (!activeBand) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-slate-200">
            <Compass className="h-4 w-4 text-cyan-400" />
            <span>Explorador de Señal ({(frequencyHz / 1e6).toFixed(4)} MHz)</span>
          </div>
          {nearestBand && (
            <button
              type="button"
              onClick={() => onJumpToBand(nearestBand)}
              className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/30"
            >
              Ir a banda cercana: {nearestBand.shortLabel}
            </button>
          )}
        </div>
        <p className="mt-2 text-slate-400">
          Esta frecuencia no coincide con ninguna banda de tus mapas activos. Activa más regiones/temáticas en{' '}
          <strong className="text-slate-200">Mapas</strong> o usa <strong className="text-slate-200">Ctrl+K</strong> para
          saltar a una banda interesante.
        </p>
      </div>
    );
  }

  const diffColor =
    activeBand.learning.difficulty === 'beginner'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : activeBand.learning.difficulty === 'intermediate'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-rose-500/15 text-rose-300 border-rose-500/30';

  const modeBadge: DemodMode = activeBand.recommended.mode;
  const primaryAntenna = (activeBand.rfProfile.recommendedAntennas[0] ?? 'quarter-wave') as AntennaId;

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-[#0B1018] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: activeBand.packColor }} />
            <h3 className="text-sm font-bold text-white">{activeBand.name}</h3>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
              {activeBand.packCode}
            </span>
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${diffColor}`}>
              {activeBand.learning.difficulty}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{activeBand.learning.summary}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onApplyBandPreset(activeBand, false)}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Configurar VFO ({modeBadge})
          </button>
          <button
            type="button"
            onClick={() => onApplyBandPreset(activeBand, true)}
            className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            title={`También monta antena ${primaryAntenna} y ajusta polarización`}
          >
            <Antenna className="h-3.5 w-3.5" />
            VFO + Antena ideal
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2.5 md:grid-cols-3 text-xs">
        <div className="rounded-xl border border-slate-800/80 bg-[#080B11] p-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
            <Radio className="h-3.5 w-3.5" />
            Qué escucharás
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{activeBand.learning.whatYouHear}</p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#080B11] p-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-amber-300">
            <Antenna className="h-3.5 w-3.5" />
            Antena & Polarización
          </div>
          <p className="mt-1 text-[11px] text-slate-300">
            Polarización: <strong className="text-white">{POL_LABEL[activeBand.rfProfile.polarization]}</strong>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Antenas: {activeBand.rfProfile.recommendedAntennas.join(', ')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#080B11] p-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
            <MapPin className="h-3.5 w-3.5" />
            Ubicación & Propagación
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{activeBand.rfProfile.idealLocation}</p>
          {activeBand.rfProfile.coaxNote && (
            <p className="mt-1 text-[10px] text-amber-300/90">Coaxial: {activeBand.rfProfile.coaxNote}</p>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 text-slate-300">
          <Lightbulb className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>{activeBand.learning.tips[0]}</span>
        </div>
        {activeBand.learning.harecTopic && (
          <span className="flex items-center gap-1 rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-200">
            <BookOpen className="h-3 w-3" />
            HAREC: {activeBand.learning.harecTopic}
          </span>
        )}
        {!activeBand.learning.harecTopic && (
          <span className="flex items-center gap-1 text-[10px] text-slate-500">
            <Sparkles className="h-3 w-3" />
            {activeBand.rfProfile.propagation}
          </span>
        )}
      </div>
    </div>
  );
};
