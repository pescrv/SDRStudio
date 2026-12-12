import React, { useState } from 'react';
import { AlertTriangle, Check, ChevronUp, Wrench } from 'lucide-react';
import { canUseRfCoach } from '@/course/curriculum';
import type { StationTab, StudioState } from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';
import { calcCoaxLossDb, getAntennaById, getLocationById } from '@/rf/antennaPhysics';
import type { CoachDiagnostic, CoachFixPatch } from '@/rf/types';

interface StatusBarProps {
  state: StudioState;
  diagnostics: CoachDiagnostic[];
  activePackCodes: string[];
  effectiveLevel: number;
  onApplyFix: (patch: CoachFixPatch) => void;
  onOpenStation: (tab?: StationTab) => void;
  onOpenCoach?: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  state,
  diagnostics,
  activePackCodes,
  effectiveLevel,
  onApplyFix,
  onOpenStation,
  onOpenCoach,
}) => {
  const { t } = useI18n();
  const [popoverOpen, setPopoverOpen] = useState(false);

  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const tunedHz = state.centerFreqHz + (activeVfo?.offsetHz ?? 0);

  const ant = getAntennaById(state.antennaId);
  const loc = getLocationById(state.locationId);
  const antLabel = t.antennaLab.antennas[ant.id]?.shortName ?? ant.shortName;
  const locLabel = t.antennaLab.locations[loc.id] ?? loc.shortName;
  const coaxLossDb = calcCoaxLossDb(state.coaxId, state.coaxLengthM, tunedHz);

  const coachUnlocked = canUseRfCoach(effectiveLevel);

  const actionable = diagnostics.filter((d) => d.severity === 'critical' || d.severity === 'warning');
  const primaryAlert = actionable[0] ?? diagnostics[0];
  const hasAlert = actionable.length > 0 && coachUnlocked;

  const toggleCoachPopover = () => {
    setPopoverOpen((prev) => {
      const next = !prev;
      if (next && onOpenCoach) onOpenCoach();
      return next;
    });
  };

  return (
    <footer className="relative flex h-7 shrink-0 items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-[11px] text-[var(--ink-secondary)] select-none">
      {/* Left: Contextual Physical Setup (always clickable -> opens StationDrawer) & Active Bandplan Layers */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onOpenStation('polarization')}
          className="flex items-center gap-1.5 whitespace-nowrap text-[var(--ink-primary)] transition hover:text-[var(--accent)]"
          title={t.statusBar.antennaConfigTitle}
        >
          <span>{antLabel}</span>
          <span className="text-[var(--ink-muted)]">·</span>
          <span className="uppercase">{state.rxPolarization}</span>
          <span className="text-[var(--ink-muted)]">·</span>
          <span>
            {locLabel} ({state.antennaHeightM}m)
          </span>
          <span className="hidden lg:inline font-mono-tabular text-[10px] text-[var(--ink-muted)]">
            · -{coaxLossDb} dB {state.coaxId.toUpperCase()}
          </span>
        </button>

        <div className="hidden md:flex items-center gap-1 text-[10px] text-[var(--ink-muted)] truncate">
          <span>{t.statusBar.layers}</span>
          <span className="font-mono-tabular text-[var(--ink-secondary)]">
            {activePackCodes.join(' · ')}
          </span>
        </div>
      </div>

      {/* Right: Signal telemetry + Quiet RF Coach indicator */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-2 font-mono-tabular text-[11px]">
          <span>
            {t.statusBar.peak}{' '}
            <strong className="font-medium text-[var(--ink-primary)]">{state.signalPeakDb}</strong>
          </span>
          <span className="text-[var(--border-strong)]">/</span>
          <span>
            {t.statusBar.noise}{' '}
            <strong className="font-medium text-[var(--ink-secondary)]">
              {state.noiseFloorDb} dBFS
            </strong>
          </span>
          <span className="text-[var(--border-strong)]">·</span>
          <span>
            {t.statusBar.snr}{' '}
            <strong className="font-medium text-[var(--accent)]">
              {state.snrDb.toFixed(1)} dB
            </strong>
          </span>
        </div>

        <div className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <div className="flex items-center gap-1.5">
          {!coachUnlocked ? (
            <span className="text-[10px] text-[var(--ink-muted)]">{t.statusBar.learningHint}</span>
          ) : hasAlert && primaryAlert ? (
            <>
              <button
                type="button"
                onClick={toggleCoachPopover}
                className={`flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                  primaryAlert.severity === 'critical'
                    ? 'bg-[var(--danger-bg)] text-[var(--danger-fg)]'
                    : 'bg-[var(--warn-bg)] text-[var(--warn-fg)]'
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
                  className="flex items-center gap-1 whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <Wrench className="h-2.5 w-2.5 text-[var(--accent)]" />
                  {primaryAlert.fixLabel}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={toggleCoachPopover}
              className="flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)] transition hover:bg-[var(--bg-chassis)] hover:text-[var(--ink-primary)]"
            >
              <Check className="h-3 w-3 text-[var(--success-fg)]" />
              <span>{t.statusBar.rfOk}</span>
              <ChevronUp className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      </div>

      {/* Diagnostics upward popover */}
      {popoverOpen && coachUnlocked && (
        <div className="absolute right-3 bottom-8 z-40 w-96 rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              {t.statusBar.rfCoachTitle}
            </span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {t.common.close}
            </button>
          </div>
          <div className="space-y-2">
            {diagnostics.map((diag) => (
              <div
                key={diag.id}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`font-medium ${
                      diag.severity === 'critical'
                        ? 'text-[var(--danger-fg)]'
                        : diag.severity === 'warning'
                          ? 'text-[var(--warn-fg)]'
                          : diag.severity === 'tip'
                            ? 'text-[var(--accent-ink)]'
                            : 'text-[var(--success-fg)]'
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
                      className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                    >
                      {diag.fixLabel}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {diag.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </footer>
  );
};
