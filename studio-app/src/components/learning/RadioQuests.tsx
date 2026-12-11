import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import type { StudioState } from '@/engine/types';
import type { DemodMode } from '@/rf/types';

interface RadioQuestsProps {
  state: StudioState;
  onQuickJump: (freqHz: number, mode?: DemodMode, bwHz?: number) => void;
}

interface QuestDef {
  id: string;
  title: string;
  goal: string;
  targetFreqHz: number;
  targetMode?: DemodMode;
  targetBwHz?: number;
  check: (state: StudioState) => boolean;
}

const QUESTS: QuestDef[] = [
  {
    id: 'q-fm-es',
    title: '1. FM Estéreo España sin distorsión',
    goal: 'Sintoniza entre 87.5 y 108 MHz en modo WFM con ancho ≥160 kHz y de-énfasis europeo de 50 µs.',
    targetFreqHz: 98_000_000,
    targetMode: 'WFM',
    targetBwHz: 200_000,
    check: (st) => {
      const vfo = st.vfos.find((v) => v.id === st.selectedVfoId) ?? st.vfos[0];
      const f = st.centerFreqHz + vfo.offsetHz;
      return f >= 87_500_000 && f <= 108_000_000 && vfo.mode === 'WFM' && vfo.bandwidthHz >= 160_000 && !st.clipping;
    },
  },
  {
    id: 'q-airband-am',
    title: '2. Banda Aérea VHF (por qué AM y no NFM)',
    goal: 'Sintoniza entre 118 y 137 MHz en modo AM sin saturar el ADC (ganancia ≤40 dB o FM Notch activo).',
    targetFreqHz: 126_500_000,
    targetMode: 'AM',
    targetBwHz: 10_000,
    check: (st) => {
      const vfo = st.vfos.find((v) => v.id === st.selectedVfoId) ?? st.vfos[0];
      const f = st.centerFreqHz + vfo.offsetHz;
      return f >= 118_000_000 && f <= 137_000_000 && vfo.mode === 'AM' && !st.clipping;
    },
  },
  {
    id: 'q-iss-sat',
    title: '3. Satélite ISS 145.800 MHz + Antena Espacial',
    goal: 'Sintoniza 145.800 MHz en NFM y monta una antena V-Dipolo 120° o QFH RHCP en Balcón o Tejado.',
    targetFreqHz: 145_800_000,
    targetMode: 'NFM',
    targetBwHz: 12_500,
    check: (st) => {
      const vfo = st.vfos.find((v) => v.id === st.selectedVfoId) ?? st.vfos[0];
      const f = st.centerFreqHz + vfo.offsetHz;
      const goodAnt = st.antennaId === 'v-dipole-120' || st.antennaId === 'qfh-rhcp' || st.antennaId === 'yagi-directional';
      const outdoor = st.locationId === 'balcony' || st.locationId === 'rooftop';
      return Math.abs(f - 145_800_000) <= 15_000 && vfo.mode === 'NFM' && goodAnt && outdoor;
    },
  },
  {
    id: 'q-pmr446',
    title: '4. PMR446 Walkie-Talkie + Squelch limpio',
    goal: 'Sintoniza en 446.0–446.2 MHz con modo NFM, antena Vertical y Squelch activado.',
    targetFreqHz: 446_006_250,
    targetMode: 'NFM',
    targetBwHz: 12_500,
    check: (st) => {
      const vfo = st.vfos.find((v) => v.id === st.selectedVfoId) ?? st.vfos[0];
      const f = st.centerFreqHz + vfo.offsetHz;
      return f >= 446_000_000 && f <= 446_200_000 && vfo.mode === 'NFM' && st.rxPolarization === 'vertical' && vfo.squelchEnabled;
    },
  },
  {
    id: 'q-40m-lsb',
    title: '5. Radioaficionados 40m (Regla HAREC de LSB)',
    goal: 'Ve a 7.000–7.200 MHz en modo LSB (banda lateral inferior) con antena HF (Loop Magnético, Dipolo o Hilo Largo).',
    targetFreqHz: 7_100_000,
    targetMode: 'LSB',
    targetBwHz: 2_700,
    check: (st) => {
      const vfo = st.vfos.find((v) => v.id === st.selectedVfoId) ?? st.vfos[0];
      const f = st.centerFreqHz + vfo.offsetHz;
      const hfAnt = st.antennaId === 'mag-loop' || st.antennaId === 'half-wave-dipole' || st.antennaId === 'hf-wire';
      return f >= 7_000_000 && f <= 7_200_000 && vfo.mode === 'LSB' && hfAnt;
    },
  },
  {
    id: 'q-adsb-uhf',
    title: '6. Optimiza UHF/1090 MHz (Cable + Altura)',
    goal: 'Sintoniza 1090 MHz (ADS-B), monta antena Colineal 1090 o Monopolo vertical en Tejado y usa coaxial LMR-400.',
    targetFreqHz: 1_090_000_000,
    targetMode: 'RAW',
    targetBwHz: 2_000_000,
    check: (st) => {
      const vfo = st.vfos.find((v) => v.id === st.selectedVfoId) ?? st.vfos[0];
      const f = st.centerFreqHz + vfo.offsetHz;
      return (
        Math.abs(f - 1_090_000_000) <= 1_500_000 &&
        (st.antennaId === 'adsb-collinear' || st.antennaId === 'quarter-wave') &&
        st.rxPolarization === 'vertical' &&
        st.locationId === 'rooftop' &&
        st.coaxId === 'lmr400'
      );
    },
  },
];

export const RadioQuests: React.FC<RadioQuestsProps> = ({ state, onQuickJump }) => {
  const completedCount = QUESTS.filter((q) => q.check(state)).length;

  return (
    <div className="rounded-lg border border-[#23262F] bg-[#111216]">
      <div className="flex items-center justify-between border-b border-[#23262F] px-3.5 py-2.5 text-xs">
        <span className="font-semibold text-[#F1F3F5]">Misiones Prácticas de Verificación</span>
        <span className="font-mono-tabular text-[11px] text-[#8C93A0]">
          {completedCount} / {QUESTS.length} completadas
        </span>
      </div>

      <div className="divide-y divide-[#23262F]">
        {QUESTS.map((q) => {
          const done = q.check(state);
          return (
            <div key={q.id} className="flex items-center justify-between gap-4 px-3.5 py-3 text-xs">
              <div className="flex items-start gap-2.5 min-w-0">
                {done ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#4A505E]" />
                )}
                <div className="min-w-0">
                  <div className={`font-medium ${done ? 'text-emerald-300' : 'text-[#F1F3F5]'}`}>{q.title}</div>
                  <p className="mt-0.5 text-[11px] text-[#8C93A0]">{q.goal}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono-tabular hidden sm:inline text-[11px] text-[#6E7685]">
                  {(q.targetFreqHz / 1e6).toFixed(3)} MHz
                </span>
                <button
                  type="button"
                  onClick={() => onQuickJump(q.targetFreqHz, q.targetMode, q.targetBwHz)}
                  className="h-7 rounded border border-[#23262F] bg-[#171920] px-2.5 text-[11px] font-medium text-[#CBD2DC] hover:bg-[#20232C] hover:text-white"
                >
                  Ir a zona
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
