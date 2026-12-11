import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileJson,
  Globe,
  Layers,
  Plus,
  Search,
  Sparkles,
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
      setImportSuccess(`Mapa "${check.pack.name}" (${check.pack.bands.length} bandas) cargado y activado.`);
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
        className={`flex items-start justify-between gap-3 rounded-xl border p-3 transition ${
          active
            ? 'border-cyan-500/40 bg-cyan-500/5'
            : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
        }`}
      >
        <button
          type="button"
          onClick={() => onTogglePack(pack.id)}
          className="flex flex-1 items-start gap-2.5 text-left"
        >
          <span
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
              active ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-slate-700 bg-slate-950 text-transparent'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pack.color }} />
              <span className="text-xs font-semibold text-white">{pack.name}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                {pack.code}
              </span>
              <span className="text-[10px] text-slate-400">{pack.bands.length} bandas</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{pack.description}</p>
          </div>
        </button>

        {isCustom && (
          <button
            type="button"
            onClick={() => onRemoveCustomPack(pack.id)}
            title="Eliminar mapa personalizado"
            className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0B1019] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-bold text-white">Mapas de Frecuencia Configurables (JSON)</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Combina regiones y temáticas al vuelo, o añade nuevos archivos en{' '}
              <code className="rounded bg-slate-800 px-1 py-0.5 text-cyan-300">
                studio_config/bandplans/regions|themes/*.json
              </code>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Region & Theme Packs + Import/Export */}
          <div className="space-y-4 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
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
                className="flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                <Upload className="h-3.5 w-3.5" />
                Importar mapa JSON
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar plantilla
              </button>
              <span className="flex items-center gap-1 text-[11px] text-slate-400">
                <FileJson className="h-3.5 w-3.5 text-amber-400" />
                Validado con esquema
              </span>
            </div>

            {importError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                Error al validar JSON: {importError}
              </div>
            )}
            {importSuccess && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {importSuccess}
              </div>
            )}

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                <Globe className="h-3.5 w-3.5 text-cyan-400" />
                Regiones Geográficas ({regions.length})
              </h3>
              <div className="space-y-2">{regions.map(renderPackRow)}</div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Capas Temáticas ({themes.length})
              </h3>
              <div className="space-y-2">{themes.map(renderPackRow)}</div>
            </div>
          </div>

          {/* Right: Active Merged Frequency Directory */}
          <div className="flex flex-col rounded-xl border border-slate-800 bg-[#080B11] p-3 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Bandas activas ({filteredBands.length})
              </span>
              <div className="relative flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar banda, MHz o tema..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 pl-8 pr-3 text-xs text-white outline-none focus:border-cyan-500/50"
                />
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {filteredBands.map((band) => (
                <button
                  key={`${band.packId}-${band.id}`}
                  type="button"
                  onClick={() => {
                    onSelectBand(band);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/40 px-3 py-2 text-left transition hover:border-cyan-500/50 hover:bg-cyan-500/10"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: band.packColor }} />
                      <span className="truncate text-xs font-semibold text-white">{band.name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                        {band.packCode}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-mono-tabular">
                        {(band.startHz / 1e6).toFixed(3)} – {(band.endHz / 1e6).toFixed(3)} MHz
                      </span>
                      <span>· {band.recommended.mode}</span>
                      <span>· Pol: {band.rfProfile.polarization.toUpperCase()}</span>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded bg-cyan-500/15 px-2 py-1 text-[10px] font-semibold text-cyan-300">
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
