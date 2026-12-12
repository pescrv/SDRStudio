import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Play,
  SkipForward,
  X,
} from 'lucide-react';
import {
  COURSE_OBJECTIVES,
  COURSE_RANKS,
  TOTAL_POSSIBLE_XP,
  getObjectiveAvailability,
  getRankXpWindow,
  type CourseGuideSetup,
  type StationCapabilities,
} from '@/course/curriculum';
import type { EngineMode } from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';

interface CourseRailProps {
  completedStepIds: string[];
  totalXp: number;
  unlockedLevel: number;
  graduated: boolean;
  engineMode: EngineMode;
  capabilities: StationCapabilities;
  onChangeCapabilities: (caps: StationCapabilities) => void;
  onGuideMe: (setup: CourseGuideSetup) => void;
  onSkipStep: (stepId: string) => void;
  onSwitchToPro: () => void;
}

type LogbookFilter = 'setup' | 'all' | 'done';

export const CourseRail: React.FC<CourseRailProps> = ({
  completedStepIds,
  totalXp,
  unlockedLevel,
  graduated,
  engineMode,
  capabilities,
  onChangeCapabilities,
  onGuideMe,
  onSkipStep,
  onSwitchToPro,
}) => {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [logbookOpen, setLogbookOpen] = useState(false);
  const [filter, setFilter] = useState<LogbookFilter>('setup');

  const completedSet = useMemo(() => new Set(completedStepIds), [completedStepIds]);
  const xpWindow = useMemo(() => getRankXpWindow(totalXp), [totalXp]);
  const progressPct = xpWindow.nextRankMinXp
    ? Math.min(100, Math.round((xpWindow.xpIntoRank / xpWindow.xpSpan) * 100))
    : 100;

  // Prefer an incomplete objective that fits the user's real setup first
  const nextObjective = useMemo(() => {
    const eligible = COURSE_OBJECTIVES.filter(
      (obj) => obj.minRank <= unlockedLevel && !completedSet.has(obj.id)
    );
    const matchesSetup = eligible.find(
      (obj) => getObjectiveAvailability(obj, capabilities, engineMode) === 'available'
    );
    return matchesSetup ?? eligible[0] ?? COURSE_OBJECTIVES[COURSE_OBJECTIVES.length - 1];
  }, [capabilities, completedSet, engineMode, unlockedLevel]);

  const objectiveMap = t.course.objectives as Record<
    string,
    { title: string; goal: string; hint: string } | undefined
  >;
  const activeCopy = objectiveMap[nextObjective.id];
  const doneCount = COURSE_OBJECTIVES.filter((o) => completedSet.has(o.id)).length;
  const totalCount = COURSE_OBJECTIVES.length;

  const filteredObjectives = useMemo(() => {
    return COURSE_OBJECTIVES.filter((obj) => {
      const isDone = completedSet.has(obj.id);
      const avail = getObjectiveAvailability(obj, capabilities, engineMode);
      if (filter === 'done') return isDone;
      if (filter === 'setup') return avail === 'available' || engineMode === 'sandbox' || isDone;
      return true;
    });
  }, [capabilities, completedSet, engineMode, filter]);

  const currentRankDef = COURSE_RANKS.find((r) => r.rank === unlockedLevel) ?? COURSE_RANKS[0];
  const currentRankDict = t.course.ranks.find((r) => r.rank === unlockedLevel) ?? t.course.ranks[0];

  return (
    <section className="relative shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] select-none">
      {/* Compact 34px Gamified Rank & XP Bar */}
      <div className="flex h-8.5 items-center justify-between gap-3 px-3 text-[11px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono-tabular shrink-0 rounded border border-[var(--border-strong)] bg-[var(--bg-well)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
            {t.course.rankShort}
            {currentRankDef.rank}/6 · {currentRankDict?.title}
          </span>

          {/* Crisp Linear XP Meter */}
          <div className="hidden sm:flex items-center gap-2">
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[10px] text-[var(--ink-secondary)]">
              {totalXp}
              {xpWindow.nextRankMinXp ? `/${xpWindow.nextRankMinXp}` : `/${TOTAL_POSSIBLE_XP}`}{' '}
              {t.course.xpUnit}
            </span>
          </div>

          <span className="font-mono-tabular hidden md:inline text-[10px] text-[var(--ink-muted)]">
            · {doneCount}/{totalCount} {t.course.completedOf}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLogbookOpen((v) => !v)}
            className={`flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium transition ${
              logbookOpen
                ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <BookOpen className="h-3 w-3" />
            <span>{t.course.objectivesTitle}</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <span>{collapsed ? t.course.expandCourse : t.course.hideCourse}</span>
            {collapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={onSwitchToPro}
            title={t.topbar.disableLearningTitle}
            className="flex h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[10px] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-3 w-3" />
            <span className="hidden sm:inline">{t.course.disableLearning}</span>
          </button>
        </div>
      </div>

      {/* Active Practical Mission Strip */}
      {!collapsed && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-3 py-2 text-xs">
          {graduated && completedSet.has(nextObjective.id) ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[var(--success-bg)] text-[var(--success-fg)]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="font-medium text-[var(--ink-primary)]">
                  {t.course.graduatedTitle} ({totalXp} {t.course.xpUnit})
                </span>
              </div>
              <button
                type="button"
                onClick={onSwitchToPro}
                className="h-7 rounded bg-[var(--accent)] px-3 text-xs font-medium text-white transition hover:opacity-90"
              >
                {t.course.graduatedCta}
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                    +{nextObjective.xp} {t.course.xpUnit}
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {activeCopy?.title ?? nextObjective.id}
                  </span>
                  {graduated && (
                    <span className="rounded bg-[var(--success-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--success-fg)]">
                      {t.common.switchToPro}: OK
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--ink-primary)]">
                  <strong className="font-medium">{t.course.goalLabel}</strong> {activeCopy?.goal}{' '}
                  <span className="text-[var(--ink-secondary)]">
                    — {t.course.whyLabel} {activeCopy?.hint}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {nextObjective.guideSetup && (
                  <button
                    type="button"
                    onClick={() => onGuideMe(nextObjective.guideSetup!)}
                    className="flex h-7 items-center gap-1 rounded bg-[var(--accent)] px-2.5 text-[11px] font-medium text-white transition hover:opacity-90"
                  >
                    <Play className="h-3 w-3" />
                    <span>{t.course.guideMe}</span>
                  </button>
                )}
                {!completedSet.has(nextObjective.id) && (
                  <button
                    type="button"
                    onClick={() => onSkipStep(nextObjective.id)}
                    className="flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    <SkipForward className="h-3 w-3" />
                    <span>{t.course.skipStep}</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Full Objectives Logbook Popover */}
      {logbookOpen && (
        <div className="absolute right-3 bottom-full z-40 mb-2 w-[620px] max-w-[calc(100vw-24px)] rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-3.5 py-2.5">
            <div>
              <div className="text-xs font-semibold text-[var(--ink-primary)]">
                {t.course.objectivesTitle} · {totalXp}/{TOTAL_POSSIBLE_XP} {t.course.xpUnit}
              </div>
              <div className="text-[10px] text-[var(--ink-muted)]">{t.course.proUnlockTarget}</div>
            </div>
            <button
              type="button"
              onClick={() => setLogbookOpen(false)}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {t.common.close}
            </button>
          </div>

          {/* Inline Equipment / Location Toggles + Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2 text-[10px]">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { key: 'hasHf', label: t.station.capHf },
                  { key: 'hasOutdoorAccess', label: t.station.capOutdoor },
                  { key: 'nearCoast', label: t.station.capCoast },
                ] as const
              ).map((c) => {
                const on = capabilities[c.key];
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() =>
                      onChangeCapabilities({ ...capabilities, [c.key]: !capabilities[c.key] })
                    }
                    className={`rounded border px-2 py-0.5 font-medium transition ${
                      on
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {on ? '✓ ' : ''}
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="flex rounded border border-[var(--border-subtle)] bg-[var(--bg-well)] p-0.5">
              {(
                [
                  { id: 'setup', label: t.course.filterMySetup },
                  { id: 'all', label: t.course.filterAll },
                  { id: 'done', label: t.course.filterDone },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-xs px-2 py-0.5 font-medium transition ${
                    filter === f.id
                      ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ranks Strip */}
          <div className="grid grid-cols-6 divide-x divide-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-[var(--bg-chassis)] text-center text-[10px]">
            {t.course.ranks.map((rk) => {
              const reached = unlockedLevel >= rk.rank;
              return (
                <div
                  key={rk.rank}
                  className={`px-1.5 py-1.5 ${
                    reached ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)] opacity-60'
                  }`}
                  title={rk.unlocks}
                >
                  <div className="font-mono-tabular font-semibold">
                    {t.course.rankShort}
                    {rk.rank} · {rk.minXp}
                  </div>
                  <div className="truncate">{rk.title}</div>
                </div>
              );
            })}
          </div>

          <div className="max-h-80 divide-y divide-[var(--border-subtle)] overflow-y-auto p-3 text-xs">
            {filteredObjectives.map((obj) => {
              const done = completedSet.has(obj.id);
              const unlocked = obj.minRank <= unlockedLevel;
              const avail = getObjectiveAvailability(obj, capabilities, engineMode);
              const copy = objectiveMap[obj.id];
              const reqText = obj.needsHf
                ? t.course.needsHf
                : obj.needsOutdoor
                  ? t.course.needsOutdoor
                  : obj.needsCoast
                    ? t.course.needsCoast
                    : null;

              return (
                <div
                  key={obj.id}
                  className={`flex items-start justify-between gap-3 py-2 ${
                    !unlocked ? 'opacity-50' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                          done
                            ? 'bg-[var(--success-bg)] text-[var(--success-fg)]'
                            : unlocked
                              ? 'border border-[var(--border-strong)] text-[var(--ink-secondary)]'
                              : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {done ? (
                          <Check className="h-2.5 w-2.5" />
                        ) : !unlocked ? (
                          <Lock className="h-2.5 w-2.5" />
                        ) : (
                          obj.minRank
                        )}
                      </span>
                      <span className="font-medium text-[var(--ink-primary)]">
                        {copy?.title ?? obj.id}
                      </span>
                      <span className="font-mono-tabular rounded bg-[var(--bg-well)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                        +{obj.xp} {t.course.xpUnit}
                      </span>
                      {avail !== 'available' && reqText && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
                            avail === 'sandbox-sim'
                              ? 'bg-[var(--bg-chassis)] text-[var(--ink-secondary)] border border-[var(--border-subtle)]'
                              : 'bg-[var(--warn-bg)] text-[var(--warn-fg)]'
                          }`}
                          title={t.course.optionalForPro}
                        >
                          {avail === 'sandbox-sim' ? t.course.availSandbox : reqText}
                        </span>
                      )}
                    </div>
                    <p className="pl-5 text-[11px] text-[var(--ink-secondary)]">{copy?.goal}</p>
                  </div>

                  {unlocked && !done && (
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {obj.guideSetup && (
                        <button
                          type="button"
                          onClick={() => {
                            onGuideMe(obj.guideSetup!);
                            setLogbookOpen(false);
                          }}
                          className="rounded bg-[var(--accent)] px-2 py-0.5 text-[10px] font-medium text-white hover:opacity-90"
                        >
                          {t.course.tryNow}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSkipStep(obj.id)}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      >
                        {t.course.skipStep}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
