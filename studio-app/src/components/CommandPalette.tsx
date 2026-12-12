import React, { useEffect, useMemo, useState } from 'react';
import { Antenna, Compass, Radio, RotateCcw, Search, Star } from 'lucide-react';
import type { ExperienceMode } from '@/course/curriculum';
import { DECODER_CATALOG } from '@/decoders/DecoderEngine';
import type { DecoderPreset } from '@/decoders/types';
import type { FrequencyBookmark, StationTab, WorkspaceTab } from '@/engine/types';
import { useI18n } from '@/i18n/I18nContext';
import { ANTENNA_CATALOG } from '@/rf/antennaPhysics';
import type { AntennaDef, ResolvedBand } from '@/rf/types';

interface CommandPaletteProps {
  open: boolean;
  bands: ResolvedBand[];
  bookmarks: FrequencyBookmark[];
  onClose: () => void;
  onSelectBand: (band: ResolvedBand) => void;
  onSelectBookmark: (bookmark: FrequencyBookmark) => void;
  onSelectDecoder?: (preset: DecoderPreset) => void;
  onSelectAntenna: (ant: AntennaDef) => void;
  onChangeTab: (tab: WorkspaceTab) => void;
  onOpenStation: (tab?: StationTab) => void;
  onRerunSetup: () => void;
  onChangeExperienceMode: (mode: ExperienceMode) => void;
}

interface PaletteItem {
  id: string;
  group: string;
  kind: 'view' | 'antenna' | 'signal' | 'bookmark';
  title: string;
  subtitle: string;
  onRun: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  bands,
  bookmarks,
  onClose,
  onSelectBand,
  onSelectBookmark,
  onSelectDecoder,
  onSelectAntenna,
  onChangeTab,
  onOpenStation,
  onRerunSetup,
  onChangeExperienceMode,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [
      {
        id: 'ws-radio',
        group: t.palette.groups.view,
        kind: 'view',
        title: t.palette.views.radioTitle,
        subtitle: t.palette.views.radioSub,
        onRun: () => onChangeTab('radio'),
      },
      {
        id: 'ws-decoders',
        group: t.palette.groups.view,
        kind: 'view',
        title: t.palette.views.decodersTitle,
        subtitle: t.palette.views.decodersSub,
        onRun: () => onChangeTab('decoders'),
      },
      {
        id: 'ws-station',
        group: t.palette.groups.view,
        kind: 'antenna',
        title: t.palette.views.stationTitle,
        subtitle: t.palette.views.stationSub,
        onRun: () => onOpenStation('polarization'),
      },
      {
        id: 'mode-pro',
        group: t.palette.groups.mode,
        kind: 'view',
        title: t.palette.views.proTitle,
        subtitle: t.palette.views.proSub,
        onRun: () => onChangeExperienceMode('pro'),
      },
      {
        id: 'mode-course',
        group: t.palette.groups.mode,
        kind: 'view',
        title: t.palette.views.courseTitle,
        subtitle: t.palette.views.courseSub,
        onRun: () => onChangeExperienceMode('course'),
      },
      {
        id: 'ws-rerun-setup',
        group: t.palette.groups.mode,
        kind: 'view',
        title: t.palette.views.rerunSetupTitle,
        subtitle: t.palette.views.rerunSetupSub,
        onRun: onRerunSetup,
      },
      ...bookmarks.map((bm) => ({
        id: `bm-${bm.id}`,
        group: t.palette.groups.bookmark,
        kind: 'bookmark' as const,
        title: bm.label,
        subtitle: `${(bm.freqHz / 1e6).toFixed(4)} MHz · ${bm.mode} · ${(bm.bandwidthHz / 1000).toFixed(1)} kHz`,
        onRun: () => onSelectBookmark(bm),
      })),
      ...DECODER_CATALOG.map((dec) => {
        const copy = t.decoders.presets[dec.id];
        return {
          id: `dec-${dec.id}`,
          group: `${t.palette.groups.decoder} · ${t.decoders.categories[dec.category]}`,
          kind: 'signal' as const,
          title: copy?.name ?? dec.name,
          subtitle: `${(dec.freqHz / 1e6).toFixed(3)} MHz · ${dec.mode} · ${copy?.summary ?? dec.summary}`,
          onRun: () => {
            if (onSelectDecoder) onSelectDecoder(dec);
            onChangeTab('decoders');
          },
        };
      }),
      ...bands.map((b) => ({
        id: `band-${b.packId}-${b.id}`,
        group: `${t.palette.groups.frequency} · ${b.packCode}`,
        kind: 'signal' as const,
        title: b.name,
        subtitle: `${((b.centerHz ?? (b.startHz + b.endHz) / 2) / 1e6).toFixed(4)} MHz · ${b.recommended.mode} · ${b.rfProfile.polarization.toUpperCase()}`,
        onRun: () => onSelectBand(b),
      })),
      ...ANTENNA_CATALOG.map((ant) => {
        const copy = t.antennaLab.antennas[ant.id];
        return {
          id: `ant-${ant.id}`,
          group: t.palette.groups.antennas,
          kind: 'antenna' as const,
          title: `${t.palette.mountPrefix} ${copy?.shortName ?? ant.name}`,
          subtitle: `${ant.nativePolarization.toUpperCase()} · ${copy?.bestFor ?? ant.bestFor}`,
          onRun: () => onSelectAntenna(ant),
        };
      }),
    ];

    if (!q) return list.slice(0, 14);
    return list
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [
    bands,
    bookmarks,
    onChangeExperienceMode,
    onChangeTab,
    onOpenStation,
    onRerunSetup,
    onSelectAntenna,
    onSelectBand,
    onSelectBookmark,
    onSelectDecoder,
    query,
    t,
  ]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].onRun();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 pt-20 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-[var(--ink-secondary)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t.palette.placeholder}
            className="w-full bg-transparent text-xs text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)]"
          />
          <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
              {t.palette.noResults} "{query}"
            </p>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onRun();
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left transition ${
                  idx === selectedIndex
                    ? 'bg-[var(--bg-well)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-chassis)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.kind === 'antenna' ? (
                    <Antenna className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
                  ) : item.kind === 'bookmark' ? (
                    <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--accent)] text-[var(--accent)]" />
                  ) : item.id === 'ws-rerun-setup' ? (
                    <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
                  ) : item.kind === 'view' ? (
                    <Compass className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
                  ) : (
                    <Radio className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[var(--ink-primary)]">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] text-[var(--ink-muted)]">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 py-0.5 text-[10px] text-[var(--ink-secondary)]">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
