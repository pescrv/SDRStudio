import React, { useState } from 'react';
import {
  Antenna,
  Layers,
  Lock,
  Moon,
  Pause,
  Play,
  Radio,
  Search,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { canUseDecodersWorkspace, type ExperienceMode } from '@/course/curriculum';
import { useI18n } from '@/i18n/I18nContext';
import type { EngineMode, StudioState, WorkspaceTab } from '@/engine/types';

export type ThemeMode = 'light' | 'dark';

interface TopBarProps {
  state: StudioState;
  activeTab: WorkspaceTab;
  experienceMode: ExperienceMode;
  effectiveLevel: number;
  unlockedLevel: number;
  totalXp: number;
  activeRegionCode: string;
  theme: ThemeMode;
  activePackCount: number;
  onChangeTab: (tab: WorkspaceTab) => void;
  onChangeExperienceMode: (mode: ExperienceMode) => void;
  onOpenStation: () => void;
  onToggleTheme: () => void;
  onTuneFreq: (freqHz: number) => void;
  onTogglePlay: () => void;
  onToggleAudio: () => void;
  onSetVolume: (vol: number) => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onOpenBandplans: () => void;
  onOpenCommandPalette: () => void;
}

const DIGIT_POWERS = [1e9, 1e8, 1e7, 1e6, 1e5, 1e4, 1e3, 1e2, 1e1, 1e0];

export const TopBar: React.FC<TopBarProps> = ({
  state,
  activeTab,
  experienceMode,
  effectiveLevel,
  unlockedLevel,
  totalXp,
  activeRegionCode,
  theme,
  activePackCount,
  onChangeTab,
  onChangeExperienceMode,
  onOpenStation,
  onToggleTheme,
  onTuneFreq,
  onTogglePlay,
  onToggleAudio,
  onSetVolume,
  onChangeEngineMode,
  onOpenBandplans,
  onOpenCommandPalette,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [editingDirect, setEditingDirect] = useState(false);
  const [directInput, setDirectInput] = useState('');

  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const tunedHz = Math.max(0, Math.round(state.centerFreqHz + (activeVfo?.offsetHz ?? 0)));
  const digits = DIGIT_POWERS.map((pow) => Math.floor(tunedHz / pow) % 10);

  const nudgeDigit = (index: number, delta: number) => {
    const next = Math.max(10_000, Math.min(2_200_000_000, tunedHz + delta * DIGIT_POWERS[index]));
    onTuneFreq(next);
  };

  const commitDirectFreq = () => {
    const raw = directInput.trim().toLowerCase();
    setEditingDirect(false);
    if (!raw) return;
    const match = raw.match(/^([\d.,]+)\s*(ghz|mhz|khz|hz)?$/);
    if (!match) return;
    const num = parseFloat(match[1].replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return;
    const unit = match[2];
    let hz = num;
    if (unit === 'ghz') hz = num * 1e9;
    else if (unit === 'mhz' || (!unit && num < 3000)) hz = num * 1e6;
    else if (unit === 'khz') hz = num * 1e3;
    onTuneFreq(Math.round(hz));
  };

  const statusDot =
    state.engineMode === 'sandbox'
      ? 'bg-[var(--accent)]'
      : state.bridgeStatus === 'connected'
        ? 'bg-emerald-500'
        : state.bridgeStatus === 'connecting'
          ? 'bg-amber-500 animate-pulse'
          : 'bg-rose-500';

  const tabs: Array<{ id: WorkspaceTab; label: string; locked: boolean; unlockAt: number }> = [
    { id: 'radio', label: t.topbar.tabs.radio, locked: false, unlockAt: 1 },
    {
      id: 'decoders',
      label: t.topbar.tabs.decoders,
      locked: !canUseDecodersWorkspace(effectiveLevel),
      unlockAt: 5,
    },
  ];

  return (
    <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 select-none">
      {/* Left: Brand, Transport, Digital VFO Readout */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Radio className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-[13px] font-semibold tracking-tight text-[var(--ink-primary)]">
            SDRStudio
          </span>
        </div>

        <div className="h-4 w-px bg-[var(--border-subtle)]" />

        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded border px-2 text-[11px] font-medium transition ${
            state.running
              ? 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
              : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
          }`}
          title={state.running ? t.topbar.pauseTitle : t.topbar.playTitle}
        >
          {state.running ? (
            <Pause className="h-3 w-3 text-[var(--accent)]" />
          ) : (
            <Play className="h-3 w-3 text-[var(--accent)]" />
          )}
          <span>{state.running ? t.common.live : t.common.pause}</span>
        </button>

        {/* Tactile Recessed Frequency Readout */}
        <div className="flex h-7 items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2">
          {editingDirect ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitDirectFreq();
              }}
            >
              <input
                autoFocus
                value={directInput}
                onChange={(e) => setDirectInput(e.target.value)}
                onBlur={commitDirectFreq}
                placeholder="145.800 mhz"
                className="font-mono-tabular w-32 bg-transparent text-xs font-semibold text-[var(--ink-primary)] outline-none"
              />
            </form>
          ) : (
            <div className="flex items-baseline gap-px">
              {digits.map((digit, idx) => {
                const isLeadingZero = idx < 3 && tunedHz < DIGIT_POWERS[idx];
                const sep = idx === 1 || idx === 4 || idx === 7 ? '.' : null;
                return (
                  <React.Fragment key={idx}>
                    {sep && (
                      <span className="font-mono-tabular px-0.5 text-xs text-[var(--ink-muted)]">
                        {sep}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => nudgeDigit(idx, 1)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        nudgeDigit(idx, -1);
                      }}
                      onWheel={(e) => {
                        e.preventDefault();
                        nudgeDigit(idx, e.deltaY < 0 ? 1 : -1);
                      }}
                      title={t.topbar.digitTitle}
                      className={`font-mono-tabular rounded px-0.5 text-[14px] font-semibold transition hover:bg-[var(--bg-panel)] hover:text-[var(--accent)] ${
                        isLeadingZero
                          ? 'text-[var(--border-strong)]'
                          : idx < 4
                            ? 'text-[var(--ink-primary)]'
                            : idx < 7
                              ? 'text-[var(--ink-secondary)]'
                              : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {digit}
                    </button>
                  </React.Fragment>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setDirectInput((tunedHz / 1e6).toFixed(4));
                  setEditingDirect(true);
                }}
                title={t.topbar.manualFreqTitle}
                className="ml-1 whitespace-nowrap rounded px-1 py-0.5 text-[10px] font-medium text-[var(--ink-muted)] hover:bg-[var(--bg-panel)] hover:text-[var(--ink-primary)]"
              >
                MHz
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center: Clean 2-Tab Primary Navigation (Radio | Decoders) */}
      <nav className="flex h-7 items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-well)] p-0.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tab.locked}
              onClick={() => onChangeTab(tab.id)}
              title={
                tab.locked
                  ? `${t.topbar.lockedTabHint} ${tab.unlockAt}`
                  : tab.label
              }
              className={`flex h-6 items-center gap-1 whitespace-nowrap rounded-xs px-3 text-xs font-medium transition ${
                active
                  ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                  : tab.locked
                    ? 'cursor-not-allowed text-[var(--ink-muted)] opacity-55'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.locked && <Lock className="h-2.5 w-2.5" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Pro/Learn Optional Toggle, Station, Maps, Search, Language, Theme, Engine */}
      <div className="flex items-center gap-1.5">
        <div
          className="flex h-7 items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-well)] p-0.5"
          title={t.topbar.learnToggleTitle}
        >
          <button
            type="button"
            onClick={() => onChangeExperienceMode('pro')}
            title={t.topbar.modeProTitle}
            className={`h-6 whitespace-nowrap rounded-xs px-2 text-[11px] font-medium transition ${
              experienceMode === 'pro'
                ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {t.topbar.modePro}
          </button>
          <button
            type="button"
            onClick={() => onChangeExperienceMode('course')}
            title={t.topbar.modeCourseTitle}
            className={`h-6 whitespace-nowrap rounded-xs px-2 text-[11px] font-medium transition ${
              experienceMode === 'course'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {experienceMode === 'course' ? (
              <span className="font-mono-tabular">
                {t.course.rankShort}
                {unlockedLevel} · {totalXp} {t.course.xpUnit}
              </span>
            ) : (
              t.topbar.modeLearn
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenStation}
          className="flex h-7 items-center gap-1 whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
          title={t.topbar.stationTitle}
        >
          <Antenna className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span className="hidden lg:inline">{t.topbar.station}</span>
          <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
            {activeRegionCode}
          </span>
        </button>

        <div className="hidden xl:flex h-7 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2">
          <button
            type="button"
            onClick={onToggleAudio}
            className={`transition ${
              state.audioEnabled
                ? 'text-[var(--accent)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
            title={state.audioEnabled ? t.topbar.audioMuteTitle : t.topbar.audioUnmuteTitle}
          >
            {state.audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={state.audioVolume}
            onChange={(e) => onSetVolume(parseFloat(e.target.value))}
            className="w-10"
            title={t.topbar.volumeTitle}
          />
        </div>

        <button
          type="button"
          onClick={onOpenBandplans}
          className="flex h-7 items-center gap-1 whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
          title={t.topbar.mapsTitle}
        >
          <Layers className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
          <span className="hidden sm:inline">{t.topbar.maps}</span>
          <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
            {activePackCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex h-7 items-center gap-1 whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] text-[var(--ink-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          title={t.topbar.cmdTitle}
        >
          <Search className="h-3 w-3" />
          <kbd className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">⌘K</kbd>
        </button>

        <button
          type="button"
          onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
          title={t.common.languageLabel}
          className="flex h-7 items-center whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 font-mono-tabular text-[10px] font-semibold uppercase text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
        >
          {locale}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'light' ? t.common.themeDark : t.common.themeLight}
          className="flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
        >
          {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => onChangeEngineMode(state.engineMode === 'sandbox' ? 'bridge' : 'sandbox')}
          className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[11px] font-medium text-[var(--ink-primary)] transition hover:border-[var(--border-strong)]"
          title={t.topbar.engineTitle}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
          <span>{state.engineMode === 'sandbox' ? t.topbar.sandbox : t.topbar.bridge}</span>
        </button>
      </div>
    </header>
  );
};
