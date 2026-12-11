import { evaluateAntennaSystem } from '@/rf/antennaPhysics';
import type { StudioState } from '@/engine/types';
import type {
  AcarsMessage,
  AdsbAircraft,
  AisVessel,
  AprsPacket,
  DecoderPreset,
  DmrFrame,
  Ft8Decode,
  MeteorConstellationPoint,
  MeteorTelemetry,
  PocsagMessage,
  VorTelemetry,
} from './types';

export const DECODER_CATALOG: DecoderPreset[] = [
  {
    id: 'adsb',
    name: 'ADS-B / Modo-S Radar Aéreo',
    shortName: 'ADS-B 1090',
    category: 'aviation',
    categoryLabel: 'Aviación',
    freqHz: 1_090_000_000,
    mode: 'RAW',
    bandwidthHz: 2_000_000,
    stepHz: 100_000,
    txPolarization: 'vertical',
    recommendedAntenna: 'adsb-collinear',
    summary: 'Radar en tiempo real de transpondedores de aviones a 1090 MHz: posición, altitud FL, rumbo, velocidad y squawk.',
    protocolNote: 'Pulsos PPM a 1 Mbit/s · Rango depende críticamente de altura libre y coaxial LMR-400.',
  },
  {
    id: 'acars',
    name: 'ACARS / VDL2 Mensajería Aérea',
    shortName: 'ACARS / VDL2',
    category: 'aviation',
    categoryLabel: 'Aviación',
    freqHz: 131_725_000,
    mode: 'AM',
    bandwidthHz: 12_500,
    stepHz: 25_000,
    txPolarization: 'vertical',
    recommendedAntenna: 'quarter-wave',
    summary: 'Decodifica telegramas aire-tierra de aerolíneas: informes meteorológicos, puertas de embarque y posición.',
    protocolNote: 'AM MSK 2400 bps (131.525 / 131.725 MHz en Europa).',
  },
  {
    id: 'vor',
    name: 'VOR / ILS Navegación Aeronáutica',
    shortName: 'VOR / ILS',
    category: 'aviation',
    categoryLabel: 'Aviación',
    freqHz: 113_700_000,
    mode: 'AM',
    bandwidthHz: 15_000,
    stepHz: 50_000,
    txPolarization: 'horizontal',
    recommendedAntenna: 'half-wave-dipole',
    cppModule: 'vor_receiver',
    summary: 'Calcula el radial magnético exacto e identificador Morse de radiofaros aeronáuticos VOR.',
    protocolNote: 'Respaldado por vor_receiver.so nativo · Polarización horizontal.',
  },
  {
    id: 'dmr',
    name: 'DMR / M17 / D-STAR Voz Digital',
    shortName: 'DMR / M17',
    category: 'digital-voice',
    categoryLabel: 'Voz & Pagers',
    freqHz: 438_600_000,
    mode: 'RAW',
    bandwidthHz: 12_500,
    stepHz: 12_500,
    txPolarization: 'vertical',
    recommendedAntenna: 'quarter-wave',
    summary: 'Monitorea Talkgroups TDMA (DMR TS1/TS2), indicativos y tasa de error de bit (BER) en repetidores digitales.',
    protocolNote: '4-FSK TDMA 4800 símbolos/s · Polarización vertical.',
  },
  {
    id: 'pocsag',
    name: 'POCSAG / FLEX Mensajería Pager',
    shortName: 'POCSAG / FLEX',
    category: 'digital-voice',
    categoryLabel: 'Voz & Pagers',
    freqHz: 148_625_000,
    mode: 'NFM',
    bandwidthHz: 12_500,
    stepHz: 12_500,
    txPolarization: 'vertical',
    recommendedAntenna: 'quarter-wave',
    cppModule: 'pager_decoder',
    summary: 'Decodificador de avisos FSK alfanuméricos de servicios técnicos, hospitales y telemetría industrial.',
    protocolNote: 'Respaldado por pager_decoder.so nativo en SDR++.',
  },
  {
    id: 'ft8',
    name: 'FT8 / FT4 Modos Débiles HF/VHF',
    shortName: 'FT8 / FT4',
    category: 'amateur-digital',
    categoryLabel: 'Radioafición Digital',
    freqHz: 14_074_000,
    mode: 'USB',
    bandwidthHz: 3_000,
    stepHz: 100,
    txPolarization: 'horizontal',
    recommendedAntenna: 'half-wave-dipole',
    summary: 'Decodifica comunicados DX sincronizados cada 15 segundos capaces de trabajar hasta -21 dB bajo el ruido.',
    protocolNote: '8-GFSK síncrono UTC · Siempre en USB (también en 7.074 MHz).',
  },
  {
    id: 'aprs',
    name: 'APRS Packet AX.25 / ISS',
    shortName: 'APRS 144.8',
    category: 'amateur-digital',
    categoryLabel: 'Radioafición Digital',
    freqHz: 144_800_000,
    mode: 'NFM',
    bandwidthHz: 12_500,
    stepHz: 5_000,
    txPolarization: 'vertical',
    recommendedAntenna: 'quarter-wave',
    summary: 'Telemetría de estaciones meteorológicas, rastreadores GPS móviles y digipeaters orbitales en 144.800 / 145.825 MHz.',
    protocolNote: 'AFSK 1200 bps Bell 202 sobre NFM.',
  },
  {
    id: 'ais',
    name: 'AIS Tráfico Marítimo VHF',
    shortName: 'AIS 162 MHz',
    category: 'maritime-space',
    categoryLabel: 'Marítimo & Satélites',
    freqHz: 162_000_000,
    mode: 'NFM',
    bandwidthHz: 25_000,
    stepHz: 25_000,
    txPolarization: 'vertical',
    recommendedAntenna: 'quarter-wave',
    summary: 'Seguimiento simultáneo de Canal A (161.975) y Canal B (162.025): MMSI, rumbo, velocidad y tipo de buque.',
    protocolNote: 'GMSK 9600 bps · Requiere ≥25 kHz de ancho de banda.',
  },
  {
    id: 'meteor',
    name: 'Meteor-M2 LRPT Satélite Polar',
    shortName: 'Meteor LRPT',
    category: 'maritime-space',
    categoryLabel: 'Marítimo & Satélites',
    freqHz: 137_900_000,
    mode: 'RAW',
    bandwidthHz: 120_000,
    stepHz: 5_000,
    txPolarization: 'rhcp',
    recommendedAntenna: 'qfh-rhcp',
    cppModule: 'meteor_demodulator',
    summary: 'Demodulador OQPSK 72k con diagrama de constelación en vivo, seguimiento Doppler y franjas de imagen terrestre.',
    protocolNote: 'Respaldado por meteor_demodulator.so nativo · Antena QFH RHCP o V-Dipolo 120°.',
  },
];

