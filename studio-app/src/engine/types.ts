import type {
  AntennaId,
  CoaxId,
  DemodMode,
  LocationId,
  PolarizationType,
} from '@/rf/types';

import type { NativeDecoderStatus } from '@/decoders/types';

export type EngineMode = 'sandbox' | 'bridge';
export type BridgeStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
export type ColormapId = 'inferno' | 'phosphor' | 'viridis' | 'classic';
export type WorkspaceTab = 'radio' | 'decoders';
export type StationTab = 'polarization' | 'catalog' | 'wavelength' | 'dsp';

export interface FrequencyBookmark {
  id: string;
  label: string;
  freqHz: number;
  mode: DemodMode;
  bandwidthHz: number;
}

export interface VfoState {
  id: string;
  name: string;
  offsetHz: number;
  bandwidthHz: number;
  mode: DemodMode;
  color: string;
  squelchEnabled: boolean;
  squelchDb: number;
  deemphasisUs: 0 | 50 | 75;
  notchEnabled: boolean;
  notchOffsetHz: number;
}

export interface StudioState {
  engineMode: EngineMode;
  bridgeUrl: string;
  bridgeStatus: BridgeStatus;
  bridgeError: string | null;
  bridgeSources: string[];
  selectedSource: string;
  nativeDecoders: NativeDecoderStatus[];

  running: boolean;
  centerFreqHz: number;
  sampleRateHz: number;
  viewBandwidthHz: number;
  viewOffsetHz: number;

  fftBins: number;
  fftSize: number;
  fftWindow: 'rectangular' | 'blackman' | 'nuttall';
  fftMinDb: number;
  fftMaxDb: number;
  colormap: ColormapId;
  phosphorPersistence: boolean;
  peakHold: boolean;

  vfos: VfoState[];
  selectedVfoId: string;
  stepHz: number;

  // Front-end & Physical RF chain (real in Bridge when supported, simulated live in Sandbox)
  rfGainDb: number;
  agcEnabled: boolean;
  fmNotchEnabled: boolean;
  antennaId: AntennaId;
  rxPolarization: PolarizationType;
  locationId: LocationId;
  antennaHeightM: number;
  coaxId: CoaxId;
  coaxLengthM: number;

  // Audio & Recorder
  audioEnabled: boolean;
  audioVolume: number;
  recording: boolean;
  recordingSeconds: number;
  lastRecordingSummary: string | null;

  // Measured live telemetry
  snrDb: number;
  signalPeakDb: number;
  noiseFloorDb: number;
  clipping: boolean;
}

export interface FftFrame {
  timestampMs: number;
  centerFreqHz: number;
  sampleRateHz: number;
  minDb: number;
  maxDb: number;
  bins: Float32Array;
}
