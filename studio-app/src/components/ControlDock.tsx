import React from 'react';
import { Disc, Plus, Trash2 } from 'lucide-react';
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
    <aside className="flex w-72 shrink-0 flex-col divide-y divide-[#23262F] overflow-y-auto border-l border-[#23262F] bg-[#111216]">
      {/* Demodulator Section */}
      <section className="p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
            Demodulador · {activeVfo?.name}
          </h3>
          <span className="font-mono-tabular text-[11px] text-[#969CA8]">
            {((state.centerFreqHz + (activeVfo?.offsetHz ?? 0)) / 1e6).toFixed(4)} MHz
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {MODES.map((m) => {
            const active = activeVfo?.mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onSetDemodMode(m)}
                className={`h-7 rounded border text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#3B9EFF]/60 bg-[#3B9EFF]/18 text-[#7CC4FF]'
                    : 'border-[#23262F] bg-[#171920] text-[#969CA8] hover:bg-[#1E212B] hover:text-[#F1F3F5]'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>

        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#969CA8]">Ancho de filtro</span>
            <span className="font-mono-tabular text-[#E2E8F0]">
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
            className="w-full"
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[#969CA8]">Paso de sintonía</span>
          <select
            value={state.stepHz}
            onChange={(e) => onSetStep(parseInt(e.target.value, 10))}
            className="h-6 rounded border border-[#23262F] bg-[#171920] px-1.5 text-[11px] text-[#E2E8F0] outline-none"
          >
            {STEPS.map((s) => (
              <option key={s.hz} value={s.hz}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 space-y-1 border-t border-[#23262F]/70 pt-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <label className="flex cursor-pointer items-center gap-1.5 text-[#CBD2DC]">
              <input
                type="checkbox"
                checked={activeVfo.squelchEnabled}
                onChange={(e) => onSetSquelch(e.target.checked, activeVfo.squelchDb)}
              />
              Squelch
            </label>
            <span className="font-mono-tabular text-[#969CA8]">{activeVfo.squelchDb} dBFS</span>
          </div>
          <input
            type="range"
            min={-120}
            max={-20}
            step={1}
            value={activeVfo.squelchDb}
            onChange={(e) => onSetSquelch(activeVfo.squelchEnabled, parseInt(e.target.value, 10))}
            className="w-full"
          />
        </div>

        {isPro && (
          <div className="mt-2.5 space-y-2 border-t border-[#23262F]/70 pt-2.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#969CA8]">De-énfasis FM</span>
              <div className="flex gap-1">
                {([0, 50, 75] as const).map((us) => (
                  <button
                    key={us}
                    type="button"
                    onClick={() => onSetDeemphasis(us)}
                    className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                      activeVfo.deemphasisUs === us
                        ? 'border-[#3B9EFF]/60 bg-[#3B9EFF]/18 text-[#7CC4FF]'
                        : 'border-[#23262F] bg-[#171920] text-[#8C93A0]'
                    }`}
                  >
                    {us === 0 ? 'Off' : `${us} µs`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between text-[#CBD2DC]">
              <span>Filtro Notch IF</span>
              <input type="checkbox" checked={activeVfo.notchEnabled} onChange={onToggleNotch} />
            </label>
          </div>
        )}
      </section>

      {/* Multi-VFO Section (Pro) */}
      {isPro && (
        <section className="p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
              Multi-VFO ({state.vfos.length})
            </h3>
            <button
              type="button"
              onClick={onAddVfo}
              className="flex items-center gap-1 rounded border border-[#23262F] bg-[#171920] px-2 py-0.5 text-[10px] font-medium text-[#CBD2DC] hover:bg-[#20232C] hover:text-white"
            >
              <Plus className="h-3 w-3" />
              Añadir
            </button>
          </div>

          <div className="space-y-1">
            {state.vfos.map((v) => {
              const selected = v.id === state.selectedVfoId;
              return (
                <div
                  key={v.id}
                  className={`flex items-center justify-between rounded border px-2 py-1 text-[11px] transition ${
                    selected
                      ? 'border-[#3B9EFF]/45 bg-[#191D26] text-[#F1F3F5]'
                      : 'border-[#23262F] bg-[#14161D] text-[#8C93A0]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectVfo(v.id)}
                    className="flex flex-1 items-center gap-2 text-left"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: v.color }} />
                    <span className="font-medium">{v.name}</span>
                    <span className="font-mono-tabular text-[10px] text-[#7B8393]">
                      {((state.centerFreqHz + v.offsetHz) / 1e6).toFixed(3)} · {v.mode}
                    </span>
                  </button>
                  {state.vfos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveVfo(v.id)}
                      className="rounded p-0.5 text-[#5E6472] hover:text-rose-400"
                      title="Eliminar VFO"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* RF Front-end & Display Section */}
      <section className="p-3">
        <h3 className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
          Receptor RF & Espectro
        </h3>

        <div className="space-y-2.5 text-[11px]">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[#969CA8]">Ganancia LNA</span>
              <span
                className={`font-mono-tabular ${
                  state.clipping ? 'font-semibold text-rose-400' : 'text-[#E2E8F0]'
                }`}
              >
                {state.rfGainDb} dB {state.clipping ? '· CLIP' : ''}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={state.rfGainDb}
              onChange={(e) => onSetGain(parseInt(e.target.value, 10))}
              className="mt-1 w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex cursor-pointer items-center gap-1.5 rounded border border-[#23262F] bg-[#171920] px-2 py-1 text-[#CBD2DC]">
              <input type="checkbox" checked={state.agcEnabled} onChange={onToggleAgc} />
              <span>AGC</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded border border-[#23262F] bg-[#171920] px-2 py-1 text-[#CBD2DC]">
              <input type="checkbox" checked={state.fmNotchEnabled} onChange={onToggleFmNotch} />
              <span>FM Notch</span>
            </label>
          </div>

          {isPro && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[#969CA8]">Sample Rate</span>
                <select
                  value={state.sampleRateHz}
                  onChange={(e) => onSetSampleRate(parseInt(e.target.value, 10))}
                  className="h-6 rounded border border-[#23262F] bg-[#171920] px-1.5 text-[11px] text-[#E2E8F0]"
                >
                  <option value={1024000}>1.024 MS/s</option>
                  <option value={2048000}>2.048 MS/s</option>
                  <option value={2400000}>2.400 MS/s</option>
                  <option value={4000000}>4.000 MS/s</option>
                  <option value={8000000}>8.000 MS/s</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#969CA8]">FFT Size</span>
                <select
                  value={state.fftSize}
                  onChange={(e) => onSetFftSize(parseInt(e.target.value, 10))}
                  className="h-6 rounded border border-[#23262F] bg-[#171920] px-1.5 text-[11px] text-[#E2E8F0]"
                >
                  <option value={8192}>8 192</option>
                  <option value={32768}>32 768</option>
                  <option value={65536}>65 536</option>
                  <option value={131072}>131 072</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#8C93A0]">Piso {state.fftMinDb} dB</span>
                  <input
                    type="range"
                    min={-150}
                    max={-40}
                    step={5}
                    value={state.fftMinDb}
                    onChange={(e) => onSetFftRange(parseInt(e.target.value, 10), state.fftMaxDb)}
                    className="mt-1 w-full"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#8C93A0]">Techo {state.fftMaxDb} dB</span>
                  <input
                    type="range"
                    min={-50}
                    max={10}
                    step={5}
                    value={state.fftMaxDb}
                    onChange={(e) => onSetFftRange(state.fftMinDb, parseInt(e.target.value, 10))}
                    className="mt-1 w-full"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* IQ Recorder (Pro) */}
      {isPro && (
        <section className="p-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
              <Disc className={`h-3 w-3 ${state.recording ? 'text-rose-400 animate-spin' : ''}`} />
              Grabador IQ
            </h3>
            <button
              type="button"
              onClick={onToggleRecord}
              className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                state.recording
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                  : 'border-[#23262F] bg-[#171920] text-[#CBD2DC] hover:bg-[#20232C]'
              }`}
            >
              {state.recording ? `Parar (${state.recordingSeconds}s)` : 'Grabar IQ'}
            </button>
          </div>
          {state.lastRecordingSummary && (
            <p className="mt-1.5 text-[10px] text-emerald-400">{state.lastRecordingSummary}</p>
          )}
        </section>
      )}

      {/* SDR++ C++ Bridge Section */}
      <section className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#6E7685]">
            SDR++ Bridge
          </h3>
          <span className="font-mono-tabular text-[10px] text-[#5E6472]">{state.bridgeStatus}</span>
        </div>

        <div className="flex gap-1.5">
          <input
            value={state.bridgeUrl}
            onChange={(e) => onSetBridgeUrl(e.target.value)}
            placeholder="ws://127.0.0.1:5259"
            className="font-mono-tabular h-7 min-w-0 flex-1 rounded border border-[#23262F] bg-[#090A0D] px-2 text-[11px] text-[#E2E8F0] outline-none focus:border-[#3B9EFF]"
          />
          {state.bridgeStatus === 'connected' ? (
            <button
              type="button"
              onClick={onDisconnectBridge}
              className="h-7 rounded border border-rose-500/40 bg-rose-500/15 px-2.5 text-[11px] font-medium text-rose-300"
            >
              Off
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectBridge}
              className="h-7 rounded border border-[#23262F] bg-[#171920] px-2.5 text-[11px] font-medium text-[#CBD2DC] hover:bg-[#20232C] hover:text-white"
            >
              Conectar
            </button>
          )}
        </div>

        {state.bridgeError && <p className="mt-1.5 text-[10px] text-rose-400">{state.bridgeError}</p>}

        {state.bridgeSources.length > 0 && (
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[#969CA8]">Fuente</span>
            <select
              value={state.selectedSource}
              onChange={(e) => onSelectSource(e.target.value)}
              className="h-6 rounded border border-[#23262F] bg-[#171920] px-1.5 text-[11px] text-[#E2E8F0]"
            >
              {state.bridgeSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>
    </aside>
  );
};