const SEED_FLIGHTS: Array<Omit<AdsbAircraft, 'distanceKm' | 'bearingDeg' | 'rssiDb'>> = [
  { icao: '3451C8', callsign: 'IBE3412', airline: 'Iberia', altitudeFt: 36000, speedKt: 458, headingDeg: 42, verticalFpm: 0, squawk: '4211', typeCode: 'A320' },
  { icao: '34631A', callsign: 'VLG2104', airline: 'Vueling', altitudeFt: 28400, speedKt: 426, headingDeg: 118, verticalFpm: -1400, squawk: '1000', typeCode: 'A321' },
  { icao: '4CA8E2', callsign: 'RYR8291', airline: 'Ryanair', altitudeFt: 38000, speedKt: 472, headingDeg: 215, verticalFpm: 0, squawk: '5324', typeCode: 'B738' },
  { icao: '3442F0', callsign: 'AEA045', airline: 'Air Europa', altitudeFt: 35000, speedKt: 484, headingDeg: 265, verticalFpm: 300, squawk: '2147', typeCode: 'B789' },
  { icao: '40768C', callsign: 'BAW457', airline: 'British Airways', altitudeFt: 39000, speedKt: 465, headingDeg: 14, verticalFpm: 0, squawk: '6201', typeCode: 'A320' },
  { icao: '396441', callsign: 'AFR1301', airline: 'Air France', altitudeFt: 33000, speedKt: 448, headingDeg: 35, verticalFpm: 0, squawk: '3312', typeCode: 'A220' },
  { icao: '3C65AC', callsign: 'DLH1123', airline: 'Lufthansa', altitudeFt: 37000, speedKt: 462, headingDeg: 58, verticalFpm: 0, squawk: '1120', typeCode: 'A321' },
  { icao: '347109', callsign: 'ANE8742', airline: 'Air Nostrum', altitudeFt: 19200, speedKt: 342, headingDeg: 162, verticalFpm: -1800, squawk: '4405', typeCode: 'CRJX' },
  { icao: '49521B', callsign: 'TAP712', airline: 'TAP Portugal', altitudeFt: 34000, speedKt: 451, headingDeg: 245, verticalFpm: 0, squawk: '7102', typeCode: 'A21N' },
  { icao: '3455AA', callsign: 'IBS3804', airline: 'Iberia Express', altitudeFt: 14800, speedKt: 315, headingDeg: 310, verticalFpm: 2100, squawk: '4315', typeCode: 'A320' },
  { icao: '3420D4', callsign: 'SAS421', airline: 'Salvamento SAR', altitudeFt: 6500, speedKt: 195, headingDeg: 95, verticalFpm: 0, squawk: '0024', typeCode: 'CN35' },
  { icao: '30041E', callsign: 'ITY612', airline: 'ITA Airways', altitudeFt: 38000, speedKt: 470, headingDeg: 84, verticalFpm: 0, squawk: '2054', typeCode: 'A20N' },
];

