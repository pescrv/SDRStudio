import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Play,
  SkipForward,
} from 'lucide-react';
import { COURSE_STEPS, type CourseGuideSetup } from '@/course/curriculum';
import { useI18n } from '@/i18n/I18nContext';

interface CourseRailProps {
  completedStepIds: string[];
  unlockedLevel: number;
  graduated: boolean;
  onGuideMe: (setup: CourseGuideSetup) => void;
  onSkipStep: (stepId: string) => void;
  onSwitchToPro: () => void;
}

export const CourseRail: React.FC<CourseRailProps> = ({
  completedStepIds,
  unlockedLevel,
  graduated,
  onGuideMe,
  onSkipStep,
  onSwitchToPro,
}) => {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [syllabusOpen, setSyllabusOpen] = useState(false);
  const [selectedViewLevel, setSelectedViewLevel] = useState<number | null>(null);

  const completedSet = new Set(completedStepIds);
  const activeStepLogic =
    COURSE_STEPS.find((s) => s.level <= unlockedLevel && !completedSet.has(s.id)) ??
    COURSE_STEPS[COURSE_STEPS.length - 1];

  const activeLevelNumber = selectedViewLevel ?? activeStepLogic.level;
  const levelDict = t.course.levels.find((l) => l.level === activeLevelNumber) ?? t.course.levels[0];

  const activeStepDict =
    levelDict.steps.find((st) => st.id === activeStepLogic.id) ??
    levelDict.steps.find((st) => !completedSet.has(st.id)) ??
    levelDict.steps[0];

  const stepLogicForDisplay =
    COURSE_STEPS.find((s) => s.id === activeStepDict?.id) ?? activeStepLogic;

  const totalSteps = COURSE_STEPS.length;
  const doneCount = COURSE_STEPS.filter((s) => completedSet.has(s.id)).length;

  return (
    <section className="relative shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] select-none">
      {/* Compact 32px Stepper Header */}
      <div className="flex h-8 items-center justify-between gap-3 px-3 text-[11px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-semibold text-[var(--ink-primary)] whitespace-nowrap">
            {t.course.title}
          </span>

          {/* 6-Level Stepper */}
          <div className="flex items-center gap-1">
            {t.course.levels.map((lvl) => {
              const lvlDone = lvl.steps.every((s) => completedSet.has(s.id));
              const lvlUnlocked = lvl.level <= unlockedLevel;
              const isSelected = lvl.level === activeLevelNumber;

              return (
                <button
                  key={lvl.level}
                  type="button"
                  disabled={!lvlUnlocked}
                  onClick={() => {
                    setSelectedViewLevel(lvl.level === activeStepLogic.level ? null : lvl.level);
                    if (collapsed) setCollapsed(false);
                  }}
                  title={`${t.common.levelShort}${lvl.level}: ${lvl.title} — ${lvl.unlocks}`}
                  className={`flex h-5 items-center gap-1 rounded border px-1.5 font-mono-tabular text-[10px] font-medium transition ${
                    isSelected
                      ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                      : lvlDone
                        ? 'border-[var(--border-subtle)] bg-[var(--success-bg)] text-[var(--success-fg)]'
                        : lvlUnlocked
                          ? 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]'
                          : 'cursor-not-allowed border-[var(--border-subtle)] bg-transparent text-[var(--ink-muted)] opacity-60'
                  }`}
                >
                  {lvlDone ? (
                    <Check className="h-2.5 w-2.5" />
                  ) : !lvlUnlocked ? (
                    <Lock className="h-2.5 w-2.5" />
                  ) : null}
                  <span>
                    {t.common.levelShort}
                    {lvl.level}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="font-mono-tabular hidden sm:inline text-[10px] text-[var(--ink-muted)]">
            {doneCount}/{totalSteps} {t.course.completedOf}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSyllabusOpen((v) => !v)}
            className="flex h-5 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[10px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <BookOpen className="h-3 w-3" />
            <span>{t.course.syllabus}</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-5 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <span>{collapsed ? t.course.expandCourse : t.course.hideCourse}</span>
            {collapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Active Practical Task Strip */}
      {!collapsed && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-3 py-2 text-xs">
          {graduated && selectedViewLevel === null ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[var(--success-bg)] text-[var(--success-fg)]">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span className="font-medium text-[var(--ink-primary)]">
                  {t.course.graduatedTitle}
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
                    {t.common.levelShort}
                    {levelDict.level} · {levelDict.title}
                  </span>
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {activeStepDict?.title}
                  </span>
                  {activeStepDict && completedSet.has(activeStepDict.id) && (
                    <span className="rounded bg-[var(--success-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--success-fg)]">
                      {t.common.unlocked}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--ink-primary)]">
                  <strong className="font-medium">{t.course.goalLabel}</strong> {activeStepDict?.goal}{' '}
                  <span className="text-[var(--ink-secondary)]">
                    — {t.course.whyLabel} {activeStepDict?.hint}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {stepLogicForDisplay.guideSetup && (
                  <button
                    type="button"
                    onClick={() => onGuideMe(stepLogicForDisplay.guideSetup!)}
                    className="flex h-7 items-center gap-1.5 rounded bg-[var(--active-bg)] px-2.5 text-[11px] font-medium text-[var(--active-ink)] transition hover:opacity-90"
                  >
                    <Play className="h-3 w-3" />
                    <span>{activeStepDict?.actionLabel ?? t.course.guideMe}</span>
                  </button>
                )}

                {activeStepDict && !completedSet.has(activeStepDict.id) && (
                  <button
                    type="button"
                    onClick={() => onSkipStep(activeStepDict.id)}
                    className="flex h-7 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 text-[11px] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    title={t.course.skipStep}
                  >
                    <SkipForward className="h-3 w-3" />
                    <span>{t.course.skipStep}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onSwitchToPro}
                  className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  {t.common.switchToPro}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Upward Full Syllabus Drawer */}
      {syllabusOpen && (
        <div className="absolute right-3 bottom-full mb-1 z-40 w-[min(92vw,760px)] rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3 shadow-xl">
          <div className="mb-2.5 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <div>
              <h3 className="text-xs font-semibold text-[var(--ink-primary)]">{t.course.title}</h3>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                {doneCount}/{totalSteps} {t.course.completedOf}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSyllabusOpen(false)}
              className="text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              {t.common.close}
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 max-h-80 overflow-y-auto pr-1">
            {t.course.levels.map((lvl) => {
              const isUnlocked = lvl.level <= unlockedLevel;
              return (
                <div
                  key={lvl.level}
                  className={`rounded border p-2.5 text-xs ${
                    isUnlocked
                      ? 'border-[var(--border-strong)] bg-[var(--bg-chassis)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {t.common.levelShort}
                      {lvl.level}. {lvl.title}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[var(--ink-muted)]">
                      {lvl.steps.filter((s) => completedSet.has(s.id)).length}/{lvl.steps.length}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-medium text-[var(--accent)]">
                    {t.course.unlocksPrefix} {lvl.unlocks}
                  </div>
                  <div className="mt-2 space-y-1">
                    {lvl.steps.map((st) => {
                      const done = completedSet.has(st.id);
                      return (
                        <div key={st.id} className="flex items-start gap-1.5 text-[11px]">
                          {done ? (
                            <Check className="mt-0.5 h-3 w-3 shrink-0 text-[var(--success-fg)]" />
                          ) : (
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--border-strong)]" />
                          )}
                          <span className={done ? 'text-[var(--ink-secondary)] line-through' : 'text-[var(--ink-primary)]'}>
                            {st.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
