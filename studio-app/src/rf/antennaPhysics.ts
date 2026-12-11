import type {
  AntennaDef,
  AntennaId,
  CoaxDef,
  CoaxId,
  LocationId,
  LocationProfile,
  PolarizationType,
} from './types';

export const SPEED_OF_LIGHT_MPS = 299_792_458;

export interface AntennaDimensions {
  wavelengthM: number;
  halfWaveDipoleM: number;
  dipoleArmM: number;
  quarterWaveMonopoleM: number;
  yagiReflectorM: number;
  yagiDirectorM: number;
  humanComparison: string;
}

export function calcWavelengthMeters(freqHz: number): number {
  const safeFreq = Math.max(10_000, freqHz);
  return SPEED_OF_LIGHT_MPS / safeFreq;
}

export function calcAntennaDimensions(freqHz: number): AntennaDimensions {
  const wavelengthM = calcWavelengthMeters(freqHz);
  // 0.95 velocity factor / end-effect correction for real wire/tubing elements
  const halfWaveDipoleM = wavelengthM * 0.475;
  const dipoleArmM = halfWaveDipoleM / 2;
  const quarterWaveMonopoleM = wavelengthM * 0.2375;
  const yagiReflectorM = wavelengthM * 0.495;
  const yagiDirectorM = wavelengthM * 0.45;

  let humanComparison = '';
  if (quarterWaveMonopoleM >= 15) {
    humanComparison = `Un monopolo λ/4 mide ${quarterWaveMonopoleM.toFixed(1)} m (como un edificio alto): conviene usar hilo largo o Loop Magnético.`;
  } else if (quarterWaveMonopoleM >= 2.0) {
    humanComparison = `Un monopolo λ/4 mide ${quarterWaveMonopoleM.toFixed(2)} m (altura de un mástil doméstico o habitación).`;
  } else if (quarterWaveMonopoleM >= 0.45) {
    humanComparison = `Un monopolo λ/4 mide ${(quarterWaveMonopoleM * 100).toFixed(1)} cm (aprox. un brazo o varilla telescópica mediana).`;
  } else if (quarterWaveMonopoleM >= 0.12) {
    humanComparison = `Un monopolo λ/4 mide ${(quarterWaveMonopoleM * 100).toFixed(1)} cm (como un lápiz o regla escolar).`;
  } else {
    humanComparison = `Un monopolo λ/4 mide solo ${(quarterWaveMonopoleM * 100).toFixed(1)} cm (como un dedo): muy compacto, pero el cable coaxial atenúa rápido.`;
  }

  return {
    wavelengthM,
    halfWaveDipoleM,
    dipoleArmM,
    quarterWaveMonopoleM,
    yagiReflectorM,
    yagiDirectorM,
    humanComparison,
  };
}

export function formatLengthMeters(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  if (meters >= 1.0) return `${meters.toFixed(2)} m`;
  if (meters >= 0.01) return `${(meters * 100).toFixed(1)} cm`;
  return `${(meters * 1000).toFixed(1)} mm`;
}

