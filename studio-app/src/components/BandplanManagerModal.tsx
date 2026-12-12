import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Globe,
  Layers,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { createBandplanTemplate, validateBandplanPack } from '@/rf/bandplanLoader';
import type { BandplanPack, ResolvedBand } from '@/rf/types';

interface BandplanManagerModalProps {
  open: boolean;
  packs: BandplanPack[];
  customPackIds: Set<string>;
  enabledPackIds: Set<string>;
  activeBands: ResolvedBand[];
  onClose: () => void;
  onTogglePack: (packId: string) => void;
  onImportPack: (pack: BandplanPack) => void;
  onRemoveCustomPack: (packId: string) => void;
  onSelectBand: (band: ResolvedBand) => void;
}

export const BandplanManagerModal: React.FC<BandplanManagerModalProps> = ({
  open,
  packs,
  customPackIds,
  enabledPackIds,
  activeBands,
  onClose,
  onTogglePack,
  onImportPack,
  onRemoveCustomPack,
  onSelectBand,
}) => {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const regions = useMemo(() => packs.filter((p) => p.kind === 'region'), [packs]);
  const themes = useMemo(() => packs.filter((p) => p.kind === 'theme'), [packs]);

  const filteredBands = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeBands;
    return activeBands.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.shortLabel.toLowerCase().includes(q) ||
        b.packName.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [activeBands, search]);

  if (!open) return null;

  const handleFileUpload = async (evt: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportSuccess(null);
    const file = evt.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBandplanPack(parsed);
      if (!check.valid || !check.pack) {
        setImportError(check.errors.slice(0, 4).join(' · '));
        return;
      }
      onImportPack(check.pack);
      setImportSuccess(
        t.bandplans.loadedSuccess
          .replace('{name}', check.pack.name)
          .replace('{count}', String(check.pack.bands.length))
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid JSON');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadTemplate = () => {
    const tpl = createBandplanTemplate();
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'custom-bandplan.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderPackRow = (pack: BandplanPack) => {
    const active = enabledPackIds.has(pack.id);
    const isCustom = customPackIds.has(pack.id);
    return (
      <div
        key={pack.id}
        className={`flex items-start justify-between gap-3 rounded border p-2.5 transition ${
          active
            ? 'border-[var(--active-bg)] bg-[var(--bg-well)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-chassis)] hover:border-[var(--border-strong)]'
        }`}
      >
        <button
          type="button"
          onClick={() => onTogglePack(pack.id)}
          className="flex flex-1 items-start gap-2.5 text-left"
        >
          <span
            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
              active
                ? 'border-[var(--active-bg)] bg-[var(--active-bg)] text-[var(--active-ink)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-panel)] text-transparent'
            }`}
          >
            <Check className="h-3 w-3" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pack.color }} />
              <span className="text-xs font-medium text-[var(--ink-primary)]">{pack.name}</span>
              <span className="rounded bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--ink-secondary)]">
                {pack.code}
              </span>
              <span className="text-[10px] text-[var(--ink-muted)]">{pack.bands.length}</span>
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              {pack.description}
            </p>
          </div>
        </button>

        {isCustom && (
          <button
            type="button"
            onClick={() => onRemoveCustomPack(pack.id)}
            title={t.bandplans.deleteCustomTitle}
            className="rounded p-1 text-[var(--ink-muted)] hover:text-[var(--danger-fg)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-semibold text-[var(--ink-primary)]">{t.bandplans.title}</h2>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
              {t.bandplans.subtitle}{' '}
              <code className="rounded bg-[var(--bg-well)] px-1 py-0.5 text-[var(--ink-primary)]">
                studio_config/bandplans/regions|themes/*.json
              </code>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-well)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-7 items-center gap-1.5 rounded bg-[var(--active-bg)] px-2.5 text-xs font-medium text-[var(--active-ink)] hover:opacity-90"
              >
                <Upload className="h-3.5 w-3.5" />
                {t.bandplans.importJson}
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex h-7 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
              >
                <Download className="h-3.5 w-3.5" />
                {t.bandplans.templateJson}
              </button>
            </div>

            {importError && (
              <div className="rounded border border-[var(--danger-fg)]/40 bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-fg)]">
                {t.bandplans.validationError} {importError}
              </div>
            )}
            {importSuccess && (
              <div className="rounded border border-[var(--success-fg)]/40 bg-[var(--success-bg)] px-3 py-2 text-xs text-[var(--success-fg)]">
                {importSuccess}
              </div>
            )}

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Globe className="h-3.5 w-3.5" />
                {t.bandplans.regions} ({regions.length})
              </h3>
              <div className="space-y-1.5">{regions.map(renderPackRow)}</div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                <Layers className="h-3.5 w-3.5" />
                {t.bandplans.themes} ({themes.length})
              </h3>
              <div className="space-y-1.5">{themes.map(renderPackRow)}</div>
            </div>
          </div>

          <div className="flex flex-col rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] p-3 lg:col-span-6">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                {t.bandplans.activeBands} ({filteredBands.length})
              </span>
              <div className="relative flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.bandplans.filterPlaceholder}
                  className="h-7 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] pl-8 pr-3 text-xs text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
              {filteredBands.map((band) => (
                <button
                  key={`${band.packId}-${band.id}`}
                  type="button"
                  onClick={() => {
                    onSelectBand(band);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2 text-left transition hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: band.packColor }}
                      />
                      <span className="truncate text-xs font-medium text-[var(--ink-primary)]">
                        {band.name}
                      </span>
                      <span className="font-mono-tabular rounded bg-[var(--bg-well)] px-1 text-[10px] text-[var(--ink-secondary)]">
                        {band.packCode}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                      <span className="font-mono-tabular">
                        {(band.startHz / 1e6).toFixed(3)} – {(band.endHz / 1e6).toFixed(3)} MHz
                      </span>
                      <span>· {band.recommended.mode}</span>
                      <span>· {band.rfProfile.polarization.toUpperCase()}</span>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-primary)]">
                    <Plus className="h-3 w-3" />
                    {t.common.go}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
