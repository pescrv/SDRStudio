export type DemodMode = 'NFM' | 'WFM' | 'AM' | 'USB' | 'LSB' | 'CW' | 'DSB' | 'RAW';

export type BandplanKind = 'region' | 'theme';

export type BandCategory =
  | 'broadcast'
  | 'amateur'
  | 'aviation'
  | 'maritime'
  | 'satellite'
  | 'ism-iot'
  | 'pmr-cb'
  | 'utility'
  | 'navigation'
  | 'public-safety';

export type PolarizationType = 'vertical' | 'horizontal' | 'rhcp' | 'lhcp' | 'mixed';

export type PropagationType =
  | 'line-of-sight'
  | 'ionospheric-skywave'
  | 'groundwave'
  | 'satellite-pass';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface BandRecommendedConfig {
  mode: DemodMode;
  bandwidthHz: number;
  stepHz: number;
  squelchDb?: number;
  deemphasisUs?: 0 | 50 | 75;
}

export interface BandRfProfile {
  polarization: PolarizationType;
  recommendedAntennas: string[];
  propagation: PropagationType;
  idealLocation: string;
  coaxNote?: string;
}

export interface BandLearningInfo {
  summary: string;
  whatYouHear: string;
  tips: string[];
  difficulty: DifficultyLevel;
  harecTopic?: string;
}

export interface BandEntry {
  id: string;
  name: string;
  shortLabel: string;
  startHz: number;
  endHz: number;
  centerHz?: number;
  color?: string;
  category: BandCategory;
  recommended: BandRecommendedConfig;
  rfProfile: BandRfProfile;
  learning: BandLearningInfo;
}

export interface BandplanPack {
  $schema?: string;
  id: string;
  name: string;
  kind: BandplanKind;
  code: string;
  region?: string;
  description: string;
  color: string;
  defaultEnabled: boolean;
  author?: string;
  version: string;
  bands: BandEntry[];
}

export interface ResolvedBand extends BandEntry {
  packId: string;
  packName: string;
  packKind: BandplanKind;
  packCode: string;
  packColor: string;
}

export type AntennaId =
  | 'half-wave-dipole'
  | 'quarter-wave'
  | 'v-dipole-120'
  | 'qfh-rhcp'
  | 'discone'
  | 'yagi-directional'
  | 'mag-loop'
  | 'adsb-collinear'
  | 'hf-wire';

export interface AntennaDef {
  id: AntennaId;
  name: string;
  shortName: string;
  nativePolarization: PolarizationType;
  rotatablePolarization: boolean;
  minFreqHz: number;
  maxFreqHz: number;
  sweetSpotMinHz: number;
  sweetSpotMaxHz: number;
  gainDbi: number;
  patternType: 'omni-donut' | 'figure-eight' | 'directional-beam' | 'hemispherical-rhcp' | 'wideband-cone' | 'high-gain-horizon';
  summary: string;
  bestFor: string;
  limitation: string;
}

export type LocationId = 'indoor-desk' | 'indoor-window' | 'balcony' | 'rooftop';

export interface LocationProfile {
  id: LocationId;
  name: string;
  shortName: string;
  wallAttenuationDb: number;
  qrmNoiseDb: number;
  defaultHeightM: number;
  description: string;
}

export type CoaxId = 'rg58' | 'rg213' | 'lmr400';

export interface CoaxDef {
  id: CoaxId;
  name: string;
  lossDbPer10mAt100MHz: number;
  impedanceOhm: number;
  note: string;
}

export interface CoachFixPatch {
  mode?: DemodMode;
  bandwidthHz?: number;
  stepHz?: number;
  rfGainDb?: number;
  fmNotchEnabled?: boolean;
  antennaId?: AntennaId;
  rxPolarization?: PolarizationType;
  locationId?: LocationId;
  squelchEnabled?: boolean;
  squelchDb?: number;
}

export interface CoachDiagnostic {
  id: string;
  severity: 'critical' | 'warning' | 'tip' | 'good';
  title: string;
  explanation: string;
  fixLabel?: string;
  fixPatch?: CoachFixPatch;
}
