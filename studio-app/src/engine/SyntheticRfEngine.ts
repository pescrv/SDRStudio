import { evaluateAntennaSystem } from '@/rf/antennaPhysics';
import type { PolarizationType } from '@/rf/types';
import type { FftFrame, StudioState, VfoState } from './types';

interface SimSignal {
  freqHz: number;
  bwHz: number;
  powerDb: number;
  txPol: PolarizationType;
  kind: 'wfm' | 'am-voice' | 'am-atis' | 'nfm-voice' | 'cw' | 'ft8' | 'ssb' | 'chirp' | 'pulse' | 'lrpt' | 'aprs' | 'ofdm';
  label: string;
}

const SIM_SIGNALS: SimSignal[] = [
  // HF 40m
  { freqHz: 7_025_000, bwHz: 400, powerDb: 28, txPol: 'horizontal', kind: 'cw', label: 'CW 40m' },
  { freqHz: 7_074_500, bwHz: 2600, powerDb: 34, txPol: 'horizontal', kind: 'ft8', label: 'FT8 40m' },
  { freqHz: 7_100_000, bwHz: 2700, powerDb: 30, txPol: 'horizontal', kind: 'ssb', label: 'EA Net LSB' },
  { freqHz: 7_145_000, bwHz: 2700, powerDb: 26, txPol: 'horizontal', kind: 'ssb', label: 'SSB QSO' },
  // HF 20m
  { freqHz: 14_074_500, bwHz: 2600, powerDb: 35, txPol: 'horizontal', kind: 'ft8', label: 'FT8 20m' },
  { freqHz: 14_100_000, bwHz: 400, powerDb: 27, txPol: 'horizontal', kind: 'cw', label: 'IBP Beacon' },
  { freqHz: 14_195_000, bwHz: 2700, powerDb: 31, txPol: 'horizontal', kind: 'ssb', label: 'DX Calling USB' },
  // CB 27
  { freqHz: 27_185_000, bwHz: 8000, powerDb: 29, txPol: 'vertical', kind: 'am-voice', label: 'CB Ch19' },
  // FM Broadcast Spain
  { freqHz: 89_500_000, bwHz: 185_000, powerDb: 58, txPol: 'mixed', kind: 'wfm', label: 'FM 89.5' },
  { freqHz: 93_200_000, bwHz: 190_000, powerDb: 62, txPol: 'mixed', kind: 'wfm', label: 'FM 93.2' },
  { freqHz: 98_000_000, bwHz: 195_000, powerDb: 66, txPol: 'mixed', kind: 'wfm', label: 'RNE Radio 3' },
  { freqHz: 101_300_000, bwHz: 190_000, powerDb: 61, txPol: 'mixed', kind: 'wfm', label: 'FM 101.3' },
  { freqHz: 105_400_000, bwHz: 190_000, powerDb: 59, txPol: 'mixed', kind: 'wfm', label: 'FM 105.4' },
  // Aviation VOR + Airband
  { freqHz: 113_700_000, bwHz: 16_000, powerDb: 34, txPol: 'horizontal', kind: 'cw', label: 'VOR Beacon' },
  { freqHz: 118_100_000, bwHz: 8330, powerDb: 36, txPol: 'vertical', kind: 'am-voice', label: 'Torre TWR' },
  { freqHz: 121_500_000, bwHz: 8330, powerDb: 30, txPol: 'vertical', kind: 'am-voice', label: 'Guard 121.5' },
  { freqHz: 126_500_000, bwHz: 9000, powerDb: 38, txPol: 'vertical', kind: 'am-atis', label: 'ATIS' },
  { freqHz: 131_725_000, bwHz: 12_000, powerDb: 35, txPol: 'vertical', kind: 'aprs', label: 'ACARS' },
  // Satellites 137 / 145 MHz
  { freqHz: 137_900_000, bwHz: 110_000, powerDb: 34, txPol: 'rhcp', kind: 'lrpt', label: 'Meteor-M2 LRPT' },
  { freqHz: 144_800_000, bwHz: 12_500, powerDb: 35, txPol: 'vertical', kind: 'aprs', label: 'APRS EU' },
  { freqHz: 145_500_000, bwHz: 12_500, powerDb: 33, txPol: 'vertical', kind: 'nfm-voice', label: '2m Calling' },
  { freqHz: 145_700_000, bwHz: 12_500, powerDb: 39, txPol: 'vertical', kind: 'nfm-voice', label: 'RPT 2m' },
  { freqHz: 145_800_000, bwHz: 12_500, powerDb: 32, txPol: 'mixed', kind: 'nfm-voice', label: 'ISS Voice' },
  { freqHz: 145_825_000, bwHz: 12_500, powerDb: 31, txPol: 'mixed', kind: 'aprs', label: 'ISS APRS' },
  // Maritime + DAB
  { freqHz: 156_800_000, bwHz: 12_500, powerDb: 34, txPol: 'vertical', kind: 'nfm-voice', label: 'Marítimo Ch16' },
  { freqHz: 161_975_000, bwHz: 20_000, powerDb: 33, txPol: 'vertical', kind: 'aprs', label: 'AIS-1' },
  { freqHz: 162_025_000, bwHz: 20_000, powerDb: 33, txPol: 'vertical', kind: 'aprs', label: 'AIS-2' },
  { freqHz: 195_936_000, bwHz: 1_536_000, powerDb: 46, txPol: 'vertical', kind: 'ofdm', label: 'DAB+ Block' },
  // UHF 433 / PMR446 / TDT / LoRa / ADS-B
  { freqHz: 433_920_000, bwHz: 45_000, powerDb: 36, txPol: 'vertical', kind: 'pulse', label: 'ISM 433.92' },
  { freqHz: 446_006_250, bwHz: 12_500, powerDb: 34, txPol: 'vertical', kind: 'nfm-voice', label: 'PMR Ch1' },
  { freqHz: 446_093_750, bwHz: 12_500, powerDb: 36, txPol: 'vertical', kind: 'nfm-voice', label: 'PMR Ch8' },
  { freqHz: 546_000_000, bwHz: 7_600_000, powerDb: 52, txPol: 'horizontal', kind: 'ofdm', label: 'TDT Mux' },
  { freqHz: 868_100_000, bwHz: 125_000, powerDb: 32, txPol: 'vertical', kind: 'chirp', label: 'LoRaWAN 868.1' },
  { freqHz: 869_525_000, bwHz: 250_000, powerDb: 35, txPol: 'vertical', kind: 'chirp', label: 'Meshtastic EU' },
  { freqHz: 1_090_000_000, bwHz: 2_000_000, powerDb: 40, txPol: 'vertical', kind: 'pulse', label: 'ADS-B 1090' },
];

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function generateSyntheticFft(
  state: StudioState,
  timeSec: number
): { frame: FftFrame; snrDb: number; peakDb: number; noiseFloorDb: number; clipping: boolean } {
  const n = state.fftBins;
  const bins = new Float32Array(n);
  const startHz = state.centerFreqHz - state.sampleRateHz / 2;
  const endHz = state.centerFreqHz + state.sampleRateHz / 2;
  const hzPerBin = state.sampleRateHz / n;

  // Gain staging & clipping model
  const clipping = state.rfGainDb > 42 && !state.fmNotchEnabled;
  const baseNoiseFloor = -104 + (state.rfGainDb - 20) * 0.48 + (clipping ? 11 : 0);

  // Evaluate system impact at current VFO frequency
  const activeVfo: VfoState | undefined = state.vfos.find((v) => v.id === state.selectedVfoId) ?? state.vfos[0];
  const tunedHz = state.centerFreqHz + (activeVfo?.offsetHz ?? 0);

  // Fill baseline thermal + urban QRM noise
  const qrmStaticOffset =
    state.locationId === 'indoor-desk' ? 7 : state.locationId === 'indoor-window' ? 3.5 : 0.8;
  const hfQrm = state.centerFreqHz < 30_000_000 ? qrmStaticOffset * 1.4 : qrmStaticOffset * 0.45;
  const noiseFloorDb = baseNoiseFloor + hfQrm;

  for (let i = 0; i < n; i++) {
    const n1 = pseudoRand(i * 0.37 + timeSec * 19.3) - 0.5;
    const n2 = pseudoRand(i * 1.13 + timeSec * 7.1) - 0.5;
    bins[i] = noiseFloorDb + (n1 + n2) * 3.8;
  }

  // FM broadcast desensitization spurs if FM notch off and gain very high
  if (clipping && startHz > 105_000_000 && startHz < 160_000_000) {
    for (let s = 0; s < 5; s++) {
      const spurBin = Math.floor(((s * 0.19 + 0.11) * n) % n);
      for (let d = -6; d <= 6; d++) {
        const idx = spurBin + d;
        if (idx >= 0 && idx < n) {
          bins[idx] = Math.max(bins[idx], noiseFloorDb + 20 * Math.exp(-(d * d) / 8));
        }
      }
    }
  }

  // Synthesize matching RF signals inside the visible span
  for (const sig of SIM_SIGNALS) {
    if (sig.freqHz + sig.bwHz < startHz || sig.freqHz - sig.bwHz > endHz) continue;

    // FM Notch filter attenuation for 88-108 MHz signals
    const notchAtten =
      state.fmNotchEnabled && sig.freqHz >= 87_500_000 && sig.freqHz <= 108_000_000 ? -28 : 0;

    const sys = evaluateAntennaSystem({
      freqHz: sig.freqHz,
      txPolarization: sig.txPol,
      antennaId: state.antennaId,
      rxPolarization: state.rxPolarization,
      locationId: state.locationId,
      antennaHeightM: state.antennaHeightM,
      coaxId: state.coaxId,
      coaxLengthM: state.coaxLengthM,
    });

    // Gain lifts signal above thermal floor up to ~36 dB, then saturates
    const usefulGainBoost = Math.min(state.rfGainDb, 36) * 0.42;
    let activity = 1.0;
    let centerFreq = sig.freqHz;

    if (sig.kind === 'cw') {
      activity = Math.sin(timeSec * 8.5 + sig.freqHz) > -0.25 ? 1.0 : 0.1;
    } else if (sig.kind === 'am-voice' || sig.kind === 'nfm-voice') {
      const cycle = (timeSec * 0.35 + (sig.freqHz % 7)) % 4.0;
      activity = cycle < 2.6 ? 0.95 + 0.08 * Math.sin(timeSec * 14) : 0.05;
    } else if (sig.kind === 'ft8') {
      const slot = timeSec % 15;
      activity = slot < 12.6 ? 1.0 : 0.05;
    } else if (sig.kind === 'aprs' || sig.kind === 'pulse') {
      const burst = (timeSec * 1.4 + (sig.freqHz % 11)) % 2.5;
      activity = burst < 0.35 ? 1.0 : 0.0;
    } else if (sig.kind === 'chirp') {
      const cycle = (timeSec * 0.9) % 1.0;
      centerFreq = sig.freqHz + (cycle - 0.5) * sig.bwHz * 0.85;
      activity = (timeSec % 3.0) < 1.2 ? 1.0 : 0.05;
    } else if (sig.kind === 'lrpt') {
      // Gentle satellite pass Doppler drift
      centerFreq = sig.freqHz + Math.sin(timeSec * 0.08) * 3200;
      activity = 0.95;
    }

    if (activity <= 0.01) continue;

    const signalPeakDb =
      noiseFloorDb +
      (sig.powerDb + usefulGainBoost + sys.antennaGainEffDb + sys.polarizationLossDb - sys.wallAttenuationDb - sys.coaxLossDb + notchAtten) *
        activity;

    if (signalPeakDb <= noiseFloorDb + 1) continue;

    const halfBins = Math.max(2, Math.ceil((sig.bwHz / 2) / hzPerBin));
    const centerBin = Math.round((centerFreq - startHz) / hzPerBin);

    for (let d = -halfBins * 2; d <= halfBins * 2; d++) {
      const idx = centerBin + d;
      if (idx < 0 || idx >= n) continue;

      const norm = Math.abs(d) / halfBins;
      let shape = 0;

      if (sig.kind === 'ofdm' || sig.kind === 'lrpt') {
        shape = norm <= 0.92 ? 1.0 - norm * 0.06 : Math.exp(-((norm - 0.92) * 8));
      } else if (sig.kind === 'wfm') {
        const modRipple = 0.92 + 0.08 * Math.sin(timeSec * 9 + d * 0.35);
        shape = Math.exp(-Math.pow(norm, 2.4) * 1.6) * modRipple;
      } else if (sig.kind === 'ssb') {
        // Asymmetric voice cluster
        const sideShift = sig.freqHz < 10_000_000 ? -0.35 : 0.35;
        const dist = Math.abs(d / halfBins - sideShift);
        shape = Math.exp(-dist * dist * 2.4) * (0.75 + 0.25 * Math.sin(timeSec * 11 + d));
      } else {
        shape = Math.exp(-norm * norm * 1.9);
      }

      const db = noiseFloorDb + (signalPeakDb - noiseFloorDb) * shape;
      if (db > bins[idx]) {
        bins[idx] = Math.min(state.fftMaxDb - 1.5, db);
      }
    }
  }

  // Measure SNR inside active VFO passband
  const vfoHalfBw = (activeVfo?.bandwidthHz ?? 12_500) / 2;
  const vfoStartBin = Math.max(0, Math.floor((tunedHz - vfoHalfBw - startHz) / hzPerBin));
  const vfoEndBin = Math.min(n - 1, Math.ceil((tunedHz + vfoHalfBw - startHz) / hzPerBin));

  let peakDb = noiseFloorDb;
  for (let i = vfoStartBin; i <= vfoEndBin; i++) {
    if (bins[i] > peakDb) peakDb = bins[i];
  }
  const snrDb = Math.max(0, Number((peakDb - noiseFloorDb).toFixed(1)));

  return {
    frame: {
      timestampMs: Date.now(),
      centerFreqHz: state.centerFreqHz,
      sampleRateHz: state.sampleRateHz,
      minDb: state.fftMinDb,
      maxDb: state.fftMaxDb,
      bins,
    },
    snrDb,
    peakDb: Number(peakDb.toFixed(1)),
    noiseFloorDb: Number(noiseFloorDb.toFixed(1)),
    clipping,
  };
}

