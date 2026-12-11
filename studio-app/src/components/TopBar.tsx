import React, { useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Compass,
  Cpu,
  Layers,
  Pause,
  Play,
  Radar,
  Radio,
  Search,
  Sliders,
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

  const bridgeDot =
    state.engineMode === 'sandbox'
      ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
      : state.bridgeStatus === 'connected'
        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
        : state.bridgeStatus === 'connecting'
          ? 'bg-amber-400 animate-pulse'
          : 'bg-rose-400';

  return (
    <header className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0B0F17]/95 px-3 py-1.5 backdrop-blur-md">
      {/* Brand + Play */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/20 to-indigo-600/20 text-cyan-300 shadow-inner">
            <Radio className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold tracking-tight text-white">SDRStudio</span>
              <span className="rounded bg-cyan-500/15 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-cyan-300">
                2026
              </span>
            </div>
            <p className="text-[10px] text-slate-400">SDR++ Core</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
            state.running
              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30'
          }`}
          title={state.running ? 'Pausar recepción' : 'Iniciar recepción'}
        >
          {state.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{state.running ? 'En vivo' : 'Pausado'}</span>
        </button>

        {/* Per-digit Frequency Readout */}
        <div className="flex items-center rounded-xl border border-slate-800 bg-[#07090E] px-2 py-0.5 shadow-inner">
          {editingDirect ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitDirectFreq();
              }}
              className="flex items-center gap-1"
            >
              <input
                autoFocus
                value={directInput}
                onChange={(e) => setDirectInput(e.target.value)}
                onBlur={commitDirectFreq}
                placeholder="ej. 145.800 mhz"
                className="font-mono-tabular w-40 bg-transparent text-lg font-semibold text-cyan-300 outline-none"
              />
            </form>
          ) : (
            <div className="flex items-baseline gap-0.5 select-none">
              {digits.map((digit, idx) => {
                const isLeadingZero = idx < 3 && tunedHz < DIGIT_POWERS[idx];
                const sep = idx === 1 || idx === 4 || idx === 7 ? '.' : null;
                return (
                  <React.Fragment key={idx}>
                    {sep && <span className="font-mono-tabular px-0.5 text-base text-slate-600">{sep}</span>}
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
                      title="Click: +1 · Click derecho: -1 · Rueda del ratón: ajustar dígito"
                      className={`font-mono-tabular rounded px-0.5 text-base font-bold transition hover:bg-cyan-500/20 hover:text-cyan-200 ${
                        isLeadingZero
                          ? 'text-slate-700'
                          : idx < 4
                            ? 'text-white'
                            : idx < 7
                              ? 'text-cyan-300'
                              : 'text-slate-400'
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
                title="Escribir frecuencia manualmente"
                className="ml-1.5 rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 hover:bg-slate-700 hover:text-white"
              >
                MHz
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Workspace Tabs */}
      <nav className="flex items-center rounded-xl border border-slate-800 bg-[#080B11] p-0.5">
        <button
          type="button"
          onClick={() => onChangeTab('explorer')}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
            activeTab === 'explorer'
              ? 'bg-cyan-500/20 text-cyan-200 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          Explorer
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('decoders')}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
            activeTab === 'decoders'
              ? 'bg-emerald-500/20 text-emerald-200 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radar className="h-3.5 w-3.5" />
          Decodificadores
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('pro')}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
            activeTab === 'pro'
              ? 'bg-indigo-500/25 text-indigo-200 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          Pro Lab
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('academy')}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition ${
            activeTab === 'academy'
              ? 'bg-amber-500/20 text-amber-200 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Academia RF
        </button>
      </nav>

      {/* Right actions */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenBandplans}
          className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1 text-xs font-medium text-slate-300 transition hover:border-cyan-500/40 hover:text-white"
          title="Gestionar mapas de frecuencia por región y temática (JSON)"
        >
          <Layers className="h-3.5 w-3.5 text-amber-400" />
          <span>Mapas ({activePackCount})</span>
        </button>

        {/* Engine Switch */}
        <button
          type="button"
          onClick={() => onChangeEngineMode(state.engineMode === 'sandbox' ? 'bridge' : 'sandbox')}
          className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
          title="Alternar entre Sandbox RF didáctico y motor C++ SDR++ Bridge (WebSocket)"
        >
          <span className={`h-2 w-2 rounded-full ${bridgeDot}`} />
          <Cpu className="h-3.5 w-3.5 text-slate-400" />
          <span className="hidden 2xl:inline">{state.engineMode === 'sandbox' ? 'Sandbox RF' : 'SDR++ Bridge'}</span>
          <span className="2xl:hidden">{state.engineMode === 'sandbox' ? 'Sandbox' : 'Bridge'}</span>
        </button>

        {/* Audio */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-1.5 py-1">
          <button
            type="button"
            onClick={onToggleAudio}
            className={`rounded p-0.5 transition ${
              state.audioEnabled ? 'text-cyan-300 hover:bg-cyan-500/20' : 'text-slate-400 hover:text-white'
            }`}
            title={state.audioEnabled ? 'Silenciar audio monitor' : 'Activar monitor de audio'}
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
            className="h-1 w-10 accent-cyan-400"
            title="Volumen"
          />
        </div>

        {/* Cmd+K */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1 text-xs text-slate-300 transition hover:border-cyan-500/40 hover:text-white"
          title="Paleta de comandos y frecuencias (Ctrl/Cmd + K)"
        >
          <Search className="h-3.5 w-3.5 text-cyan-400" />
          <kbd className="rounded border border-slate-700 bg-slate-800 px-1 text-[10px] text-slate-400">
            Ctrl+K
          </kbd>
        </button>

        {/* Live SNR pill */}
        <div className="hidden lg:flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1 text-xs">
          <AudioLines className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-mono-tabular font-semibold text-emerald-300">{state.snrDb.toFixed(1)} dB</span>
        </div>
      </div>
    </header>
  );
};
