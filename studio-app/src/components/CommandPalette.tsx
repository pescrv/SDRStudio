import React, { useEffect, useMemo, useState } from 'react';
import { Antenna, Compass, Radio, Search } from 'lucide-react';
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
        group: 'Vista',
        title: 'Radio (Espectro y Waterfall)',
        subtitle: 'Vista principal limpia con control de VFO y banda',
        onRun: () => onChangeTab('explorer'),
      },
      {
        id: 'ws-decoders',
        group: 'Vista',
        title: 'Decodificadores (ADS-B, ACARS, VOR, DMR, FT8, AIS, Meteor)',
        subtitle: 'Radar aéreo, constelación OQPSK, pagers y radioafición digital',
        onRun: () => onChangeTab('decoders'),
      },
      {
        id: 'ws-academy',
        group: 'Vista',
        title: 'Antenas & RF (Laboratorio)',
        subtitle: 'Longitud de onda λ, polarización, catálogo de antenas y misiones',
        onRun: () => onChangeTab('academy'),
      },
      {
        id: 'ws-pro',
        group: 'Vista',
        title: 'Pro (Multi-VFO y Pipeline DSP)',
        subtitle: 'Multi-VFO, grabador IQ, Sample Rate y puente SDR++',
        onRun: () => onChangeTab('pro'),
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
        subtitle: `${((b.centerHz ?? (b.startHz + b.endHz) / 2) / 1e6).toFixed(4)} MHz · ${b.recommended.mode} · ${b.rfProfile.polarization.toUpperCase()}`,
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
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [bands, onChangeTab, onSelectAntenna, onSelectBand, onSelectDecoder, query]);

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
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-20 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-lg border border-[#282C37] bg-[#111216] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#23262F] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-[#8C93A0]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ir a frecuencia, banda (ISS, PMR446, 40m, ADS-B), decodificador o antena..."
            className="w-full bg-transparent text-xs text-[#F1F3F5] outline-none placeholder:text-[#5E6472]"
          />
          <kbd className="rounded border border-[#282C37] bg-[#171920] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#6E7685]">
            ESC
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-[#5E6472]">Sin resultados para "{query}"</p>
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
                  idx === selectedIndex ? 'bg-[#20232C] text-[#F1F3F5]' : 'text-[#969CA8] hover:bg-[#171920]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.group.startsWith('Antenas') ? (
                    <Antenna className="h-3.5 w-3.5 shrink-0 text-[#8C93A0]" />
                  ) : item.group.startsWith('Vista') ? (
                    <Compass className="h-3.5 w-3.5 shrink-0 text-[#8C93A0]" />
                  ) : (
                    <Radio className="h-3.5 w-3.5 shrink-0 text-[#3B9EFF]" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[#F1F3F5]">{item.title}</div>
                    <div className="truncate text-[11px] text-[#7B8393]">{item.subtitle}</div>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-[#171920] px-2 py-0.5 text-[10px] text-[#7B8393]">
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
