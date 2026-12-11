import React from 'react';
import {
  CircleDot,
  Cpu,
  Disc,
  Plus,
  Radio,
  Sliders,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { StudioState, WorkspaceTab } from '@/engine/types';
import type { DemodMode } from '@/rf/types';

interface ControlDockProps {
  state: StudioState;
  activeTab: WorkspaceTab;
  onSetDemodMode: (mode: DemodMode) => void;
  onSetBandwidth: (bwHz: number) => void;
  onSetStep: (stepHz: number) => void;
  onSetSquelch: (enabled: boolean, db: number) => void;
  onSetDeemphasis: (us: 0 | 50 | 75) => void;
  onToggleNotch: () => void;
  onSetGain: (gainDb: number) => void;
  onToggleAgc: () => void;
  onToggleFmNotch: () => void;
  onSetSampleRate: (srHz: number) => void;
  onSetFftSize: (size: number) => void;
  onSetFftRange: (minDb: number, maxDb: number) => void;
  onAddVfo: () => void;
  onSelectVfo: (vfoId: string) => void;
  onRemoveVfo: (vfoId: string) => void;
  onToggleRecord: () => void;
  onSetBridgeUrl: (url: string) => void;
  onConnectBridge: () => void;
  onDisconnectBridge: () => void;
  onSelectSource: (name: string) => void;
}

const MODES: DemodMode[] = ['WFM', 'NFM', 'AM', 'LSB', 'USB', 'CW', 'DSB', 'RAW'];

const STEPS = [
  { label: '100 Hz', hz: 100 },
  { label: '1 kHz', hz: 1000 },
  { label: '5 kHz', hz: 5000 },
  { label: '8.33 kHz', hz: 8333 },
  { label: '12.5 kHz', hz: 12500 },
  { label: '25 kHz', hz: 25000 },
  { label: '100 kHz', hz: 100000 },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  state,
  activeTab,
  onSetDemodMode,
  onSetBandwidth,
  onSetStep,
  onSetSquelch,
  onSetDeemphasis,
  onToggleNotch,
  onSetGain,
  onToggleAgc,
  onToggleFmNotch,
  onSetSampleRate,
  onSetFftSize,
  onSetFftRange,
  onAddVfo,
  onSelectVfo,
  onRemoveVfo,
  onToggleRecord,
  onSetBridgeUrl,
  onConnectBridge,
  onDisconnectBridge,
  onSelectSource,
}) => {
  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const isPro = activeTab === 'pro';

  return (
    <aside className="flex w-full flex-col gap-3 lg:w-80 xl:w-84 shrink-0">
      {/* Demodulator & Active VFO Card */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0B1018] p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
            <Radio className="h-3.5 w-3.5 text-cyan-400" />
            Demodulador · {activeVfo?.name}
          </h3>
          <span className="font-mono-tabular text-[11px] text-cyan-300">
            {((state.centerFreqHz + (activeVfo?.offsetHz ?? 0)) / 1e6).toFixed(4)} MHz
          </span>
        </div>

        {/* Mode Grid */}
        <div className="grid grid-cols-4 gap-1.5">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSetDemodMode(m)}
              className={`rounded-lg py-1.5 text-xs font-bold transition ${
                activeVfo?.mode === m
                  ? 'border border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Bandwidth */}
        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Ancho de filtro</span>
            <span className="font-mono-tabular font-semibold text-white">
              {activeVfo.bandwidthHz >= 1000
                ? `${(activeVfo.bandwidthHz / 1000).toFixed(1)} kHz`
                : `${activeVfo.bandwidthHz} Hz`}
            </span>
          </div>
          <input
            type="range"
            min={300}
            max={activeVfo.mode === 'WFM' ? 250000 : activeVfo.mode === 'RAW' ? 2400000 : 32000}
            step={activeVfo.mode === 'WFM' ? 5000 : 250}
            value={activeVfo.bandwidthHz}
            onChange={(e) => onSetBandwidth(parseInt(e.target.value, 10))}
            className="h-1.5 w-full accent-cyan-400"
          />
        </div>

        {/* Tuning Step */}
        <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-400">Paso de sintonía</span>
          <select
            value={state.stepHz}
            onChange={(e) => onSetStep(parseInt(e.target.value, 10))}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white outline-none"
          >
            {STEPS.map((s) => (
              <option key={s.hz} value={s.hz}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Squelch */}
        <div className="mt-3 space-y-1 border-t border-slate-800/80 pt-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={activeVfo.squelchEnabled}
                onChange={(e) => onSetSquelch(e.target.checked, activeVfo.squelchDb)}
                className="accent-cyan-400"
              />
              Squelch (Silenciador)
            </label>
            <span className="font-mono-tabular text-slate-300">{activeVfo.squelchDb} dBFS</span>
          </div>
          <input
            type="range"
            min={-120}
            max={-20}
            step={1}
            value={activeVfo.squelchDb}
            onChange={(e) => onSetSquelch(activeVfo.squelchEnabled, parseInt(e.target.value, 10))}
            className="h-1.5 w-full accent-cyan-400"
          />
        </div>

        {/* Pro controls inside Demod */}
        {isPro && (
          <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">De-énfasis FM</span>
              <div className="flex gap-1">
                {([0, 50, 75] as const).map((us) => (
                  <button
                    key={us}
                    type="button"
                    onClick={() => onSetDeemphasis(us)}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      activeVfo.deemphasisUs === us
                        ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/50'
                        : 'bg-slate-900 text-slate-400 border border-slate-800'
                    }`}
                  >
                    {us === 0 ? 'Off' : `${us} µs`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-slate-300 cursor-pointer">
              <span>Filtro Notch IF (rechazo de tono)</span>
              <input
                type="checkbox"
                checked={activeVfo.notchEnabled}
                onChange={onToggleNotch}
                className="accent-indigo-400"
              />
            </label>
          </div>
        )}
      </div>

      {/* Multi-VFO Manager (Pro Lab) */}
      {isPro && (
        <div className="rounded-2xl border border-indigo-500/30 bg-[#0B1018] p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-200">
              <CircleDot className="h-3.5 w-3.5 text-indigo-400" />
              Multi-VFO ({state.vfos.length})
            </h3>
            <button
              type="button"
              onClick={onAddVfo}
              className="flex items-center gap-1 rounded-lg bg-indigo-500/20 px-2 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
            >
              <Plus className="h-3 w-3" />
              Añadir VFO
            </button>
          </div>
          <div className="space-y-1.5">
            {state.vfos.map((v) => (
              <div
                key={v.id}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition ${
                  v.id === state.selectedVfoId
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-slate-900/50 text-slate-400'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectVfo(v.id)}
                  className="flex flex-1 items-center gap-2 text-left"
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: v.color }} />
                  <span className="font-semibold">{v.name}</span>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {((state.centerFreqHz + v.offsetHz) / 1e6).toFixed(3)} MHz · {v.mode}
                  </span>
                </button>
                {state.vfos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveVfo(v.id)}
                    className="rounded p-1 text-slate-500 hover:text-rose-300"
                    title="Eliminar VFO"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RF Gain / Hardware / Display */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0B1018] p-3.5">
        <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
          <Sliders className="h-3.5 w-3.5 text-amber-400" />
          Receptor RF & Espectro
        </h3>

        <div className="space-y-2.5 text-[11px]">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Ganancia LNA RF</span>
              <span
                className={`font-mono-tabular font-semibold ${
                  state.clipping ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {state.rfGainDb} dB {state.clipping ? '· SATURANDO' : ''}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={state.rfGainDb}
              onChange={(e) => onSetGain(parseInt(e.target.value, 10))}
              className="mt-1 h-1.5 w-full accent-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-slate-300 cursor-pointer">
              <input type="checkbox" checked={state.agcEnabled} onChange={onToggleAgc} className="accent-cyan-400" />
              <span>AGC Auto</span>
            </label>
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={state.fmNotchEnabled}
                onChange={onToggleFmNotch}
                className="accent-cyan-400"
              />
              <span>FM Notch</span>
            </label>
          </div>

          {isPro && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Sample Rate</span>
                <select
                  value={state.sampleRateHz}
                  onChange={(e) => onSetSampleRate(parseInt(e.target.value, 10))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value={1024000}>1.024 MS/s</option>
                  <option value={2048000}>2.048 MS/s</option>
                  <option value={2400000}>2.400 MS/s</option>
                  <option value={4000000}>4.000 MS/s</option>
                  <option value={8000000}>8.000 MS/s</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-400">Resolución FFT</span>
                <select
                  value={state.fftSize}
                  onChange={(e) => onSetFftSize(parseInt(e.target.value, 10))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value={8192}>8 192 pts</option>
                  <option value={32768}>32 768 pts</option>
                  <option value={65536}>65 536 pts</option>
                  <option value={131072}>131 072 pts</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400">Piso ({state.fftMinDb} dB)</span>
                  <input
                    type="range"
                    min={-150}
                    max={-40}
                    step={5}
                    value={state.fftMinDb}
                    onChange={(e) => onSetFftRange(parseInt(e.target.value, 10), state.fftMaxDb)}
                    className="mt-1 h-1 w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <span className="text-slate-400">Techo ({state.fftMaxDb} dB)</span>
                  <input
                    type="range"
                    min={-50}
                    max={10}
                    step={5}
                    value={state.fftMaxDb}
                    onChange={(e) => onSetFftRange(state.fftMinDb, parseInt(e.target.value, 10))}
                    className="mt-1 h-1 w-full accent-cyan-400"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* IQ Recorder (Pro Lab) */}
      {isPro && (
        <div className="rounded-2xl border border-slate-800/90 bg-[#0B1018] p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Disc className={`h-3.5 w-3.5 ${state.recording ? 'text-rose-400 animate-spin' : 'text-slate-400'}`} />
              Grabador Baseband IQ
            </h3>
            <button
              type="button"
              onClick={onToggleRecord}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                state.recording
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-500/50'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {state.recording ? `Detener (${state.recordingSeconds}s)` : 'Grabar IQ'}
            </button>
          </div>
          {state.lastRecordingSummary && (
            <p className="mt-2 text-[11px] text-emerald-300">{state.lastRecordingSummary}</p>
          )}
        </div>
      )}

      {/* SDR++ Native C++ Bridge Connection */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0B1018] p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
            <Cpu className="h-3.5 w-3.5 text-emerald-400" />
            Motor Nativo SDR++ Bridge
          </h3>
          <span className="text-[10px] font-semibold uppercase text-slate-400">{state.bridgeStatus}</span>
        </div>

        <div className="flex gap-1.5">
          <input
            value={state.bridgeUrl}
            onChange={(e) => onSetBridgeUrl(e.target.value)}
            placeholder="ws://127.0.0.1:5259"
            className="font-mono-tabular min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-500/50"
          />
          {state.bridgeStatus === 'connected' ? (
            <button
              type="button"
              onClick={onDisconnectBridge}
              className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200"
            >
              <WifiOff className="h-3.5 w-3.5" />
              Off
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectBridge}
              className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Wifi className="h-3.5 w-3.5" />
              Conectar
            </button>
          )}
        </div>

        {state.bridgeError && <p className="mt-1.5 text-[11px] text-rose-300">{state.bridgeError}</p>}

        {state.bridgeSources.length > 0 && (
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-400">Hardware Source</span>
            <select
              value={state.selectedSource}
              onChange={(e) => onSelectSource(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
            >
              {state.bridgeSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>
        )}

        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
          Ejecuta SDR++ con <code className="text-slate-300">studio_bridge</code> activo para hardware real RTL-SDR,
          HackRF, Airspy, SoapySDR o archivos IQ.
        </p>
      </div>
    </aside>
  );
};
