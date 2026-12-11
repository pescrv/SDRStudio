import React, { useState } from 'react';
import {
  Layers,
  Pause,
  Play,
  Radio,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EngineMode, StudioState, WorkspaceTab } from '@/engine/types';

interface TopBarProps {
  state: StudioState;
  activeTab: WorkspaceTab;
  activePackCount: number;
  onChangeTab: (tab: WorkspaceTab) => void;
  onTuneFreq: (freqHz: number) => void;
  onTogglePlay: () => void;
  onToggleAudio: () => void;
  onSetVolume: (vol: number) => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onOpenBandplans: () => void;
  onOpenCommandPalette: () => void;
}

const DIGIT_POWERS = [1e9, 1e8, 1e7, 1e6, 1e5, 1e4, 1e3, 1e2, 1e1, 1e0];

const TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'explorer', label: 'Radio' },
  { id: 'decoders', label: 'Decodificadores' },
  { id: 'academy', label: 'Antenas & RF' },
  { id: 'pro', label: 'Pro' },
];

export const TopBar: React.FC<TopBarProps> = ({
  state,
  activeTab,
  activePackCount,
  onChangeTab,
  onTuneFreq,
  onTogglePlay,
  onToggleAudio,
  onSetVolume,
  onChangeEngineMode,
  onOpenBandplans,
  onOpenCommandPalette,
}) => {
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
      ? 'bg-[#3B9EFF]'
      : state.bridgeStatus === 'connected'
        ? 'bg-emerald-400'
        : state.bridgeStatus === 'connecting'
          ? 'bg-amber-400 animate-pulse'
          : 'bg-rose-400';

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#23262F] bg-[#111216] px-3 select-none">
      {/* Left: Brand, Play/Pause, Per-digit Tunable Readout */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <Radio className="h-4 w-4 text-[#3B9EFF]" />
          <span className="text-[13px] font-semibold tracking-tight text-[#F1F3F5]">SDRStudio</span>
        </div>

        <div className="h-4 w-px bg-[#23262F]" />

        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex h-7 items-center gap-1.5 whitespace-nowrap rounded border px-2 text-xs font-medium transition ${
            state.running
              ? 'border-[#2D3340] bg-[#171920] text-[#F1F3F5] hover:bg-[#20232C]'
              : 'border-[#3B9EFF]/50 bg-[#3B9EFF]/15 text-[#7CC4FF] hover:bg-[#3B9EFF]/25'
          }`}
          title={state.running ? 'Pausar recepción' : 'Reanudar recepción'}
        >
          {state.running ? (
            <Pause className="h-3 w-3 text-[#3B9EFF]" />
          ) : (
            <Play className="h-3 w-3 text-[#3B9EFF]" />
          )}
          <span>{state.running ? 'Live' : 'Pausa'}</span>
        </button>

        {/* Recessed Frequency Readout */}
        <div className="flex h-7 items-center rounded border border-[#23262F] bg-[#090A0D] px-2">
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
                className="font-mono-tabular w-36 bg-transparent text-sm font-semibold text-[#F1F3F5] outline-none"
              />
            </form>
          ) : (
            <div className="flex items-baseline gap-px">
              {digits.map((digit, idx) => {
                const isLeadingZero = idx < 3 && tunedHz < DIGIT_POWERS[idx];
                const sep = idx === 1 || idx === 4 || idx === 7 ? '.' : null;
                return (
                  <React.Fragment key={idx}>
                    {sep && <span className="font-mono-tabular px-0.5 text-sm text-[#4A505E]">{sep}</span>}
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
                      title="Click: +1 · Click derecho: -1 · Rueda: ajustar dígito"
                      className={`font-mono-tabular rounded px-0.5 text-[15px] font-semibold transition hover:bg-[#20232C] hover:text-[#3B9EFF] ${
                        isLeadingZero
                          ? 'text-[#393E4A]'
                          : idx < 4
                            ? 'text-[#F1F3F5]'
                            : idx < 7
                              ? 'text-[#B8C2D1]'
                              : 'text-[#6E7685]'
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
                title="Introducir frecuencia manualmente"
                className="ml-1.5 whitespace-nowrap rounded px-1 py-0.5 text-[10px] font-medium text-[#7B8393] hover:bg-[#1C1F27] hover:text-[#F1F3F5]"
              >
                MHz
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center: Monochrome Segmented Control */}
      <nav className="flex h-7 items-center rounded-md border border-[#23262F] bg-[#090A0D] p-0.5">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`h-6 whitespace-nowrap rounded px-3 text-xs font-medium transition ${
                active
                  ? 'bg-[#22252E] text-[#F1F3F5] shadow-xs'
                  : 'text-[#8C93A0] hover:text-[#F1F3F5]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Right: Audio, Bandplans, Search, Engine */}
      <div className="flex items-center gap-1.5">
        <div className="flex h-7 items-center gap-1.5 rounded border border-[#23262F] bg-[#171920] px-2">
          <button
            type="button"
            onClick={onToggleAudio}
            className={`transition ${state.audioEnabled ? 'text-[#3B9EFF]' : 'text-[#8C93A0] hover:text-[#F1F3F5]'}`}
            title={state.audioEnabled ? 'Silenciar monitor de audio' : 'Activar monitor de audio'}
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
            className="w-12"
            title="Volumen"
          />
        </div>

        <button
          type="button"
          onClick={onOpenBandplans}
          className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded border border-[#23262F] bg-[#171920] px-2.5 text-xs font-medium text-[#CBD2DC] transition hover:bg-[#20232C] hover:text-white"
          title="Gestionar mapas de frecuencia por región y temática"
        >
          <Layers className="h-3.5 w-3.5 text-[#8C93A0]" />
          <span>Mapas</span>
          <span className="font-mono-tabular text-[10px] text-[#7B8393]">{activePackCount}</span>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded border border-[#23262F] bg-[#171920] px-2 text-xs text-[#969CA8] transition hover:bg-[#20232C] hover:text-white"
          title="Paleta de comandos y frecuencias (Ctrl/Cmd + K)"
        >
          <Search className="h-3.5 w-3.5" />
          <kbd className="font-mono-tabular text-[10px] text-[#6E7685]">⌘K</kbd>
        </button>

        <button
          type="button"
          onClick={() => onChangeEngineMode(state.engineMode === 'sandbox' ? 'bridge' : 'sandbox')}
          className="flex h-7 items-center gap-1.5 whitespace-nowrap rounded border border-[#23262F] bg-[#171920] px-2.5 text-xs font-medium text-[#CBD2DC] transition hover:bg-[#20232C] hover:text-white"
          title="Alternar entre Sandbox RF y motor C++ SDR++ Bridge"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
          <span>{state.engineMode === 'sandbox' ? 'Sandbox' : 'SDR++ Bridge'}</span>
        </button>
      </div>
    </header>
  );
};