export function computeAdsbMaxRangeKm(state: StudioState): number {
  const sys = evaluateAntennaSystem({
    freqHz: 1_090_000_000,
    txPolarization: 'vertical',
    antennaId: state.antennaId,
    rxPolarization: state.rxPolarization,
    locationId: state.locationId,
    antennaHeightM: state.antennaHeightM,
    coaxId: state.coaxId,
    coaxLengthM: state.coaxLengthM,
  });
  // Map system delta roughly to realistic 40 km .. 340 km range
  const raw = 210 + sys.netSnrDeltaDb * 5.2 - (state.clipping ? 45 : 0);
  return Math.round(Math.max(35, Math.min(340, raw)));
}

export function generateAdsbSnapshot(state: StudioState, timeSec: number): {
  maxRangeKm: number;
  aircraft: AdsbAircraft[];
} {
  const maxRangeKm = computeAdsbMaxRangeKm(state);
  const aircraft: AdsbAircraft[] = [];

  SEED_FLIGHTS.forEach((f, idx) => {
    const baseBearing = (idx * 31 + 18) % 360;
    const baseDist = 28 + ((idx * 47) % 245);
    const orbitDrift = Math.sin(timeSec * 0.08 + idx * 0.9) * 18;
    const distanceKm = Number(Math.max(12, Math.min(310, baseDist + orbitDrift)).toFixed(1));
    const bearingDeg = Math.round((baseBearing + timeSec * (0.4 + (idx % 3) * 0.25)) % 360);

    if (distanceKm <= maxRangeKm) {
      const margin = (maxRangeKm - distanceKm) / Math.max(1, maxRangeKm);
      const rssiDb = Number((-88 + margin * 36).toFixed(1));
      aircraft.push({
        ...f,
        altitudeFt: Math.max(3000, f.altitudeFt + Math.round(Math.sin(timeSec * 0.2 + idx) * (f.verticalFpm !== 0 ? 400 : 0))),
        distanceKm,
        bearingDeg,
        rssiDb,
      });
    }
  });

  return {
    maxRangeKm,
    aircraft: aircraft.sort((a, b) => a.distanceKm - b.distanceKm),
  };
}

