import React, { useEffect, useMemo, useState } from 'react';
import { Antenna, Compass, Radio, Search, Sparkles } from 'lucide-react';
import { DECODER_CATALOG } from '@/decoders/DecoderEngine';
import type { DecoderPreset } from '@/decoders/types';
import { ANTENNA_CATALOG } from '@/rf/antennaPhysics';
import type { AntennaDef, ResolvedBand } from '@/rf/types';
import type { WorkspaceTab } from '@/engine/types';

interface CommandPaletteProps {
  open: boolean;
  bands: ResolvedBand[];
  onClose: () => void;
  onSelectBand: (band: ResolvedBand) => void;
  onSelectDecoder?: (preset: DecoderPreset) => void;
  onSelectAntenna: (ant: AntennaDef) => void;
  onChangeTab: (tab: WorkspaceTab) => void;
}

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  onRun: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  bands,
  onClose,
  onSelectBand,
  onSelectDecoder,
  onSelectAntenna,
  onChangeTab,
}) => {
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
        id: 'ws-explorer',
        group: 'Espacio de trabajo',
        title: 'Modo Explorer (Limpio e intuitivo)',
        subtitle: 'Controles esenciales + mapa de frecuencias + RF Coach',
        onRun: () => onChangeTab('explorer'),
      },
      {
        id: 'ws-decoders',
        group: 'Espacio de trabajo',
        title: 'Decodificadores Todo-en-Uno (ADS-B, ACARS, VOR, DMR, FT8, AIS, Meteor)',
        subtitle: 'Radar aéreo 1090 MHz, constelación QPSK, pagers y radioafición digital',
        onRun: () => onChangeTab('decoders'),
      },
      {
        id: 'ws-pro',
        group: 'Espacio de trabajo',
        title: 'Modo Pro Lab (Avanzado Multi-VFO)',
        subtitle: 'Multi-VFO, ancho FFT, grabador IQ, puente C++ SDR++',
        onRun: () => onChangeTab('pro'),
      },
      {
        id: 'ws-academy',
        group: 'Espacio de trabajo',
        title: 'Academia RF & Laboratorio de Antenas',
        subtitle: 'Antenas, polarización, tamaño λ, ubicación y misiones prácticas',
        onRun: () => onChangeTab('academy'),
      },
      ...DECODER_CATALOG.map((dec) => ({
        id: `dec-${dec.id}`,
        group: `Decodificador · ${dec.categoryLabel}`,
        title: dec.name,
        subtitle: `${(dec.freqHz / 1e6).toFixed(3)} MHz · ${dec.mode} · ${dec.summary}`,
        onRun: () => {
          if (onSelectDecoder) onSelectDecoder(dec);
          onChangeTab('decoders');
        },
      })),
      ...bands.map((b) => ({
        id: `band-${b.packId}-${b.id}`,
        group: `Frecuencia · ${b.packCode}`,
        title: b.name,
        subtitle: `${((b.centerHz ?? (b.startHz + b.endHz) / 2) / 1e6).toFixed(4)} MHz · ${b.recommended.mode} · Pol ${b.rfProfile.polarization.toUpperCase()}`,
        onRun: () => onSelectBand(b),
      })),
      ...ANTENNA_CATALOG.map((ant) => ({
        id: `ant-${ant.id}`,
        group: 'Antenas',
        title: `Montar ${ant.name}`,
        subtitle: `${ant.nativePolarization.toUpperCase()} · ${ant.bestFor}`,
        onRun: () => onSelectAntenna(ant),
      })),
    ];

    if (!q) return list.slice(0, 14);
    return list
      .filter((item) => item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q) || item.group.toLowerCase().includes(q))
      .slice(0, 16);
  }, [bands, onChangeTab, onSelectAntenna, onSelectBand, query]);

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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-20 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0B1019] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-cyan-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ir a frecuencia, banda (ISS, PMR446, 40m, ADS-B), antena o modo..."
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">Sin coincidencias para "{query}"</p>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onRun();
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition ${
                  idx === selectedIndex ? 'bg-cyan-500/20 text-white' : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.group.startsWith('Antenas') ? (
                    <Antenna className="h-4 w-4 shrink-0 text-amber-400" />
                  ) : item.group.startsWith('Espacio') ? (
                    <Compass className="h-4 w-4 shrink-0 text-indigo-400" />
                  ) : (
                    <Radio className="h-4 w-4 shrink-0 text-cyan-400" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{item.title}</div>
                    <div className="truncate text-[11px] text-slate-400">{item.subtitle}</div>
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded bg-slate-800/80 px-2 py-0.5 text-[10px] text-slate-400">
                  <Sparkles className="h-2.5 w-2.5" />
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
