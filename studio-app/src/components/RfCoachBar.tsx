import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Info, Sparkles, Wand2 } from 'lucide-react';
import type { CoachDiagnostic, CoachFixPatch } from '@/rf/types';

interface RfCoachBarProps {
  diagnostics: CoachDiagnostic[];
  onApplyFix: (patch: CoachFixPatch) => void;
}

export const RfCoachBar: React.FC<RfCoachBarProps> = ({ diagnostics, onApplyFix }) => {
  const [expanded, setExpanded] = useState(false);

  if (diagnostics.length === 0) return null;
  const primary = diagnostics[0];

  const badgeStyle = (severity: CoachDiagnostic['severity']) => {
    switch (severity) {
      case 'critical':
        return 'border-rose-500/40 bg-rose-500/10 text-rose-200';
      case 'warning':
        return 'border-amber-500/40 bg-amber-500/10 text-amber-200';
      case 'tip':
        return 'border-cyan-500/35 bg-cyan-500/10 text-cyan-200';
      case 'good':
        return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200';
    }
  };

  const renderIcon = (severity: CoachDiagnostic['severity']) => {
    switch (severity) {
      case 'critical':
      case 'warning':
        return <AlertTriangle className="h-4 w-4 shrink-0" />;
      case 'tip':
        return <Info className="h-4 w-4 shrink-0" />;
      case 'good':
        return <CheckCircle2 className="h-4 w-4 shrink-0" />;
    }
  };

  return (
    <div className="border-b border-slate-800/80 bg-[#0A0E16] px-3 py-1.5">
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs ${badgeStyle(primary.severity)}`}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0 opacity-80" />
          <span className="font-semibold uppercase tracking-wider text-[10px] opacity-80">RF Coach</span>
          {renderIcon(primary.severity)}
          <span className="truncate font-semibold">{primary.title}</span>
          <span className="hidden lg:inline truncate opacity-85">— {primary.explanation}</span>
        </div>

        <div className="flex items-center gap-2">
          {primary.fixPatch && primary.fixLabel && (
            <button
              type="button"
              onClick={() => onApplyFix(primary.fixPatch!)}
              className="flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/25"
            >
              <Wand2 className="h-3 w-3" />
              {primary.fixLabel}
            </button>
          )}
          {diagnostics.length > 1 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="flex items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] font-medium hover:bg-white/10"
            >
              <span>+{diagnostics.length - 1}</span>
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          )}
        </div>
      </div>

      {expanded && diagnostics.length > 1 && (
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {diagnostics.slice(1).map((diag) => (
            <div
              key={diag.id}
              className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${badgeStyle(diag.severity)}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-semibold">
                  {renderIcon(diag.severity)}
                  <span>{diag.title}</span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-85">{diag.explanation}</p>
              </div>
              {diag.fixPatch && diag.fixLabel && (
                <button
                  type="button"
                  onClick={() => onApplyFix(diag.fixPatch!)}
                  className="shrink-0 rounded bg-white/15 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/25"
                >
                  {diag.fixLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
