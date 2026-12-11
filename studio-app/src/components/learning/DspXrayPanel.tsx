import React, { useState } from 'react';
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
        'La antena convierte la onda electromagnética en microvoltios RF. Su longitud respecto a λ, su polarización y los muros determinan la señal útil antes del coaxial.',
    },
    {
      id: 'frontend',
      title: '2. Sintonizador & IQ',
      metric: `${(state.sampleRateHz / 1e6).toFixed(2)} MS/s · LNA ${state.rfGainDb} dB`,
      detail:
        'El mezclador en cuadratura traslada la banda a componentes complejas I/Q para distinguir frecuencias por encima y por debajo del centro sin frecuencias imagen.',
    },
    {
      id: 'fft',
      title: '3. FFTW3 & Espectro',
      metric: `${state.fftSize.toLocaleString('es-ES')} pts · ${state.fftWindow}`,
      detail:
        'IQFrontEnd aplica ventana espectral y calcula la FFT en tiempo real que studio_bridge transmite por WebSocket (tramas binarias SFFT).',
    },
    {
      id: 'vfo',
      title: '4. RxVFO & Filtro',
      metric: `BW ${(activeVfo.bandwidthHz / 1000).toFixed(1)} kHz · Off ${(activeVfo.offsetHz / 1000).toFixed(1)} kHz`,
      detail:
        'Cada VFO selecciona un canal dentro del ancho de banda total, lo decima y aplica un filtro paso banda. Estrechar el filtro elimina ruido adyacente.',
    },
    {
      id: 'demod',
      title: '5. Demodulador',
      metric: `${activeVfo.mode} · ${activeVfo.deemphasisUs} µs`,
      detail:
        'Recupera envolvente (AM), fase instantánea (FM/WFM), banda lateral única (USB/LSB/CW) o entrega IQ crudo (RAW) hacia decodificadores digitales.',
    },
    {
      id: 'audio',
      title: '6. Squelch & Audio',
      metric: activeVfo.squelchEnabled ? `${activeVfo.squelchDb} dB` : 'Abierto',
      detail:
        'Compara la potencia del canal contra el umbral de Squelch para silenciar ruido entre transmisiones y entrega audio PCM estéreo.',
    },
  ];

  const current = stages.find((s) => s.id === selectedStage) ?? stages[3];

  return (
    <div className="rounded-lg border border-[#23262F] bg-[#111216]">
      <div className="flex items-center justify-between border-b border-[#23262F] px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#969CA8]">
          Pipeline DSP (sdrpp_core)
        </span>
        <span className="text-[11px] text-[#5E6472]">Selecciona una etapa para inspeccionar</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#23262F]">
        {stages.map((st) => {
          const active = selectedStage === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStage(st.id)}
              className={`p-2.5 text-left transition ${
                active ? 'bg-[#1B1E27] text-[#F1F3F5]' : 'bg-[#111216] text-[#8C93A0] hover:bg-[#171920]'
              }`}
            >
              <div className={`text-[11px] font-medium ${active ? 'text-[#7CC4FF]' : 'text-[#CBD2DC]'}`}>
                {st.title}
              </div>
              <div className="font-mono-tabular mt-0.5 text-[10px] text-[#7B8393] truncate">{st.metric}</div>
            </button>
          );
        })}
      </div>

      <div className="border-t border-[#23262F] bg-[#0D0E12] px-3 py-2.5 text-xs">
        <span className="font-semibold text-[#F1F3F5]">{current.title}: </span>
        <span className="text-[#969CA8]">{current.detail}</span>
      </div>
    </div>
  );
};