export const ANTENNA_CATALOG: AntennaDef[] = [
  {
    id: 'quarter-wave',
    name: 'Monopolo Telescópico λ/4 + Plano de Masa',
    shortName: 'Monopolo λ/4',
    nativePolarization: 'vertical',
    rotatablePolarization: true,
    minFreqHz: 25_000_000,
    maxFreqHz: 1_500_000_000,
    sweetSpotMinHz: 85_000_000,
    sweetSpotMaxHz: 950_000_000,
    gainDbi: 2.15,
    patternType: 'omni-donut',
    summary: 'Varilla vertical ajustable cuyo tamaño óptimo es ~λ/4 sobre base magnética o radiales a 45°.',
    bestFor: 'Aviación VHF, 2m FM, PMR446, AIS marítimo, LoRa 868 y exploración general ajustando la varilla.',
    limitation: 'Sin plano de masa metálico debajo (ej. chapa o radiales), rinde mal; en el cenit tiene un nulo profundo.',
  },
  {
    id: 'half-wave-dipole',
    name: 'Dipolo Resonante λ/2',
    shortName: 'Dipolo λ/2',
    nativePolarization: 'horizontal',
    rotatablePolarization: true,
    minFreqHz: 3_000_000,
    maxFreqHz: 1_200_000_000,
    sweetSpotMinHz: 7_000_000,
    sweetSpotMaxHz: 500_000_000,
    gainDbi: 2.15,
    patternType: 'figure-eight',
    summary: 'La antena de referencia universal: dos brazos simétricos de ~0.24λ cada uno con patrón en forma de 8.',
    bestFor: 'HF (40m/20m en horizontal), FM comercial, VOR/ILS y comunicaciones punto a punto con nulos laterales.',
    limitation: 'En HF mide metros (20 m en banda de 40m); como antena de banda estrecha pierde rendimiento lejos de su resonancia.',
  },
  {
    id: 'v-dipole-120',
    name: 'V-Dipolo 120° Horizontal (Satélites VHF)',
    shortName: 'V-Dipolo 120°',
    nativePolarization: 'mixed',
    rotatablePolarization: false,
    minFreqHz: 110_000_000,
    maxFreqHz: 200_000_000,
    sweetSpotMinHz: 135_000_000,
    sweetSpotMaxHz: 150_000_000,
    gainDbi: 2.5,
    patternType: 'hemispherical-rhcp',
    summary: 'Dos varillas de ~53 cm abiertas a 120° en plano horizontal, orientadas hacia el paso orbital.',
    bestFor: 'Satélites Meteor-M2 (137 MHz) y la ISS (145.8 MHz): elimina el nulo del cenit de un monopolo vertical.',
    limitation: 'Tiene -3 dB respecto a una QFH circular perfecta frente a giros del satélite.',
  },
  {
    id: 'qfh-rhcp',
    name: 'Helicoidal Cuadrifilar (QFH RHCP)',
    shortName: 'QFH RHCP',
    nativePolarization: 'rhcp',
    rotatablePolarization: false,
    minFreqHz: 130_000_000,
    maxFreqHz: 1_700_000_000,
    sweetSpotMinHz: 135_000_000,
    sweetSpotMaxHz: 440_000_000,
    gainDbi: 3.5,
    patternType: 'hemispherical-rhcp',
    summary: 'Antena espacial con polarización circular a derechas (RHCP) y cobertura hemisférica de horizonte a horizonte.',
    bestFor: 'Satélites polares Meteor/NOAA/ISS sin necesidad de rotor ni seguimiento manual.',
    limitation: 'Pierde ~3 dB en enlaces terrestres lineales y es más compleja de construir que un dipolo.',
  },
  {
    id: 'discone',
    name: 'Discono Banda Ancha (Scanner)',
    shortName: 'Discono Wideband',
    nativePolarization: 'vertical',
    rotatablePolarization: false,
    minFreqHz: 25_000_000,
    maxFreqHz: 1_300_000_000,
    sweetSpotMinHz: 60_000_000,
    sweetSpotMaxHz: 1_100_000_000,
    gainDbi: 0.5,
    patternType: 'wideband-cone',
    summary: 'Antena vertical de altísimo ancho de banda (10:1) que recibe desde VHF baja hasta >1 GHz sin reajustar varillas.',
    bestFor: 'Escáner multibanda permanente en tejado o balcón (Aviación + 2m + PMR446 + 70cm + LoRa).',
    limitation: 'Ganancia plana (~0 dBi); al captar todo el espectro a la vez, puede dejar pasar FM comercial fuerte si no filtras.',
  },
  {
    id: 'yagi-directional',
    name: 'Yagi-Uda Directiva (3–7 elementos)',
    shortName: 'Yagi Directiva',
    nativePolarization: 'horizontal',
    rotatablePolarization: true,
    minFreqHz: 14_000_000,
    maxFreqHz: 1_300_000_000,
    sweetSpotMinHz: 50_000_000,
    sweetSpotMaxHz: 500_000_000,
    gainDbi: 9.5,
    patternType: 'directional-beam',
    summary: 'Reflector + dipolo excitado + directores que concentran la ganancia en un haz frontal y rechazan ruido trasero.',
    bestFor: 'Cazar repetidores lejanos, DX VHF/UHF en SSB (horizontal), satélites apuntando a mano y TDT UHF.',
    limitation: 'Debes orientarla hacia la fuente y respetar su polarización (vertical para FM/repetidores, horizontal para TDT/DX SSB).',
  },
  {
    id: 'mag-loop',
    name: 'Loop Magnético Sintonizado (HF/MW)',
    shortName: 'Loop Magnético',
    nativePolarization: 'vertical',
    rotatablePolarization: true,
    minFreqHz: 150_000,
    maxFreqHz: 30_000_000,
    sweetSpotMinHz: 500_000,
    sweetSpotMaxHz: 22_000_000,
    gainDbi: -1.5,
    patternType: 'figure-eight',
    summary: 'Aro de alto factor Q sensible al campo magnético y mucho menos al ruido eléctrico doméstico (QRM).',
    bestFor: 'Escuchar Onda Media, 80m, 40m y 20m desde un piso urbano rotando el nulo hacia interferencias.',
    limitation: 'Ancho de banda estrecho: requiere resintonizar su condensador variable cuando cambias mucho de frecuencia.',
  },
  {
    id: 'hf-wire',
    name: 'Hilo Largo / Dipolo End-Fed (HF)',
    shortName: 'Hilo Largo HF',
    nativePolarization: 'mixed',
    rotatablePolarization: false,
    minFreqHz: 150_000,
    maxFreqHz: 30_000_000,
    sweetSpotMinHz: 1_800_000,
    sweetSpotMaxHz: 29_700_000,
    gainDbi: 1.5,
    patternType: 'omni-donut',
    summary: 'Cable tensado de 10 a 20 metros con transformador UnUn 9:1 o balun para bandas de onda corta.',
    bestFor: 'Onda corta internacional, 40m/20m/80m en balcones amplios, terrazas o campo.',
    limitation: 'En interior capta mucho ruido eléctrico de fuentes conmutadas y ordenadores.',
  },
  {
    id: 'adsb-collinear',
    name: 'Colineal Vertical Alta Ganancia (1090 MHz)',
    shortName: 'Colineal 1090',
    nativePolarization: 'vertical',
    rotatablePolarization: false,
    minFreqHz: 860_000_000,
    maxFreqHz: 1_200_000_000,
    sweetSpotMinHz: 1_070_000_000,
    sweetSpotMaxHz: 1_110_000_000,
    gainDbi: 6.5,
    patternType: 'high-gain-horizon',
    summary: 'Varios elementos en fase apilados verticalmente que aplanan el lóbulo hacia el horizonte para máximo alcance.',
    bestFor: 'ADS-B 1090 MHz y seguimiento de largo alcance hacia el horizonte.',
    limitation: 'Su lóbulo plano reduce sensibilidad justo encima de tu cabeza y es de banda muy específica.',
  },
];

