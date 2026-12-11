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
      setImportSuccess(`Mapa "${check.pack.name}" (${check.pack.bands.length} bandas) cargado.`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'JSON inválido');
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
            ? 'border-[#3B9EFF]/50 bg-[#171B24]'
            : 'border-[#23262F] bg-[#111216] hover:bg-[#161820]'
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
                ? 'border-[#3B9EFF] bg-[#3B9EFF]/20 text-[#7CC4FF]'
                : 'border-[#282C37] bg-[#090A0D] text-transparent'
            }`}
          >
            <Check className="h-3 w-3" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pack.color }} />
              <span className="text-xs font-medium text-[#F1F3F5]">{pack.name}</span>
              <span className="rounded bg-[#171920] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#969CA8]">
                {pack.code}
              </span>
              <span className="text-[10px] text-[#6E7685]">{pack.bands.length} bandas</span>
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#8C93A0]">{pack.description}</p>
          </div>
        </button>

        {isCustom && (
          <button
            type="button"
            onClick={() => onRemoveCustomPack(pack.id)}
            title="Eliminar mapa personalizado"
            className="rounded p-1 text-[#5E6472] hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#282C37] bg-[#111216] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#23262F] px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#3B9EFF]" />
              <h2 className="text-sm font-semibold text-[#F1F3F5]">Mapas de Frecuencia (Regiones y Temáticas)</h2>
            </div>
            <p className="mt-0.5 text-[11px] text-[#8C93A0]">
              Archivos JSON en{' '}
              <code className="rounded bg-[#171920] px-1 py-0.5 text-[#CBD2DC]">
                studio_config/bandplans/regions|themes/*.json
              </code>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#8C93A0] hover:bg-[#1E212B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2 rounded border border-[#23262F] bg-[#090A0D] p-2.5">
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
                className="flex h-7 items-center gap-1.5 rounded border border-[#3B9EFF]/50 bg-[#3B9EFF]/15 px-2.5 text-xs font-medium text-[#7CC4FF] hover:bg-[#3B9EFF]/25"
              >
                <Upload className="h-3.5 w-3.5" />
                Importar JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex h-7 items-center gap-1.5 rounded border border-[#23262F] bg-[#171920] px-2.5 text-xs font-medium text-[#CBD2DC] hover:bg-[#20232C]"
              >
                <Download className="h-3.5 w-3.5" />
                Plantilla JSON
              </button>
            </div>

            {importError && (
              <div className="rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                Error al validar JSON: {importError}
              </div>
            )}
            {importSuccess && (
              <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {importSuccess}
              </div>
            )}

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
                <Globe className="h-3.5 w-3.5" />
                Regiones ({regions.length})
              </h3>
              <div className="space-y-1.5">{regions.map(renderPackRow)}</div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
                <Layers className="h-3.5 w-3.5" />
                Temáticas ({themes.length})
              </h3>
              <div className="space-y-1.5">{themes.map(renderPackRow)}</div>
            </div>
          </div>

          <div className="flex flex-col rounded border border-[#23262F] bg-[#090A0D] p-3 lg:col-span-6">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
                Bandas activas ({filteredBands.length})
              </span>
              <div className="relative flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#5E6472]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar banda o MHz..."
                  className="h-7 w-full rounded border border-[#23262F] bg-[#111216] pl-8 pr-3 text-xs text-[#F1F3F5] outline-none focus:border-[#3B9EFF]"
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
                  className="flex w-full items-center justify-between gap-2 rounded border border-[#23262F] bg-[#111216] px-2.5 py-2 text-left transition hover:bg-[#171920]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: band.packColor }} />
                      <span className="truncate text-xs font-medium text-[#F1F3F5]">{band.name}</span>
                      <span className="font-mono-tabular rounded bg-[#171920] px-1 text-[10px] text-[#969CA8]">
                        {band.packCode}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#7B8393]">
                      <span className="font-mono-tabular">
                        {(band.startHz / 1e6).toFixed(3)} – {(band.endHz / 1e6).toFixed(3)} MHz
                      </span>
                      <span>· {band.recommended.mode}</span>
                      <span>· {band.rfProfile.polarization.toUpperCase()}</span>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded border border-[#23262F] bg-[#171920] px-2 py-0.5 text-[10px] font-medium text-[#CBD2DC]">
                    <Plus className="h-3 w-3" />
                    Ir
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
