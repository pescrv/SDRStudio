import {
  evaluateAntennaSystem,
  getAntennaById,
  ANTENNA_CATALOG,
} from './antennaPhysics';
import type { Locale } from '@/i18n/types';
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

export function evaluateRfCoach(input: RfCoachInput, locale: Locale = 'es'): CoachDiagnostic[] {
  const diagnostics: CoachDiagnostic[] = [];
  const band = input.activeBand;
  const isEn = locale === 'en';

  // 1. ADC Clipping / Excess Gain check
  if (input.clipping || input.rfGainDb > 42) {
    diagnostics.push({
      id: 'adc-clipping',
      severity: 'critical',
      title: isEn
        ? 'ADC Saturation (LNA Gain too high)'
        : 'Saturación del ADC (Ganancia LNA demasiado alta)',
      explanation: isEn
        ? 'Strong nearby FM stations create intermodulation and raise the noise floor. Lowering gain near ~26 dB improves true SNR.'
        : 'Las emisoras FM fuertes crean intermodulación y elevan el suelo de ruido. Bajar la ganancia a ~26 dB suele mejorar la relación señal/ruido real.',
      fixLabel: isEn ? 'Set gain to 26 dB + FM Notch' : 'Ajustar ganancia a 26 dB + FM Notch',
      fixPatch: {
        rfGainDb: 26,
        fmNotchEnabled: true,
      },
    });
  }

  // 2. Band modulation mismatch
  if (band && input.mode !== band.recommended.mode) {
    const recMode = band.recommended.mode;
    const bwKhz = (band.recommended.bandwidthHz / 1000).toFixed(1);
    let explanation = isEn
      ? `"${band.name}" uses ${recMode} (~${bwKhz} kHz), not ${input.mode}.`
      : `En "${band.name}" se transmite en ${recMode} (~${bwKhz} kHz), no en ${input.mode}.`;

    if (band.category === 'aviation' && input.mode !== 'AM') {
      explanation = isEn
        ? 'Airband (118–137 MHz) uses AM so two aircraft speaking simultaneously do not suppress each other via FM capture effect.'
        : 'En banda aérea (118–137 MHz) se usa AM para que dos aviones hablando a la vez no se tapen por efecto captura FM.';
    } else if (band.id.includes('40m') && recMode === 'LSB' && input.mode === 'USB') {
      explanation = isEn
        ? 'Below 10 MHz amateur operators use LSB (Lower Sideband); USB makes voices sound inverted.'
        : 'Por debajo de 10 MHz los radioaficionados usan LSB (banda lateral inferior); en USB las voces suenan invertidas.';
    } else if (band.id.includes('20m') && recMode === 'USB' && input.mode === 'LSB') {
      explanation = isEn
        ? 'At and above 10 MHz amateur bands use USB (Upper Sideband).'
        : 'A partir de 10 MHz las bandas de radioaficionado usan USB (banda lateral superior).';
    }

    diagnostics.push({
      id: 'mode-mismatch',
      severity: 'warning',
      title: isEn
        ? `Wrong modulation: using ${input.mode} (recommended ${recMode})`
        : `Modulación incorrecta: estás en ${input.mode} (recomendado ${recMode})`,
      explanation,
      fixLabel: isEn ? `Switch to ${recMode} (${bwKhz} kHz)` : `Cambiar a ${recMode} (${bwKhz} kHz)`,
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
      title: isEn
        ? 'VHF tip: enable the FM Notch filter (88–108 MHz)'
        : 'Consejo VHF: activa el filtro FM Notch (88–108 MHz)',
      explanation: isEn
        ? 'Local broadcast FM transmitters run kilowatts right below airband and 137 MHz satellites. Notching them cleans the front-end.'
        : 'Las emisoras FM locales transmiten con kilovatios justo debajo de aviación y satélites 137 MHz. Filtrarlas limpia el receptor.',
      fixLabel: isEn ? 'Enable FM Notch' : 'Activar FM Notch',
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
      title: isEn
        ? `Polarization mismatch (${Math.abs(sys.polarizationLossDb)} dB lost)`
        : `Desajuste de polarización (${Math.abs(sys.polarizationLossDb)} dB perdidos)`,
      explanation: isEn
        ? `Signal arrives as ${txPol.toUpperCase()} while your antenna is set to ${input.rxPolarization.toUpperCase()}.`
        : `La señal llega en polarización ${txPol.toUpperCase()} pero tu antena está en ${input.rxPolarization.toUpperCase()}.`,
      fixLabel: isEn ? `Set to ${targetPol.toUpperCase()}` : `Orientar a ${targetPol.toUpperCase()}`,
      fixPatch: { rxPolarization: targetPol },
    });
  }

  if (sys.antennaGainEffDb < -8 && band) {
    const idealId = (band.rfProfile.recommendedAntennas[0] as AntennaId | undefined) ?? 'quarter-wave';
    const idealAnt = ANTENNA_CATALOG.find((a) => a.id === idealId) ?? getAntennaById('quarter-wave');
    diagnostics.push({
      id: 'antenna-band-mismatch',
      severity: 'warning',
      title: isEn
        ? `Low antenna efficiency on this band (${sys.antennaGainEffDb} dB)`
        : `Antena poco eficiente en esta frecuencia (${sys.antennaGainEffDb} dB)`,
      explanation: isEn
        ? `Your ${getAntennaById(input.antennaId).shortName} is poorly matched to ${(input.frequencyHz / 1e6).toFixed(2)} MHz. Switch to ${idealAnt.shortName}.`
        : `Tu ${getAntennaById(input.antennaId).shortName} no está pensada para ${(input.frequencyHz / 1e6).toFixed(2)} MHz. Cambia a ${idealAnt.name}.`,
      fixLabel: isEn ? `Mount ${idealAnt.shortName}` : `Montar ${idealAnt.shortName}`,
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
      title: isEn
        ? 'Indoor desk antenna: wall attenuation & PC QRM'
        : 'Antena junto al PC: atenuación de muros y QRM',
      explanation: isEn
        ? `Losing ~${sys.wallAttenuationDb} dB through walls plus +${sys.qrmNoiseDb} dB electronics noise. Moving to a window or balcony boosts SNR.`
        : `Estás perdiendo ~${sys.wallAttenuationDb} dB por paredes y sumando +${sys.qrmNoiseDb} dB de ruido electrónico. Mover la antena a una ventana o balcón dispara el SNR.`,
      fixLabel: isEn ? 'Move to Window' : 'Simular en Ventana',
      fixPatch: { locationId: 'indoor-window' },
    });
  }

  if (diagnostics.length === 0) {
    diagnostics.push({
      id: 'optimal-setup',
      severity: 'good',
      title: isEn ? 'RF chain properly tuned' : 'Cadena RF bien ajustada',
      explanation: isEn
        ? `Demodulator (${input.mode}), polarization (${input.rxPolarization.toUpperCase()}) & gain (${input.rfGainDb} dB) match ${band ? band.shortLabel : 'this band'}. Est. SNR: ${input.snrDb.toFixed(1)} dB.`
        : `Demodulador (${input.mode}), polarización (${input.rxPolarization.toUpperCase()}) y ganancia (${input.rfGainDb} dB) alineados con ${band ? band.shortLabel : 'la banda actual'}. SNR estimado: ${input.snrDb.toFixed(1)} dB.`,
    });
  }

  return diagnostics;
}
