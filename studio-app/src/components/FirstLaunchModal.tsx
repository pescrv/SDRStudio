import React, { useState } from 'react';
import { Compass, GraduationCap, Radio, Sliders } from 'lucide-react';
import type { ExperienceMode, StationCapabilities } from '@/course/curriculum';
import { useI18n } from '@/i18n/I18nContext';
import type { BandplanPack } from '@/rf/types';

interface FirstLaunchModalProps {
  open: boolean;
  initialMode: ExperienceMode;
  initialRegionId: string;
  regionPacks: BandplanPack[];
  initialCapabilities: StationCapabilities;
  onComplete: (mode: ExperienceMode, regionId: string, caps: StationCapabilities) => void;
}

export const FirstLaunchModal: React.FC<FirstLaunchModalProps> = ({
  open,
  initialMode,
  initialRegionId,
  regionPacks,
  initialCapabilities,
  onComplete,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [selectedMode, setSelectedMode] = useState<ExperienceMode>(initialMode);
  const [regionId, setRegionId] = useState<string>(initialRegionId);
  const [caps, setCaps] = useState<StationCapabilities>(initialCapabilities);

  if (!open) return null;

  const toggleCap = (key: keyof StationCapabilities) => {
    setCaps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-xl rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden">
        {/* Crisp Instrument Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[var(--accent)]">
              <Radio className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[var(--ink-primary)]">
                SDRStudio
              </h2>
              <p className="text-[11px] text-[var(--ink-secondary)]">{t.onboarding.title}</p>
            </div>
          </div>

          <div className="flex rounded border border-[var(--border-subtle)] bg-[var(--bg-well)] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`rounded px-2 py-0.5 font-medium transition ${
                locale === 'en'
                  ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale('es')}
              className={`rounded px-2 py-0.5 font-medium transition ${
                locale === 'es'
                  ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              ES
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4 text-xs">
          <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
            {t.onboarding.subtitle}
          </p>

          {/* 1. Optional Learning vs Direct Pro */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.onboarding.modeHeading}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelectedMode('pro')}
                className={`flex flex-col items-start gap-1 rounded border p-3 text-left transition ${
                  selectedMode === 'pro'
                    ? 'border-[var(--accent)] bg-[var(--bg-well)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                    <Sliders className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {t.onboarding.proTitle}
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--ink-secondary)]">
                    {t.onboarding.proBadge}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {t.onboarding.proDesc}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode('course')}
                className={`flex flex-col items-start gap-1 rounded border p-3 text-left transition ${
                  selectedMode === 'course'
                    ? 'border-[var(--accent)] bg-[var(--bg-well)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                    <GraduationCap className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {t.onboarding.courseTitle}
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--ink-secondary)]">
                    {t.onboarding.courseBadge}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {t.onboarding.courseDesc}
                </p>
              </button>
            </div>
          </div>

          {/* 2. Pre-generated Regional Bandplan */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Compass className="h-3 w-3" />
                {t.onboarding.regionHeading}
              </span>
              <span className="text-[10px] text-[var(--ink-muted)]">{t.onboarding.regionHint}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {regionPacks.map((pack) => {
                const active = pack.id === regionId;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setRegionId(pack.id)}
                    className={`flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] transition ${
                      active
                        ? 'border-[var(--active-bg)] bg-[var(--active-bg)] font-medium text-[var(--active-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                    }`}
                    title={pack.description}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: pack.color }}
                    />
                    <span>{pack.code}</span>
                    <span className="hidden sm:inline opacity-75">· {pack.bands.length} bands</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Station Gear & Location Capabilities */}
          <div className="space-y-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              {t.onboarding.gearHeading}
            </div>
            <p className="text-[11px] text-[var(--ink-secondary)]">{t.onboarding.gearHint}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(
                [
                  { key: 'hasHf', label: t.onboarding.gearHf },
                  { key: 'hasOutdoorAccess', label: t.onboarding.gearOutdoor },
                  { key: 'nearCoast', label: t.onboarding.gearCoast },
                ] as const
              ).map((item) => {
                const enabled = caps[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleCap(item.key)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                      enabled
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {enabled ? '✓ ' : '+ '}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-4 py-2.5">
          <span className="text-[10px] text-[var(--ink-muted)]">{t.onboarding.changeAnytimeNote}</span>
          <button
            type="button"
            onClick={() => onComplete(selectedMode, regionId, caps)}
            className="h-8 rounded bg-[var(--accent)] px-4 text-xs font-semibold text-white transition hover:opacity-90"
          >
            {selectedMode === 'pro' ? t.onboarding.launchPro : t.onboarding.launchCourse}
          </button>
        </div>
      </div>
    </div>
  );
};