export const LOCATION_PROFILES: LocationProfile[] = [
  {
    id: 'indoor-desk',
    name: 'Interior — Escritorio junto al PC',
    shortName: 'Escritorio interior',
    wallAttenuationDb: 16,
    qrmNoiseDb: 14,
    defaultHeightM: 4,
    description: 'Muros de hormigón/ladrillo atenúan VHF/UHF (12–20 dB) y los cargadores/monitores elevan el piso de ruido HF/VHF.',
  },
  {
    id: 'indoor-window',
    name: 'Interior — Pegado a la Ventana',
    shortName: 'Ventana',
    wallAttenuationDb: 7,
    qrmNoiseDb: 7,
    defaultHeightM: 9,
    description: 'Mejora drástica respecto al escritorio; las lunas modernas con tratamiento metálico (bajo emisivo) aún atenúan algo en UHF.',
  },
  {
    id: 'balcony',
    name: 'Balcón / Terraza Exterior',
    shortName: 'Balcón / Terraza',
    wallAttenuationDb: 2.5,
    qrmNoiseDb: 2.5,
    defaultHeightM: 12,
    description: 'Antena fuera de la jaula estructural del edificio: cae el ruido eléctrico y se abre un hemisferio visual limpio.',
  },
  {
    id: 'rooftop',
    name: 'Tejado / Mástil Despejado 360°',
    shortName: 'Tejado / Mástil',
    wallAttenuationDb: 0,
    qrmNoiseDb: 0,
    defaultHeightM: 22,
    description: 'Ubicación de referencia: horizonte radioeléctrico máximo sin obstáculos ni ruido de electrodomésticos cercanos.',
  },
];

