import React, { useState } from 'react';
import { useI18n } from '@/i18n/I18nContext';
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
  const { locale, t } = useI18n();
  const [selectedStage, setSelectedStage] = useState('vfo');
  const activeVfo = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const ant = getAntennaById(state.antennaId);
  const loc = getLocationById(state.locationId);
  const antLabel = t.antennaLab.antennas[ant.id]?.shortName ?? ant.shortName;
  const locLabel = t.antennaLab.locations[loc.id] ?? loc.shortName;

  const stages: StageInfo[] = [
    {
      id: 'antenna',
      title: t.dsp.stages.antennaTitle,
      metric: `${antLabel} · ${locLabel}`,
      detail: t.dsp.stages.antennaDetail,
    },
    {
      id: 'frontend',
      title: t.dsp.stages.frontendTitle,
      metric: `${(state.sampleRateHz / 1e6).toFixed(2)} MS/s · LNA ${state.rfGainDb} dB`,
      detail: t.dsp.stages.frontendDetail,
    },
    {
      id: 'fft',
      title: t.dsp.stages.fftTitle,
      metric: `${state.fftSize.toLocaleString(locale === 'en' ? 'en-US' : 'es-ES')} pts · ${state.fftWindow}`,
      detail: t.dsp.stages.fftDetail,
    },
    {
      id: 'vfo',
      title: t.dsp.stages.vfoTitle,
      metric: `BW ${(activeVfo.bandwidthHz / 1000).toFixed(1)} kHz · Off ${(activeVfo.offsetHz / 1000).toFixed(1)} kHz`,
      detail: t.dsp.stages.vfoDetail,
    },
    {
      id: 'demod',
      title: t.dsp.stages.demodTitle,
      metric: `${activeVfo.mode} · ${activeVfo.deemphasisUs} µs`,
      detail: t.dsp.stages.demodDetail,
    },
    {
      id: 'audio',
      title: t.dsp.stages.audioTitle,
      metric: activeVfo.squelchEnabled ? `${activeVfo.squelchDb} dB` : t.dsp.stages.openStatus,
      detail: t.dsp.stages.audioDetail,
    },
  ];

  const current = stages.find((s) => s.id === selectedStage) ?? stages[3];

  return (
    <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
          {t.dsp.title}
        </span>
        <span className="text-[11px] text-[var(--ink-muted)]">{t.dsp.subtitle}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
        {stages.map((st) => {
          const active = selectedStage === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setSelectedStage(st.id)}
              className={`p-2 text-left transition ${
                active
                  ? 'bg-[var(--active-bg)] text-[var(--active-ink)]'
                  : 'bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:bg-[var(--bg-chassis)]'
              }`}
            >
              <div
                className={`text-[11px] font-medium ${
                  active ? 'text-[var(--active-ink)]' : 'text-[var(--ink-primary)]'
                }`}
              >
                {st.title}
              </div>
              <div
                className={`font-mono-tabular mt-0.5 text-[10px] truncate ${
                  active ? 'opacity-80' : 'text-[var(--ink-muted)]'
                }`}
              >
                {st.metric}
              </div>
            </button>
          );
        })}
      </div>

      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-chassis)] px-3 py-2 text-xs">
        <span className="font-semibold text-[var(--ink-primary)]">{current.title}: </span>
        <span className="text-[var(--ink-secondary)]">{current.detail}</span>
      </div>
    </div>
  );
};
