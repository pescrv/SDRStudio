import React, { useState } from 'react';
import { ArrowRight, Cpu, Layers } from 'lucide-react';
import type { StudioState } from '@/engine/types';
import { getAntennaById, getLocationById } from '@/rf/antennaPhysics';

interface DspXrayPanelProps {
  state: StudioState;
}

interface StageInfo {
  id: string;
  title: string;
  metric: string;
  detail: string;
}

export const DspXrayPanel: React.FC<DspXrayPanelProps> = ({ state }) => {
  const [selectedStage, setSelectedStage] = useState('vfo');
  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const ant = getAntennaById(state.antennaId);
  const loc = getLocationById(state.locationId);

  const stages: StageInfo[] = [
    {
      id: 'antenna',
      title: '1. Antena & Entorno',
      metric: `${ant.shortName} · ${loc.shortName}`,
      detail:
        'La antena convierte la onda electromagnética en microvoltios RF. Su longitud física respecto a λ, su polarización y los obstáculos determinan cuánta señal entra antes de tocar el cable.',
    },
    {
      id: 'frontend',
      title: '2. Sintonizador & ADC (IQ)',
      metric: `${(state.sampleRateHz / 1e6).toFixed(2)} MS/s · LNA ${state.rfGainDb} dB`,
      detail:
        'El mezclador en cuadratura baja la banda elegida a banda base compleja I (In-phase) y Q (Quadrature) para distinguir frecuencias por encima y por debajo del centro sin imágenes espejo.',
    },
    {
      id: 'fft',
      title: '3. FFT & Espectrograma',
      metric: `${state.fftSize.toLocaleString('es-ES')} pts · ${state.fftWindow}`,
      detail:
        'IQFrontEnd aplica una ventana (Nuttall/Blackman) y ejecuta FFTW3 para obtener el espectro en dBFS que ves arriba y que studio_bridge transmite por WebSocket a 30–60 fps.',
    },
    {
      id: 'vfo',
      title: '4. RxVFO & Filtro Paso Banda',
      metric: `BW ${(activeVfo.bandwidthHz / 1000).toFixed(1)} kHz · Offset ${(activeVfo.offsetHz / 1000).toFixed(1)} kHz`,
      detail:
        'En SDR++ cada VFO traslada en frecuencia un canal concreto dentro del ancho de banda total y lo decima/filtra. Estrechar el filtro elimina ruido adyacente y dispara el SNR.',
    },
    {
      id: 'demod',
      title: '5. Demodulador',
      metric: `${activeVfo.mode} · De-émf ${activeVfo.deemphasisUs} µs`,
      detail:
        'Extrae la información de la envolvente (AM), fase instantánea (FM/WFM), desplazamiento unilateral (USB/LSB/CW) o entrega IQ crudo (RAW) para decodificadores externos.',
    },
    {
      id: 'audio',
      title: '6. Squelch & Salida Audio',
      metric: activeVfo.squelchEnabled ? `Squelch ${activeVfo.squelchDb} dB` : 'Squelch Abierto',
      detail:
        'Compara la potencia dentro del canal contra el umbral de Squelch para silenciar estática entre transmisiones y entrega audio estéreo al sink o navegador.',
    },
  ];

  const current = stages.find((s) => s.id === selectedStage) ?? stages[3];

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <Cpu className="h-4 w-4 text-indigo-400" />
          Rayos X del Pipeline DSP en vivo (sdrpp_core)
        </h3>
        <span className="flex items-center gap-1 text-[11px] text-slate-400">
          <Layers className="h-3.5 w-3.5 text-cyan-400" />
          Haz clic en cualquier etapa para inspeccionarla
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {stages.map((st, idx) => (
          <React.Fragment key={st.id}>
            <button
              type="button"
              onClick={() => setSelectedStage(st.id)}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                selectedStage === st.id
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-white'
                  : 'border-slate-800 bg-[#070A10] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <div className="text-[11px] font-bold">{st.title}</div>
              <div className="font-mono-tabular mt-0.5 text-[10px] text-cyan-300/90">{st.metric}</div>
            </button>
            {idx < stages.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-slate-600 hidden sm:block" />}
          </React.Fragment>
        ))}
      </div>

      <div className="mt-3 rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3 text-xs">
        <div className="font-bold text-indigo-200">{current.title}</div>
        <p className="mt-1 leading-relaxed text-slate-300">{current.detail}</p>
      </div>
    </div>
  );
};