export const COAX_CATALOG: CoaxDef[] = [
  {
    id: 'rg58',
    name: 'RG-58 (Fino estándar 5 mm)',
    lossDbPer10mAt100MHz: 1.5,
    impedanceOhm: 50,
    note: 'Barato y flexible para tramos cortos (<3 m) o HF; muy pérdidas por encima de 400 MHz.',
  },
  {
    id: 'rg213',
    name: 'RG-213 / RG-8 (Grueso 10 mm)',
    lossDbPer10mAt100MHz: 0.7,
    impedanceOhm: 50,
    note: 'Buen equilibrio para bajadas de tejado de 10–15 m hasta UHF.',
  },
  {
    id: 'lmr400',
    name: 'LMR-400 / Ultraflex 10 (Baja pérdida)',
    lossDbPer10mAt100MHz: 0.4,
    impedanceOhm: 50,
    note: 'Imprescindible si subes cable largo al tejado para 70cm, LoRa 868 o ADS-B 1090 MHz.',
  },
];

export function getAntennaById(id: AntennaId): AntennaDef {
  return ANTENNA_CATALOG.find((a) => a.id === id) ?? ANTENNA_CATALOG[0];
}

export function getLocationById(id: LocationId): LocationProfile {
  return LOCATION_PROFILES.find((l) => l.id === id) ?? LOCATION_PROFILES[1];
}

export function getCoaxById(id: CoaxId): CoaxDef {
  return COAX_CATALOG.find((c) => c.id === id) ?? COAX_CATALOG[0];
}

export function calcPolarizationLossDb(
  txPol: PolarizationType,
  rxPol: PolarizationType,
  linearAngleMismatchDeg = 0
): number {
  if (txPol === 'mixed' || rxPol === 'mixed') {
    return -1.5;
  }
  const isTxLinear = txPol === 'vertical' || txPol === 'horizontal';
  const isRxLinear = rxPol === 'vertical' || rxPol === 'horizontal';

  if (isTxLinear && isRxLinear) {
    const baseAngle = txPol === rxPol ? 0 : 90;
    const effectiveAngle = Math.abs(baseAngle - linearAngleMismatchDeg) % 180;
    const rad = (effectiveAngle * Math.PI) / 180;
    const cosFactor = Math.max(0.1, Math.abs(Math.cos(rad)));
    const db = 20 * Math.log10(cosFactor);
    return Math.max(-20, Number(db.toFixed(1)));
  }

  if (isTxLinear !== isRxLinear) {
    return -3.0;
  }

  if (txPol === rxPol) {
    return 0;
  }
  return -20.0;
}

export function calcCoaxLossDb(coaxId: CoaxId, lengthM: number, freqHz: number): number {
  const coax = getCoaxById(coaxId);
  const fMhz = Math.max(0.1, freqHz / 1_000_000);
  // Coax attenuation scales roughly with sqrt(f) + slight dielectric term above 500 MHz
  const freqFactor = Math.sqrt(fMhz / 100) + 0.00018 * Math.max(0, fMhz - 100);
  const loss = coax.lossDbPer10mAt100MHz * (Math.max(0, lengthM) / 10) * freqFactor;
  return Number(Math.min(25, loss).toFixed(2));
}

export function calcRadioHorizonKm(antennaHeightM: number, targetHeightM = 0): number {
  const h1 = Math.max(0, antennaHeightM);
  const h2 = Math.max(0, targetHeightM);
  const dist = 4.12 * (Math.sqrt(h1) + Math.sqrt(h2));
  return Number(dist.toFixed(1));
}

