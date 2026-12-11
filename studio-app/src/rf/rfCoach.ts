import {
  evaluateAntennaSystem,
  getAntennaById,
  ANTENNA_CATALOG,
} from './antennaPhysics';
import type {
  AntennaId,
  CoachDiagnostic,
  CoaxId,
  DemodMode,
  LocationId,
  PolarizationType,
  ResolvedBand,
} from './types';

export interface RfCoachInput {
  frequencyHz: number;
  activeBand: ResolvedBand | null;
  mode: DemodMode;
  bandwidthHz: number;
  rfGainDb: number;
  fmNotchEnabled: boolean;
  squelchEnabled: boolean;
  squelchDb: number;
  antennaId: AntennaId;
  rxPolarization: PolarizationType;
  locationId: LocationId;
  antennaHeightM: number;
  coaxId: CoaxId;
  coaxLengthM: number;
  snrDb: number;
  clipping: boolean;
}

export function evaluateRfCoach(input: RfCoachInput): CoachDiagnostic[] {
  const diagnostics: CoachDiagnostic[] = [];
  const band = input.activeBand;

  // 1. ADC Clipping / Excess Gain check
  if (input.clipping || input.rfGainDb > 42) {
    diagnostics.push({
      id: 'adc-clipping',
      severity: 'critical',
      title: 'Saturación del ADC (Ganancia LNA demasiado alta)',
      explanation:
        'Las emisoras FM fuertes crean intermodulación y elevan el suelo de ruido. Bajar la ganancia a ~26 dB suele mejorar la relación señal/ruido real.',
      fixLabel: 'Ajustar ganancia a 26 dB + FM Notch',
      fixPatch: {
        rfGainDb: 26,
        fmNotchEnabled: true,
      },
    });
  }

  // 2. Band modulation mismatch
  if (band && input.mode !== band.recommended.mode) {
    const recMode = band.recommended.mode;
    let explanation = `En "${band.name}" se transmite en ${recMode} (~${(band.recommended.bandwidthHz / 1000).toFixed(1)} kHz), no en ${input.mode}.`;

    if (band.category === 'aviation' && input.mode !== 'AM') {
      explanation =
        'En banda aérea (118–137 MHz) se usa AM para que dos aviones hablando a la vez no se tapen por efecto captura FM.';
    } else if (band.id.includes('40m') && recMode === 'LSB' && input.mode === 'USB') {
      explanation =
        'Por debajo de 10 MHz los radioaficionados usan LSB (banda lateral inferior); en USB las voces suenan invertidas.';
    } else if (band.id.includes('20m') && recMode === 'USB' && input.mode === 'LSB') {
      explanation =
        'A partir de 10 MHz las bandas de radioaficionado usan USB (banda lateral superior).';
    }

    diagnostics.push({
      id: 'mode-mismatch',
      severity: 'warning',
      title: `Modulación incorrecta: estás en ${input.mode} (recomendado ${recMode})`,
      explanation,
      fixLabel: `Cambiar a ${recMode} (${(band.recommended.bandwidthHz / 1000).toFixed(1)} kHz)`,
      fixPatch: {
        mode: recMode,
        bandwidthHz: band.recommended.bandwidthHz,
        stepHz: band.recommended.stepHz,
      },
    });
  }

  // 3. FM Notch reminder near airband/2m
  if (!input.fmNotchEnabled && input.frequencyHz >= 108_000_000 && input.frequencyHz <= 150_000_000 && input.rfGainDb >= 32) {
    diagnostics.push({
      id: 'fm-notch-tip',
      severity: 'tip',
      title: 'Consejo VHF: activa el filtro FM Notch (88–108 MHz)',
      explanation:
        'Las emisoras FM locales transmiten con kilovatios justo debajo de aviación y satélites 137 MHz. Filtrarlas limpia el receptor.',
      fixLabel: 'Activar FM Notch',
      fixPatch: { fmNotchEnabled: true },
    });
  }

  // 4. Antenna, polarization & location check
  const txPol: PolarizationType = band?.rfProfile.polarization ?? 'vertical';
  const sys = evaluateAntennaSystem({
    freqHz: input.frequencyHz,
    txPolarization: txPol,
    antennaId: input.antennaId,
    rxPolarization: input.rxPolarization,
    locationId: input.locationId,
    antennaHeightM: input.antennaHeightM,
    coaxId: input.coaxId,
    coaxLengthM: input.coaxLengthM,
  });

  if (sys.polarizationLossDb <= -15) {
    const targetPol: PolarizationType = txPol === 'mixed' ? 'vertical' : txPol;
    diagnostics.push({
      id: 'polarization-mismatch',
      severity: 'warning',
      title: `Desajuste de polarización (${Math.abs(sys.polarizationLossDb)} dB perdidos)`,
      explanation: `La señal llega en polarización ${txPol.toUpperCase()} pero tu antena está en ${input.rxPolarization.toUpperCase()}.`,
      fixLabel: `Orientar a ${targetPol.toUpperCase()}`,
      fixPatch: { rxPolarization: targetPol },
    });
  }

  if (sys.antennaGainEffDb < -8 && band) {
    const idealId = (band.rfProfile.recommendedAntennas[0] as AntennaId | undefined) ?? 'quarter-wave';
    const idealAnt = ANTENNA_CATALOG.find((a) => a.id === idealId) ?? getAntennaById('quarter-wave');
    diagnostics.push({
      id: 'antenna-band-mismatch',
      severity: 'warning',
      title: `Antena poco eficiente en esta frecuencia (${sys.antennaGainEffDb} dB)`,
      explanation: `Tu ${getAntennaById(input.antennaId).shortName} no está pensada para ${(input.frequencyHz / 1e6).toFixed(2)} MHz. Cambia a ${idealAnt.name}.`,
      fixLabel: `Montar ${idealAnt.shortName}`,
      fixPatch: {
        antennaId: idealAnt.id,
        rxPolarization: idealAnt.nativePolarization,
      },
    });
  }

  if (input.locationId === 'indoor-desk') {
    diagnostics.push({
      id: 'location-indoor-qrm',
      severity: 'tip',
      title: 'Antena junto al PC: atenuación de muros y QRM',
      explanation: `Estás perdiendo ~${sys.wallAttenuationDb} dB por paredes y sumando +${sys.qrmNoiseDb} dB de ruido electrónico. Mover la antena a una ventana o balcón dispara el SNR.`,
      fixLabel: 'Simular en Ventana',
      fixPatch: { locationId: 'indoor-window' },
    });
  }

  if (diagnostics.length === 0) {
    diagnostics.push({
      id: 'optimal-setup',
      severity: 'good',
      title: 'Cadena RF bien ajustada',
      explanation: `Demodulador (${input.mode}), polarización (${input.rxPolarization.toUpperCase()}) y ganancia (${input.rfGainDb} dB) alineados con ${band ? band.shortLabel : 'la banda actual'}. SNR estimado: ${input.snrDb.toFixed(1)} dB.`,
    });
  }

  return diagnostics;
}
