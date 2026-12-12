import React, { useMemo, useState } from 'react';
import { Antenna, ChevronDown, ChevronUp, Star } from 'lucide-react';
import type { StationTab } from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';
import {
  calcAntennaDimensions,
  calcPolarizationLossDb,
  formatLengthMeters,
} from '@/rf/antennaPhysics';
import type { DemodMode, PolarizationType, ResolvedBand } from '@/rf/types';

interface SignalInspectorCardProps {
  frequencyHz: number;
  rxPolarization: PolarizationType;
  activeBand: ResolvedBand | null;
  nearestBand: ResolvedBand | null;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onApplyBandPreset: (band: ResolvedBand, alsoMountAntenna: boolean) => void;
  onJumpToBand: (band: ResolvedBand) => void;
  onOpenStation: (tab?: StationTab) => void;
}

export const SignalInspectorCard: React.FC<SignalInspectorCardProps> = ({
  frequencyHz,
  rxPolarization,
  activeBand,
  nearestBand,
  isBookmarked,
  onToggleBookmark,
  onApplyBandPreset,
  onJumpToBand,
  onOpenStation,
}) => {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const dims = useMemo(() => calcAntennaDimensions(frequencyHz), [frequencyHz]);
  const quarterStr = formatLengthMeters(dims.quarterWaveMonopoleM);

  if (!activeBand) {
    return (
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-xs text-[var(--ink-secondary)]">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate">
            {t.inspector.unassignedFreq} {(frequencyHz / 1e6).toFixed(4)} MHz{' '}
            {t.inspector.unassignedSuffix}
          </span>
          <button
            type="button"
            onClick={() => onOpenStation('wavelength')}
            className="hidden sm:inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {t.inspector.quarterWaveHint} {quarterStr}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleBookmark}
            title={isBookmarked ? t.inspector.bookmarkSaved : t.inspector.bookmarkAdd}
            className={`flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] transition ${
              isBookmarked
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Star className={`h-3 w-3 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
          {nearestBand && (
            <button
              type="button"
              onClick={() => onJumpToBand(nearestBand)}
              className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              {t.inspector.goTo} {nearestBand.shortLabel}
            </button>
          )}
        </div>
      </div>
    );
  }

  const modeBadge: DemodMode = activeBand.recommended.mode;
  const polLabel = t.inspector.polarization[activeBand.rfProfile.polarization];
  const polLossDb = calcPolarizationLossDb(activeBand.rfProfile.polarization, rxPolarization);
  const hasPolMismatch = polLossDb <= -6;

  return (
    <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      {/* Collapsed 32px summary strip with contextual RF antenna & λ/4 hint */}
      <div className="flex h-8 items-center justify-between gap-3 px-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: activeBand.packColor }}
          />
          <span className="truncate font-medium text-[var(--ink-primary)]">{activeBand.name}</span>
          <span className="font-mono-tabular hidden sm:inline text-[11px] text-[var(--ink-muted)]">
            {activeBand.packCode} · {modeBadge} · {polLabel}
          </span>

          {/* Contextual Antenna Hints (click opens Station Drawer) */}
          <button
            type="button"
            onClick={() => onOpenStation('wavelength')}
            className="hidden lg:inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {t.inspector.quarterWaveHint} {quarterStr}
          </button>
          <button
            type="button"
            onClick={() => onOpenStation('polarization')}
            className={`hidden md:inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] transition ${
              hasPolMismatch
                ? 'border-[var(--warn-fg)]/40 bg-[var(--warn-bg)] text-[var(--warn-fg)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--success-fg)] hover:border-[var(--border-strong)]'
            }`}
          >
            <Antenna className="h-2.5 w-2.5" />
            <span>
              {hasPolMismatch ? `${t.inspector.polMismatch} ${polLossDb} dB` : t.inspector.polOk}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleBookmark}
            title={isBookmarked ? t.inspector.bookmarkSaved : t.inspector.bookmarkAdd}
            className={`flex h-6 items-center gap-1 rounded border px-1.5 text-[10px] transition ${
              isBookmarked
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Star className={`h-3 w-3 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onApplyBandPreset(activeBand, false)}
            className="h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
          >
            {t.inspector.applyMode} ({modeBadge})
          </button>
          <button
            type="button"
            onClick={() => onApplyBandPreset(activeBand, true)}
            className="hidden md:inline-flex h-6 items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
          >
            {t.inspector.plusIdealAntenna}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <span>{t.inspector.guide}</span>
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Expandable clean hairline detail drawer */}
      {expanded && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-chassis)]">
          <div className="grid divide-y sm:grid-cols-3 sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] text-[11px]">
            <div className="p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.inspector.signal}
              </div>
              <p className="mt-1 leading-relaxed text-[var(--ink-primary)]">
                {activeBand.learning.whatYouHear}
              </p>
            </div>
            <div className="p-3">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <span>{t.inspector.antennaAndPol}</span>
                <button
                  type="button"
                  onClick={() => onOpenStation('catalog')}
                  className="text-[var(--accent)] hover:underline normal-case font-medium"
                >
                  {t.inspector.openStation} →
                </button>
              </div>
              <p className="mt-1 text-[var(--ink-primary)]">
                {polLabel} · {quarterStr} (λ/4) · {activeBand.rfProfile.recommendedAntennas.join(', ')}
              </p>
              {activeBand.rfProfile.coaxNote && (
                <p className="mt-1 text-[var(--ink-secondary)]">{activeBand.rfProfile.coaxNote}</p>
              )}
            </div>
            <div className="p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.inspector.locationAndTip}
              </div>
              <p className="mt-1 leading-relaxed text-[var(--ink-primary)]">
                {activeBand.rfProfile.idealLocation}
              </p>
              {activeBand.learning.harecTopic && (
                <p className="mt-1 text-[var(--accent-ink)]">
                  {t.inspector.harecLabel}: {activeBand.learning.harecTopic}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