export function calcAntennaFreqMismatchDb(antenna: AntennaDef, freqHz: number): number {
  if (freqHz >= antenna.sweetSpotMinHz && freqHz <= antenna.sweetSpotMaxHz) {
    return antenna.gainDbi;
  }
  if (freqHz >= antenna.minFreqHz && freqHz <= antenna.maxFreqHz) {
    return Number((antenna.gainDbi - 4.0).toFixed(1));
  }
  const ratio =
    freqHz < antenna.minFreqHz
      ? antenna.minFreqHz / Math.max(1000, freqHz)
      : freqHz / antenna.maxFreqHz;
  const penalty = Math.min(26, 8 + 12 * Math.log10(Math.max(1, ratio)));
  return Number((antenna.gainDbi - penalty).toFixed(1));
}

export interface SystemEvalInput {
  freqHz: number;
  txPolarization: PolarizationType;
  antennaId: AntennaId;
  rxPolarization: PolarizationType;
  locationId: LocationId;
  antennaHeightM: number;
  coaxId: CoaxId;
  coaxLengthM: number;
}

export interface SystemEvalResult {
  antennaGainEffDb: number;
  polarizationLossDb: number;
  wallAttenuationDb: number;
  qrmNoiseDb: number;
  coaxLossDb: number;
  netSnrDeltaDb: number;
  horizonOwnKm: number;
  horizonAircraftKm: number;
  score: number;
  verdict: string;
}

export function evaluateAntennaSystem(input: SystemEvalInput): SystemEvalResult {
  const antenna = getAntennaById(input.antennaId);
  const location = getLocationById(input.locationId);

  const antennaGainEffDb = calcAntennaFreqMismatchDb(antenna, input.freqHz);
  const polarizationLossDb = calcPolarizationLossDb(input.txPolarization, input.rxPolarization);
  const coaxLossDb = calcCoaxLossDb(input.coaxId, input.coaxLengthM, input.freqHz);

  // Indoor HF suffers extra QRM; higher frequencies suffer extra wall attenuation
  const freqMhz = input.freqHz / 1_000_000;
  const wallScale = freqMhz < 30 ? 0.35 : freqMhz < 200 ? 0.75 : 1.15;
  const qrmScale = freqMhz < 30 ? 1.25 : freqMhz < 200 ? 0.7 : 0.3;

  const wallAttenuationDb = Number((location.wallAttenuationDb * wallScale).toFixed(1));
  const qrmNoiseDb = Number((location.qrmNoiseDb * qrmScale).toFixed(1));

  // Baseline reference: decent outdoor quarter-wave at window/balcony level
  const netSnrDeltaDb = Number(
    (antennaGainEffDb + polarizationLossDb - wallAttenuationDb - qrmNoiseDb - coaxLossDb).toFixed(1)
  );

  const horizonOwnKm = calcRadioHorizonKm(input.antennaHeightM, 0);
  const horizonAircraftKm = calcRadioHorizonKm(input.antennaHeightM, 10_000);

  // Map [-35, +8] dB roughly onto [5, 100] score
  const score = Math.round(Math.max(5, Math.min(100, ((netSnrDeltaDb + 32) / 38) * 100)));

  let verdict = 'Configuración equilibrada para esta banda.';
  if (polarizationLossDb <= -15) {
    verdict = `Polarización cruzada (${input.txPolarization.toUpperCase()} vs ${input.rxPolarization.toUpperCase()}): pierdes ${Math.abs(polarizationLossDb)} dB.`;
  } else if (antennaGainEffDb < -8) {
    verdict = `Antena fuera de su banda óptima para ${(input.freqHz / 1e6).toFixed(2)} MHz (${antenna.shortName}).`;
  } else if (coaxLossDb >= 4.5) {
    verdict = `Pérdida excesiva en coaxial (${coaxLossDb} dB): acorta el cable o sube a LMR-400.`;
  } else if (wallAttenuationDb + qrmNoiseDb >= 14) {
    verdict = 'La ubicación interior atenúa bastante la señal y añade ruido eléctrico (QRM).';
  }

  return {
    antennaGainEffDb,
    polarizationLossDb,
    wallAttenuationDb,
    qrmNoiseDb,
    coaxLossDb,
    netSnrDeltaDb,
    horizonOwnKm,
    horizonAircraftKm,
    score,
    verdict,
  };
}