export function generateVorTelemetry(state: StudioState, timeSec: number): VorTelemetry {
  const sys = evaluateAntennaSystem({
    freqHz: 113_700_000,
    txPolarization: 'horizontal',
    antennaId: state.antennaId,
    rxPolarization: state.rxPolarization,
    locationId: state.locationId,
    antennaHeightM: state.antennaHeightM,
    coaxId: state.coaxId,
    coaxLengthM: state.coaxLengthM,
  });
  const radialDeg = Math.round((242 + Math.sin(timeSec * 0.15) * 4 + 360) % 360);
  const phaseLockPct = Math.round(Math.max(25, Math.min(99, 88 + sys.netSnrDeltaDb * 1.4 - (state.clipping ? 20 : 0))));
  return {
    stationId: 'RBO',
    stationName: 'VOR Robledillo / Somosierra',
    freqMhz: 113.7,
    radialDeg,
    toFrom: 'FROM',
    cdiDeviation: Number((Math.sin(timeSec * 0.4) * 0.18).toFixed(2)),
    morsePattern: '.-.  -...  ---',
    phaseLockPct,
    polMismatchDb: sys.polarizationLossDb,
  };
}

export function generateMeteorTelemetry(state: StudioState, timeSec: number): MeteorTelemetry {
  const sys = evaluateAntennaSystem({
    freqHz: 137_900_000,
    txPolarization: 'rhcp',
    antennaId: state.antennaId,
    rxPolarization: state.rxPolarization,
    locationId: state.locationId,
    antennaHeightM: state.antennaHeightM,
    coaxId: state.coaxId,
    coaxLengthM: state.coaxLengthM,
  });
  const effSnr = Math.max(1.5, Math.min(22, 14 + sys.netSnrDeltaDb * 0.48 - (state.clipping ? 6 : 0)));
  const sigma = Math.max(0.06, 0.42 - effSnr * 0.017);

  const centers: Array<[number, number]> = [
    [0.68, 0.68],
    [-0.68, 0.68],
    [-0.68, -0.68],
    [0.68, -0.68],
  ];

  const points: MeteorConstellationPoint[] = [];
  for (let idx = 0; idx < 64; idx++) {
    const c = centers[idx % 4];
    const seed1 = Math.sin((idx + 1) * 19.7 + timeSec * 13.1);
    const seed2 = Math.cos((idx + 1) * 31.3 + timeSec * 17.7);
    const phaseJitter = effSnr < 8 ? timeSec * 0.9 : 0;
    const cosJ = Math.cos(phaseJitter);
    const sinJ = Math.sin(phaseJitter);
    const rx = c[0] + seed1 * sigma;
    const ry = c[1] + seed2 * sigma;
    points.push({
      i: Number((rx * cosJ - ry * sinJ).toFixed(3)),
      q: Number((rx * sinJ + ry * cosJ).toFixed(3)),
    });
  }

  return {
    satellite: 'METEOR-M2-4 (LRPT 72k)',
    elevationDeg: Math.round(42 + Math.sin(timeSec * 0.05) * 32),
    dopplerHz: Math.round(Math.sin(timeSec * 0.08) * 3150),
    viterbiLock: effSnr >= 7.5,
    snrDb: Number(effSnr.toFixed(1)),
    syncFrames: Math.floor(142 + timeSec * 2.4),
    points,
  };
}

function formatUtc(offsetSec = 0): string {
  const d = new Date(Date.now() - offsetSec * 1000);
  return d.toISOString().slice(11, 19);
}

