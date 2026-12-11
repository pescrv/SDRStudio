import React from 'react';
import { Award, CheckCircle2, Circle, Compass, Target } from 'lucide-react';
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
    <div className="rounded-2xl border border-slate-800 bg-[#0B1018] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Award className="h-4 w-4 text-amber-400" />
            Misiones Prácticas (Verificación en tiempo real)
          </h3>
          <p className="text-xs text-slate-400">
            Cada reto comprueba en vivo la frecuencia, modulación, antena, polarización y ubicación del receptor.
          </p>
        </div>
        <span className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200">
          {completedCount} / {QUESTS.length} completadas
        </span>
      </div>

      <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {QUESTS.map((q) => {
          const done = q.check(state);
          return (
            <div
              key={q.id}
              className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                done
                  ? 'border-emerald-500/50 bg-emerald-500/10'
                  : 'border-slate-800 bg-[#070A10]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-white">{q.title}</span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-600" />
                  )}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{q.goal}</p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2">
                <span className="font-mono-tabular flex items-center gap-1 text-[10px] text-slate-400">
                  <Target className="h-3 w-3 text-cyan-400" />
                  {(q.targetFreqHz / 1e6).toFixed(3)} MHz
                </span>
                <button
                  type="button"
                  onClick={() => onQuickJump(q.targetFreqHz, q.targetMode, q.targetBwHz)}
                  className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-slate-700"
                >
                  <Compass className="h-3 w-3" />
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