export class WebAudioMonitor {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private toneOsc: OscillatorNode | null = null;
  private toneGain: GainNode | null = null;
  private running = false;

  start(volume: number): void {
    if (this.running || typeof window === 'undefined' || !window.AudioContext) return;
    const ctx = new window.AudioContext();
    const master = ctx.createGain();
    master.gain.value = volume * 0.14;
    master.connect(ctx.destination);

    // Gentle band-limited white noise
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.8;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.25;

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 680;
    const tGain = ctx.createGain();
    tGain.gain.value = 0.0;
    osc.connect(tGain);
    tGain.connect(master);
    osc.start();

    this.ctx = ctx;
    this.gainNode = master;
    this.noiseSource = noise;
    this.toneOsc = osc;
    this.toneGain = tGain;
    this.running = true;
  }

  update(enabled: boolean, volume: number, snrDb: number, squelched: boolean, mode: string): void {
    if (!enabled) {
      this.stop();
      return;
    }
    if (!this.running) {
      this.start(volume);
    }
    if (!this.ctx || !this.gainNode || !this.toneGain || !this.toneOsc) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const activeVolume = squelched ? 0 : volume * 0.15;
    this.gainNode.gain.setTargetAtTime(activeVolume, this.ctx.currentTime, 0.04);

    if (!squelched && snrDb > 6) {
      const freq = mode === 'CW' ? 700 : mode === 'WFM' ? 440 : 540;
      this.toneOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.05);
      this.toneGain.gain.setTargetAtTime(Math.min(0.22, snrDb / 140), this.ctx.currentTime, 0.05);
    } else {
      this.toneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  stop(): void {
    if (!this.running) return;
    try {
      this.noiseSource?.stop();
      this.toneOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore teardown errors
    }
    this.ctx = null;
    this.gainNode = null;
    this.noiseSource = null;
    this.toneOsc = null;
    this.toneGain = null;
    this.running = false;
  }
}