export function generateAcarsLog(tick: number): AcarsMessage[] {
  const msgs: Array<Omit<AcarsMessage, 'id' | 'timeUtc'>> = [
    { flight: 'IBE3412', reg: 'EC-MXY', label: 'H1', channel: '131.725', text: 'POS N4028W00334 FL360 M052 WIND 285/64KT ETA LEMD 1048Z', snrDb: 19.4 },
    { flight: 'VLG2104', reg: 'EC-NBN', label: 'SA', channel: '131.525', text: 'METAR LEBL 111000Z 14011KT 9999 FEW035 17/09 Q1021 NOSIG', snrDb: 16.8 },
    { flight: 'RYR8291', reg: 'EI-EKR', label: 'Q0', channel: '131.725', text: 'LINK TEST OK · VDL2 HANDOFF TO MAD-CTR READY', snrDb: 15.2 },
    { flight: 'AEA045', reg: 'EC-MIG', label: '5Z', channel: '131.725', text: 'REQUEST GATE T1-B24 PAX 268 FUEL REM 12.4T', snrDb: 21.0 },
    { flight: 'BAW457', reg: 'G-EUYN', label: '21', channel: '131.525', text: 'POS N4211W00145 FL390 TOB 0912Z EST EGLL 1205Z', snrDb: 13.7 },
  ];
  return msgs.map((m, idx) => ({
    ...m,
    id: `acars-${idx}-${tick % 100}`,
    timeUtc: formatUtc(idx * 14),
  }));
}

export function generateDmrLog(state: StudioState, tick: number): DmrFrame[] {
  const berBase = Math.max(0.1, Number((3.4 - Math.min(state.snrDb, 28) * 0.11).toFixed(2)));
  const rows: Array<Omit<DmrFrame, 'id' | 'timeUtc' | 'berPct'>> = [
    { protocol: 'DMR', talkgroup: 'TG 214 España', srcId: '2140184', callsign: 'EA4GKL', slot: 'TS1', colorCode: 1, rssiDb: -62 },
    { protocol: 'DMR', talkgroup: 'TG 21408 Madrid', srcId: '2142811', callsign: 'EA4FTR', slot: 'TS2', colorCode: 1, rssiDb: -68 },
    { protocol: 'M17', talkgroup: 'M17-ESP A', srcId: 'M17-214', callsign: 'EA3BXT', slot: 'M17-STR', colorCode: 0, rssiDb: -71 },
    { protocol: 'DMR', talkgroup: 'TG 91 Worldwide', srcId: '2624910', callsign: 'DL5KMA', slot: 'TS1', colorCode: 1, rssiDb: -64 },
    { protocol: 'D-STAR', talkgroup: 'DCS018 B', srcId: 'REF018', callsign: 'EA7KLM', slot: 'TS2', colorCode: 1, rssiDb: -74 },
  ];
  return rows.map((r, idx) => ({
    ...r,
    id: `dmr-${idx}-${tick % 100}`,
    timeUtc: formatUtc(idx * 9),
    berPct: Number((berBase + idx * 0.08).toFixed(2)),
  }));
}

export function generatePocsagLog(tick: number): PocsagMessage[] {
  const msgs: Array<Omit<PocsagMessage, 'id' | 'timeUtc'>> = [
    { protocol: 'POCSAG-1200', capcode: '0142880', func: 'ALPHANUM', message: 'MED-ALERTA: Equipo guardia planta 3 revisar monitor ECG-12' },
    { protocol: 'POCSAG-2400', capcode: '0884120', func: 'ALPHANUM', message: 'BOMBEROS-SECTOR2: Salida preventiva aviso forestal cuadrante N40' },
    { protocol: 'FLEX', capcode: '1204510', func: 'NUMERIC', message: 'SUBESTACION-44 TELEMETRIA OK 22.4KV TEMP 31C' },
    { protocol: 'POCSAG-1200', capcode: '0310904', func: 'ALPHANUM', message: 'MANT-ASCENSOR: Edificio Norte parada piso 4 código E-17' },
  ];
  return msgs.map((m, idx) => ({
    ...m,
    id: `pocsag-${idx}-${tick % 100}`,
    timeUtc: formatUtc(idx * 18),
  }));
}

