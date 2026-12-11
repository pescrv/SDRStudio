import type { AntennaId, DemodMode, PolarizationType } from '@/rf/types';

export type DecoderId =
  | 'adsb'
  | 'acars'
  | 'vor'
  | 'dmr'
  | 'pocsag'
  | 'ft8'
  | 'aprs'
  | 'ais'
  | 'meteor';

export type DecoderCategory =
  | 'aviation'
  | 'digital-voice'
  | 'amateur-digital'
  | 'maritime-space';

export interface DecoderPreset {
  id: DecoderId;
  name: string;
  shortName: string;
  category: DecoderCategory;
  categoryLabel: string;
  freqHz: number;
  mode: DemodMode;
  bandwidthHz: number;
  stepHz: number;
  txPolarization: PolarizationType;
  recommendedAntenna: AntennaId;
  cppModule?: string;
  summary: string;
  protocolNote: string;
}

export interface AdsbAircraft {
  icao: string;
  callsign: string;
  airline: string;
  altitudeFt: number;
  speedKt: number;
  headingDeg: number;
  verticalFpm: number;
  squawk: string;
  distanceKm: number;
  bearingDeg: number;
  rssiDb: number;
  typeCode: string;
}

export interface AcarsMessage {
  id: string;
  timeUtc: string;
  flight: string;
  reg: string;
  label: string;
  channel: string;
  text: string;
  snrDb: number;
}

export interface VorTelemetry {
  stationId: string;
  stationName: string;
  freqMhz: number;
  radialDeg: number;
  toFrom: 'TO' | 'FROM';
  cdiDeviation: number;
  morsePattern: string;
  phaseLockPct: number;
  polMismatchDb: number;
}

export interface DmrFrame {
  id: string;
  timeUtc: string;
  protocol: 'DMR' | 'M17' | 'D-STAR';
  talkgroup: string;
  srcId: string;
  callsign: string;
  slot: 'TS1' | 'TS2' | 'M17-STR';
  colorCode: number;
  berPct: number;
  rssiDb: number;
}

export interface PocsagMessage {
  id: string;
  timeUtc: string;
  protocol: 'POCSAG-1200' | 'POCSAG-2400' | 'FLEX';
  capcode: string;
  func: string;
  message: string;
}

export interface Ft8Decode {
  id: string;
  utcSlot: string;
  snrDb: number;
  dtSec: number;
  audioHz: number;
  callsign: string;
  grid: string;
  message: string;
}

export interface AprsPacket {
  id: string;
  timeUtc: string;
  source: string;
  path: string;
  symbol: string;
  summary: string;
}

export interface AisVessel {
  mmsi: string;
  name: string;
  vesselType: 'Cargo' | 'Tanker' | 'SAR' | 'Passenger' | 'Fishing';
  sogKt: number;
  cogDeg: number;
  distanceKm: number;
  channel: 'A (161.975)' | 'B (162.025)';
}

export interface MeteorConstellationPoint {
  i: number;
  q: number;
}

export interface MeteorTelemetry {
  satellite: string;
  elevationDeg: number;
  dopplerHz: number;
  viterbiLock: boolean;
  snrDb: number;
  syncFrames: number;
  points: MeteorConstellationPoint[];
}

export interface NativeDecoderStatus {
  instance: string;
  module: string;
  enabled: boolean;
}