export function generateFt8Log(tick: number): Ft8Decode[] {
  const slot = formatUtc(0).slice(0, 6) + (new Date().getUTCSeconds() >= 30 ? '30' : '00');
  const rows: Array<Omit<Ft8Decode, 'id' | 'utcSlot'>> = [
    { snrDb: -7, dtSec: 0.1, audioHz: 1142, callsign: 'EA4URE', grid: 'IN80', message: 'CQ EA4URE IN80' },
    { snrDb: -14, dtSec: 0.2, audioHz: 1580, callsign: 'F6KOP', grid: 'JN18', message: 'EA4URE F6KOP -12' },
    { snrDb: -18, dtSec: -0.1, audioHz: 845, callsign: 'G3PQA', grid: 'IO91', message: 'CQ DX G3PQA IO91' },
    { snrDb: -4, dtSec: 0.0, audioHz: 1924, callsign: 'I2VGW', grid: 'JN45', message: 'DL2MA I2VGW R-06' },
    { snrDb: -20, dtSec: 0.3, audioHz: 2210, callsign: 'K1JT', grid: 'FN20', message: 'CQ POTA K1JT FN20' },
    { snrDb: -11, dtSec: 0.1, audioHz: 615, callsign: 'CT1DRB', grid: 'IM58', message: 'CT1DRB EA7TN RR73' },
  ];
  return rows.map((r, idx) => ({
    ...r,
    id: `ft8-${idx}-${tick % 100}`,
    utcSlot: slot,
  }));
}

export function generateAprsLog(tick: number): AprsPacket[] {
  const rows: Array<Omit<AprsPacket, 'id' | 'timeUtc'>> = [
    { source: 'EA4RKU-10', path: 'TCPIP*,qAC', symbol: 'iGate', summary: 'IGate Madrid Centro · Rx SNR 22 dB · 144.800 MHz' },
    { source: 'EA4GKL-9', path: 'WIDE1-1,WIDE2-1', symbol: 'Móvil', summary: '40.489N / 003.681W · 94 km/h rumbo 015° · "QSY 145.500"' },
    { source: 'RS0ISS', path: 'ARISS,SGATE', symbol: 'ISS', summary: 'Digipeater orbital ISS 418 km altitud · Paso elevación 48°' },
    { source: 'EA4WX-13', path: 'WIDE1-1', symbol: 'Meteo', summary: 'Temp 16°C · Viento 14 km/h NW · Presión 1020.4 hPa' },
  ];
  return rows.map((r, idx) => ({
    ...r,
    id: `aprs-${idx}-${tick % 100}`,
    timeUtc: formatUtc(idx * 12),
  }));
}

export function generateAisVessels(tick: number): AisVessel[] {
  const rows: AisVessel[] = [
    { mmsi: '224019400', name: 'SALVAMAR ALTAIR', vesselType: 'SAR', sogKt: 18.4, cogDeg: 214, distanceKm: 11.2, channel: 'A (161.975)' },
    { mmsi: '224582100', name: 'CIUDAD DE PALMA', vesselType: 'Passenger', sogKt: 21.0, cogDeg: 108, distanceKm: 28.5, channel: 'B (162.025)' },
    { mmsi: '249031000', name: 'MEDITERRANEAN STAR', vesselType: 'Cargo', sogKt: 13.8, cogDeg: 64, distanceKm: 42.1, channel: 'A (161.975)' },
    { mmsi: '215842000', name: 'NORDIC HORIZON', vesselType: 'Tanker', sogKt: 11.5, cogDeg: 245, distanceKm: 56.8, channel: 'B (162.025)' },
    { mmsi: '224118920', name: 'NUEVO SAN JUAN', vesselType: 'Fishing', sogKt: 4.2, cogDeg: 332, distanceKm: 7.6 + (tick % 3) * 0.1, channel: 'A (161.975)' },
  ];
  return rows;
}
